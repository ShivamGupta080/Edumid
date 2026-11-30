import { Inject, Injectable } from '@nestjs/common';

export interface PhotoAiResult {
  processedUrl: string;
  quality: 'ok' | 'review';
}

/** DI token carrying the Python AI worker options (C20/C33). */
export const PHOTO_AI_CLIENT_OPTIONS = Symbol('PHOTO_AI_CLIENT_OPTIONS');

export interface PhotoAiClientOptions {
  baseUrl: string;
  timeoutMs: number;
}

/**
 * Client for the warm Python inference service (M4, C20).
 * POSTs a single photo to the FastAPI worker; the worker has models loaded
 * once (insightface/rembg/BiSeNet), so no per-photo cold start at 10k volume.
 */
@Injectable()
export class PhotoAiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  constructor(@Inject(PHOTO_AI_CLIENT_OPTIONS) options: PhotoAiClientOptions) {
    this.baseUrl = options.baseUrl;
    this.timeoutMs = options.timeoutMs;
  }

  async process(photoId: string, originalPath: string): Promise<PhotoAiResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(`${this.baseUrl}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photo_id: photoId, original_path: originalPath }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`AI service ${res.status}: ${text.slice(0, 200)}`);
      }
      const data = (await res.json()) as { processed_url: string; quality: 'ok' | 'review' };
      return { processedUrl: data.processed_url, quality: data.quality ?? 'ok' };
    } finally {
      clearTimeout(timer);
    }
  }
}
