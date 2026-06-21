import { useEffect, useState, type MouseEvent } from 'react';

import type { ApiClientContext } from '../lib/types';
import {
  getCachedMediaObjectUrl,
  getMediaObjectUrl,
  isMediaImageDecoded,
} from '../lib/mediaCache';

type ImageLightboxProps = {
  src: string;
  alt: string;
  open: boolean;
  onClose: () => void;
};

function ImageLightbox({ src, alt, open, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const stopClick = (event: MouseEvent) => {
    event.stopPropagation();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-2xl leading-none text-white hover:bg-black/70"
        aria-label="Close image preview"
      >
        ×
      </button>
      <img
        src={src}
        alt={alt}
        className="max-h-[92vh] max-w-[92vw] object-contain"
        onClick={stopClick}
      />
    </div>
  );
}

type MessageMediaProps = {
  ctx: ApiClientContext & { baseUrl: string };
  mediaId: string;
  mimeType?: string;
  filename?: string;
  /** Render outside message bubble (photos as standalone tiles). */
  standalone?: boolean;
};

export function MessageMedia({
  ctx,
  mediaId,
  mimeType,
  filename,
  standalone = false,
}: MessageMediaProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(() =>
    getCachedMediaObjectUrl(ctx, mediaId),
  );
  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [visible, setVisible] = useState(() => isMediaImageDecoded(ctx, mediaId));

  useEffect(() => {
    let cancelled = false;

    void getMediaObjectUrl(ctx, mediaId)
      .then((url) => {
        if (cancelled) {
          return;
        }
        setObjectUrl(url);
        if (isMediaImageDecoded(ctx, mediaId)) {
          setVisible(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [ctx.baseUrl, ctx.internalToken, ctx.userId, mediaId]);

  useEffect(() => {
    if (objectUrl && isMediaImageDecoded(ctx, mediaId)) {
      setVisible(true);
    }
  }, [objectUrl, ctx, mediaId]);

  if (failed) {
    return (
      <p
        className={
          standalone
            ? 'm-0 flex min-h-[10rem] w-full max-w-full items-center justify-center rounded-[1.125rem] bg-neutral-200/80 px-3 py-2 text-sm text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'
            : 'm-0 text-sm opacity-80'
        }
      >
        {filename ?? 'Attachment unavailable'}
      </p>
    );
  }

  if (!objectUrl) {
    return (
      <div
        className={
          standalone
            ? 'min-h-[10rem] w-full max-w-full animate-pulse rounded-[1.125rem] bg-neutral-200/70 dark:bg-neutral-800'
            : 'min-h-[6rem] animate-pulse rounded-lg bg-neutral-200/70 dark:bg-neutral-800'
        }
        aria-hidden
      />
    );
  }

  if (mimeType?.startsWith('image/')) {
    const alt = filename ?? 'Image';
    const shellClass = standalone
      ? 'relative block min-h-[10rem] w-full max-w-full overflow-hidden rounded-[1.125rem] bg-neutral-200/70 shadow-sm dark:bg-neutral-800'
      : 'relative block min-h-[6rem] w-full max-w-full overflow-hidden rounded-lg bg-neutral-200/70 dark:bg-neutral-800';

    const imageClass = standalone
      ? 'block h-full max-h-72 w-full object-cover transition-opacity duration-200 ease-out'
      : 'block h-full max-h-64 w-full object-contain transition-opacity duration-200 ease-out';

    return (
      <>
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className={`${shellClass} cursor-zoom-in border-0 p-0 text-left`}
          aria-label={`View ${alt}`}
        >
          <img
            src={objectUrl}
            alt={alt}
            decoding="async"
            className={`${imageClass} ${visible ? 'opacity-100' : 'opacity-0'}`}
            onLoad={() => setVisible(true)}
          />
        </button>
        <ImageLightbox
          src={objectUrl}
          alt={alt}
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        />
      </>
    );
  }

  const fileLink = (
    <a
      href={objectUrl}
      download={filename ?? 'download'}
      className="text-sm underline opacity-90"
    >
      {filename ?? 'Download file'}
    </a>
  );

  if (standalone) {
    return (
      <div className="rounded-[1.125rem] bg-neutral-200/80 px-3 py-2 shadow-sm dark:bg-neutral-700">
        {fileLink}
      </div>
    );
  }

  return fileLink;
}
