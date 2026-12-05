import { NextRequest } from 'next/server';

/**
 * API proxy (app router) — replaces the next.config.js `rewrites` proxy, which
 * silently DROPS POST/PATCH/PUT request bodies when the destination is an
 * external URL (login → 500/415 "unsupported charset", writes all broken).
 *
 * This handler forwards method + headers + STREAMED body to the NestJS backend
 * so every verb works: GET, POST, PATCH, PUT, DELETE. Same-origin path stays
 * `/api/<path>`; the backend is reached at `${BACKEND_URL}/api/<path>`.
 *
 * Security: this is a thin pass-through — the backend re-checks auth + scope on
 * every request (AGENTS.md hard rule). The client never authorizes anything.
 */

const backend = () => process.env.BACKEND_URL || 'http://localhost:3000';

async function proxy(req: NextRequest, params: { path: string[] }) {
  const target = new URL(req.url);
  const path = params.path.join('/');
  const url = `${backend()}/api/${path}${target.search}`;

  const headers = new Headers(req.headers);
  // hop-by-hop + host headers must NOT be forwarded to the upstream.
  for (const h of ['host', 'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'content-length']) {
    headers.delete(h);
  }

  const isBodyless = req.method === 'GET' || req.method === 'HEAD';
  const init: RequestInit = {
    method: req.method,
    headers,
    redirect: 'manual',
    // `duplex: 'half'` is REQUIRED by undici/fetch when streaming a body
    // (ReadableStream). Without it fetch throws "duplex option is required".
    ...(isBodyless ? {} : { body: req.body, duplex: 'half' as const }),
  };

  const resp = await fetch(url, init);
  const respHeaders = new Headers(resp.headers);
  for (const h of ['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'keep-alive']) {
    respHeaders.delete(h);
  }
  return new Response(resp.body, { status: resp.status, headers: respHeaders });
}

export const GET = (req: NextRequest, ctx: { params: { path: string[] } }) => proxy(req, ctx.params);
export const POST = (req: NextRequest, ctx: { params: { path: string[] } }) => proxy(req, ctx.params);
export const PATCH = (req: NextRequest, ctx: { params: { path: string[] } }) => proxy(req, ctx.params);
export const PUT = (req: NextRequest, ctx: { params: { path: string[] } }) => proxy(req, ctx.params);
export const DELETE = (req: NextRequest, ctx: { params: { path: string[] } }) => proxy(req, ctx.params);
