import { beforeAll, describe, expect, it, vi } from 'vitest';

import {
  getCachedMediaObjectUrl,
  getMediaObjectUrl,
  isMediaImageDecoded,
  preloadMediaImage,
} from './mediaCache';

vi.mock('./media', () => ({
  fetchMediaBlob: vi.fn(async () => new Blob(['fake'], { type: 'image/png' })),
}));

const ctx = {
  userId: '550e8400-e29b-41d4-a716-446655440000',
  baseUrl: 'http://localhost:4004',
  internalToken: 'token',
};

const MEDIA_ID = '660e8400-e29b-41d4-a716-446655440001';

beforeAll(() => {
  Object.assign(URL, {
    createObjectURL: vi.fn(() => 'blob:mock-url'),
    revokeObjectURL: vi.fn(),
  });
});

describe('mediaCache', () => {
  it('creates and reuses object URLs for the same media', async () => {
    const first = await getMediaObjectUrl(ctx, MEDIA_ID);
    const second = await getMediaObjectUrl(ctx, MEDIA_ID);
    expect(first).toBe(second);
    expect(getCachedMediaObjectUrl(ctx, MEDIA_ID)).toBe(first);
  });

  it('marks image as decoded after preload', async () => {
    const decodeSpy = vi.spyOn(globalThis, 'Image').mockImplementation(function ImageMock() {
      const img = {
        decoding: 'async' as const,
        onload: null as (() => void) | null,
        onerror: null as (() => void) | null,
        set src(value: string) {
          void value;
          queueMicrotask(() => img.onload?.());
        },
      };
      return img as unknown as HTMLImageElement;
    });

    const mediaId = '770e8400-e29b-41d4-a716-446655440002';
    expect(isMediaImageDecoded(ctx, mediaId)).toBe(false);
    await preloadMediaImage(ctx, mediaId);
    expect(isMediaImageDecoded(ctx, mediaId)).toBe(true);

    decodeSpy.mockRestore();
  });
});
