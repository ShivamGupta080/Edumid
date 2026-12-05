/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // /api/* is proxied by src/app/api/[...path]/route.ts (app-router handler),
  // which forwards method + headers + STREAMED body to the NestJS backend.
  // The old `rewrites` proxy silently dropped POST/PATCH bodies to external
  // destinations (login → 500/415), breaking every write. Do NOT reintroduce it.
  // BACKEND_URL defaults to http://localhost:3000 (dev); set it to the live API
  // origin for a deployed console.
};

module.exports = nextConfig;
