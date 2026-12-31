import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
// Node 26: util.TextEncoder/TextDecoder are no longer exported on `util`.
// face-api's Node platform class reads them from `util`, so shim from globals.
const _util = require('util') as any;
if (!_util.TextEncoder) _util.TextEncoder = globalThis.TextEncoder;
if (!_util.TextDecoder) _util.TextDecoder = globalThis.TextDecoder;
// Pure-JS UMD bundle (uses @tensorflow/tfjs — CPU backend). The Node bundle
// (face-api.node.js) requires @tensorflow/tfjs-node which does NOT build on
// Node 26 (native binding) — so we load the browser/UMD build directly.
const faceapi = require('@vladmandic/face-api/dist/face-api.js') as any;
import * as fs from 'fs';
import * as path from 'path';
// Pure-JS PNG decode (Node 26: no canvas / no native tfjs-node). face-api's
// bufferToImage needs a browser FileReader/Image which Node lacks — so we
// decode to RGBA with pngjs and feed a 3-channel tf.tensor3d directly.
const pngjs = require('pngjs') as any;

/**
 * Face detection + recognition (person 1 vs person 2) using
 * @vladmandic/face-api (TensorFlow.js) with @tensorflow/tfjs (pure-JS CPU
 * backend — Node 26 safe, no native build). Models live in `models/face/`
 * (tiny_face_detector + face_landmark_68 + face_recognition).
 *
 * Two modes:
 *  - `extractDescriptor(photo)` — ONE face → 128-d descriptor (single photo).
 *  - `extractDescriptors(photo)` — ALL faces → descriptors (class group photo).
 *  - `match(descriptor, candidates)` — nearest student by euclidean distance
 *    (face-api FaceMatcher convention: distance < 0.6 = same person; lower =
 *    closer). This is how person 1 and person 2 are differentiated — every
 *    student's descriptor is unique.
 */
@Injectable()
export class FaceRecognitionService implements OnModuleInit {
  private readonly logger = new Logger(FaceRecognitionService.name);
  private ready = false;
  private initPromise?: Promise<void>;

  async onModuleInit() {
    // Non-blocking: models load in the background so the server listens first.
    void this.init();
  }

  private init(): Promise<void> {
    if (this.ready) return Promise.resolve();
    if (!this.initPromise) {
      this.initPromise = (async () => {
        try {
          const dir = path.join(process.cwd(), 'node_modules', '@vladmandic', 'face-api', 'model');
          // Pure-JS CPU backend — Node 26 safe (no native @tensorflow/tfjs-node).
          try {
            await (faceapi.tf as any).setBackend('cpu');
          } catch {
            /* already cpu / unavailable — continue */
          }
          await (faceapi.tf as any).ready();
          await faceapi.nets.tinyFaceDetector.loadFromDisk(dir);
          await faceapi.nets.faceLandmark68Net.loadFromDisk(dir);
          await faceapi.nets.faceRecognitionNet.loadFromDisk(dir);
          this.ready = true;
          this.logger.log('Face models loaded from ' + dir);
        } catch (e: any) {
          this.logger.warn(`Face models failed to load: ${e?.message}`);
        }
      })();
    }
    return this.initPromise;
  }

  get isReady(): boolean {
    return this.ready;
  }

  /** Decode a photo Buffer to a 3-channel tf.tensor3d (Node-safe PNG decode). */
  private photoToTensor(photo: Buffer) {
    const png = pngjs.PNG.sync.read(photo);
    const n = png.width * png.height;
    const rgb = new Uint8Array(n * 3);
    for (let i = 0; i < n; i++) {
      rgb[i * 3] = png.data[i * 4];
      rgb[i * 3 + 1] = png.data[i * 4 + 1];
      rgb[i * 3 + 2] = png.data[i * 4 + 2];
    }
    return faceapi.tf.tensor3d(rgb, [png.height, png.width, 3]);
  }

  /** One face descriptor from a photo (or null if no face / models not ready). */
  async extractDescriptor(photo: Buffer): Promise<Float32Array | null> {
    await this.init();
    if (!this.ready) return null;
    try {
      const img = this.photoToTensor(photo);
      const det = await faceapi
        .detectSingleFace(
          img,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 }),
        )
        .withFaceLandmarks()
        .withFaceDescriptor();
      return det?.descriptor ?? null;
    } catch {
      return null;
    }
  }

  /** All face descriptors in a photo (class group photo — 1-2 clicks). */
  async extractDescriptors(photo: Buffer): Promise<Float32Array[]> {
    await this.init();
    if (!this.ready) return [];
    try {
      const img = this.photoToTensor(photo);
      // Try a smaller input size first (reliable on typical phone photos), then
      // a larger one (picks up smaller faces in wide class-group shots).
      for (const inputSize of [320, 416]) {
        const results = await faceapi
          .detectAllFaces(
            img,
            new faceapi.TinyFaceDetectorOptions({ inputSize, scoreThreshold: 0.4 }),
          )
          .withFaceLandmarks()
          .withFaceDescriptors();
        if (results.length) return results.map((r) => r.descriptor);
      }
      return [];
    } catch {
      return [];
    }
  }

  /**
   * Nearest student for a descriptor. face-api euclidean distance: lower =
   * closer, < 0.6 = same person. Returns the student id or null.
   */
  match(
    descriptor: Float32Array,
    candidates: Array<{ id: string; descriptor: Float32Array }>,
    threshold = 0.6,
  ): string | null {
    if (!candidates.length) return null;
    let best: string | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const c of candidates) {
      const dist = faceapi.euclideanDistance(descriptor, c.descriptor);
      if (dist < threshold && dist < bestDist) {
        bestDist = dist;
        best = c.id;
      }
    }
    return best;
  }
}
