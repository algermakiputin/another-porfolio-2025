"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { trackPreviewOpened } from "../../lib/playbook-analytics";

type Props = {
  /** Resolved cropped preview image paths only — never the full PDF. */
  images: string[];
  /** Playbook title, used for alt text and fallback captions. */
  title: string;
  /** Playbook id for analytics (non-PII). */
  productId: string;
  /** Optional per-image captions; falls back to honest positional labels. */
  captions?: string[];
};

const ZOOM_STEPS = [1, 1.5, 2, 2.75];

function captionFor(title: string, captions: string[] | undefined, index: number, total: number): string {
  const custom = captions?.[index]?.trim();
  if (custom) return custom;
  return `${title} — interior preview ${index + 1} of ${total}`;
}

/**
 * Responsive "Take a look inside" gallery: lazy thumbnails open a fullscreen
 * modal with prev/next, zoom, keyboard nav (Esc/arrows/+/-), and mobile swipe.
 * Renders ONLY the cropped preview images it is given; the full paid PDF is
 * never referenced here or linked from any public path on this page.
 */
export default function PreviewGallery({ images, title, productId, captions }: Props) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [zoomIndex, setZoomIndex] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const touchX = useRef<number | null>(null);

  const total = images.length;
  const zoom = ZOOM_STEPS[zoomIndex] ?? 1;

  const open = useCallback(
    (index: number, opener: HTMLElement | null) => {
      openerRef.current = opener;
      setZoomIndex(0);
      setOpenIndex(index);
      trackPreviewOpened(productId, index + 1, total);
    },
    [productId, total]
  );

  const close = useCallback(() => {
    setOpenIndex(null);
    setZoomIndex(0);
  }, []);

  const step = useCallback(
    (delta: 1 | -1) => {
      setOpenIndex((current) => {
        if (current === null) return current;
        return (current + delta + total) % total;
      });
      setZoomIndex(0);
    },
    [total]
  );

  const zoomStep = useCallback((delta: 1 | -1) => {
    setZoomIndex((current) => Math.min(ZOOM_STEPS.length - 1, Math.max(0, current + delta)));
  }, []);

  // Keyboard nav + focus management + scroll lock while the modal is open.
  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      else if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
      else if (event.key === "+" || event.key === "=") zoomStep(1);
      else if (event.key === "-" || event.key === "_") zoomStep(-1);
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      const opener = openerRef.current;
      if (opener && typeof opener.focus === "function") opener.focus();
    };
  }, [openIndex, close, step, zoomStep]);

  if (total === 0) return null;

  return (
    <>
      <ul className="playbook-preview-grid" aria-label={`${title} interior previews`}>
        {images.map((src, i) => {
          const caption = captionFor(title, captions, i, total);
          return (
            <li key={src}>
              <button
                type="button"
                className="playbook-preview-grid__btn"
                onClick={(event) => open(i, event.currentTarget)}
                aria-label={`Open preview: ${caption}`}
                aria-haspopup="dialog"
              >
                <Image
                  src={src}
                  alt={caption}
                  width={480}
                  height={360}
                  loading="lazy"
                  sizes="(min-width: 760px) 33vw, 100vw"
                />
                <span className="playbook-preview-grid__caption" aria-hidden="true">
                  {caption}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {openIndex !== null && (
        <div
          className="playbook-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} preview viewer`}
          onClick={close}
        >
          <div className="playbook-lightbox__bar">
            <p className="playbook-lightbox__count" aria-live="polite">
              {openIndex + 1} of {total}
            </p>
            <div className="playbook-lightbox__actions">
              <button
                type="button"
                className="playbook-lightbox__btn"
                onClick={(event) => {
                  event.stopPropagation();
                  zoomStep(-1);
                }}
                disabled={zoomIndex === 0}
                aria-label="Zoom out"
              >
                −
              </button>
              <button
                type="button"
                className="playbook-lightbox__btn"
                onClick={(event) => {
                  event.stopPropagation();
                  zoomStep(1);
                }}
                disabled={zoomIndex === ZOOM_STEPS.length - 1}
                aria-label="Zoom in"
              >
                +
              </button>
              <button
                type="button"
                className="playbook-lightbox__btn"
                onClick={close}
                aria-label="Close preview"
                ref={closeRef}
              >
                ✕
              </button>
            </div>
          </div>

          <div
            className="playbook-lightbox__stage"
            onClick={(event) => event.stopPropagation()}
            onTouchStart={(event) => {
              touchX.current = event.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(event) => {
              const start = touchX.current;
              const end = event.changedTouches[0]?.clientX ?? null;
              touchX.current = null;
              if (start === null || end === null) return;
              const delta = end - start;
              if (delta < -48) step(1);
              else if (delta > 48) step(-1);
            }}
          >
            {total > 1 && (
              <button
                type="button"
                className="playbook-lightbox__btn playbook-lightbox__prev"
                onClick={() => step(-1)}
                aria-label="Previous preview"
              >
                ‹
              </button>
            )}
            <figure className="playbook-lightbox__figure">
              <span className="playbook-lightbox__scroll">
                <Image
                  key={images[openIndex]}
                  src={images[openIndex] as string}
                  alt={captionFor(title, captions, openIndex, total)}
                  width={1200}
                  height={900}
                  priority
                  sizes="100vw"
                  style={{ transform: `scale(${zoom})` }}
                  onDoubleClick={() => setZoomIndex((z) => (z === 0 ? 2 : 0))}
                />
              </span>
              <figcaption>{captionFor(title, captions, openIndex, total)}</figcaption>
            </figure>
            {total > 1 && (
              <button
                type="button"
                className="playbook-lightbox__btn playbook-lightbox__next"
                onClick={() => step(1)}
                aria-label="Next preview"
              >
                ›
              </button>
            )}
          </div>
          <p className="playbook-lightbox__hint">
            Swipe or use ← → to browse · + / − to zoom · double-tap to zoom · Esc to close
          </p>
        </div>
      )}
    </>
  );
}
