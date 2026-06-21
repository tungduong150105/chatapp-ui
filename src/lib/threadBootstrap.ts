import type { ApiClientContext } from './types';
import type { ThreadRow } from './messageRows';
import { preloadMediaImages } from './mediaCache';

export async function waitForPaint(): Promise<void> {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

/** Fetch + decode thread images into cache before first paint. */
export async function preloadThreadImages(
  rows: ThreadRow[],
  mediaCtx: (ApiClientContext & { baseUrl: string }) | null,
  timeoutMs = 1200,
): Promise<void> {
  if (!mediaCtx) {
    return;
  }

  const mediaIds = rows
    .filter(
      (row): row is Extract<ThreadRow, { kind: 'media' }> =>
        row.kind === 'media' && Boolean(row.attachment.mimeType?.startsWith('image/')),
    )
    .map((row) => row.attachment.mediaId);

  await preloadMediaImages(mediaCtx, mediaIds, timeoutMs);
}
