import type { ApiClientContext } from './types';
import { fetchMediaBlob } from './media';

type MediaCtx = ApiClientContext & { baseUrl: string };

const blobCache = new Map<string, Blob>();
const objectUrlCache = new Map<string, string>();
const decodePromises = new Map<string, Promise<void>>();
const decodedKeys = new Set<string>();

const cacheKey = (ctx: MediaCtx, mediaId: string) =>
  `${ctx.userId}:${ctx.baseUrl}:${mediaId}`;

const decodeImage = (url: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = url;
  });

export function isMediaImageDecoded(ctx: MediaCtx, mediaId: string): boolean {
  return decodedKeys.has(cacheKey(ctx, mediaId));
}

export function getCachedMediaObjectUrl(ctx: MediaCtx, mediaId: string): string | null {
  return objectUrlCache.get(cacheKey(ctx, mediaId)) ?? null;
}

export async function getMediaObjectUrl(ctx: MediaCtx, mediaId: string): Promise<string> {
  const key = cacheKey(ctx, mediaId);
  const cached = objectUrlCache.get(key);
  if (cached) {
    return cached;
  }

  let blob = blobCache.get(key);
  if (!blob) {
    blob = await fetchMediaBlob(ctx, mediaId);
    blobCache.set(key, blob);
  }

  const url = URL.createObjectURL(blob);
  objectUrlCache.set(key, url);
  return url;
}

export async function preloadMediaImage(ctx: MediaCtx, mediaId: string): Promise<void> {
  const key = cacheKey(ctx, mediaId);
  if (decodedKeys.has(key)) {
    return;
  }

  const inflight = decodePromises.get(key);
  if (inflight) {
    await inflight;
    return;
  }

  const task = (async () => {
    const url = await getMediaObjectUrl(ctx, mediaId);
    await decodeImage(url);
    decodedKeys.add(key);
  })();

  decodePromises.set(key, task);
  try {
    await task;
  } finally {
    decodePromises.delete(key);
  }
}

export async function preloadMediaImages(
  ctx: MediaCtx,
  mediaIds: string[],
  timeoutMs = 1200,
): Promise<void> {
  if (mediaIds.length === 0) {
    return;
  }

  const wait = new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs));
  await Promise.race([Promise.allSettled(mediaIds.map((id) => preloadMediaImage(ctx, id))), wait]);
}
