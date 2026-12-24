"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export type WallPhoto = {
  id: string;
  url: string;
  title: string | null;
  caption: string | null;
  altText: string | null;
};

const SWIPE = 40;

// The photographs, all at once, and any one of them large when tapped.
//
// The large view is a native <dialog>: the browser keeps focus inside it, closes
// it on Escape and returns the guest to the photo they opened.
export function PhotoWall({ photos }: { photos: WallPhoto[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const total = photos.length;

  const step = useCallback(
    (by: number) => setActive((index) => (index === null ? index : (index + by + total) % total)),
    [total],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (active !== null && !dialog.open) dialog.showModal();
    if (active === null && dialog.open) dialog.close();
  }, [active]);

  const current = active === null ? null : photos[active];

  return (
    <>
      <ul className="ws-wall" data-count={Math.min(total, 7)}>
        {photos.map((photo, index) => (
          <li key={photo.id}>
            <button type="button" onClick={() => setActive(index)}>
              <Image
                src={photo.url}
                alt={photo.altText ?? photo.title ?? `Photograph ${index + 1}`}
                fill
                // Every third one runs the whole width of a phone; the first is also the largest on a laptop.
                sizes={`(min-width: 900px) ${index === 0 ? 75 : 50}vw, ${index % 3 === 0 ? 100 : 60}vw`}
                className="ws-cover-fit"
              />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialogRef}
        className="ws-lightbox"
        aria-label="Photograph"
        onClose={() => setActive(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setActive(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") step(1);
          if (event.key === "ArrowLeft") step(-1);
        }}
        onTouchStart={(event) => {
          touchX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const from = touchX.current;
          touchX.current = null;
          const moved = from === null ? 0 : (event.changedTouches[0]?.clientX ?? from) - from;
          if (Math.abs(moved) > SWIPE) step(moved < 0 ? 1 : -1);
        }}
      >
        {current ? (
          <figure>
            <div className="ws-lightbox-photo">
              <Image
                key={current.id}
                src={current.url}
                alt={current.altText ?? current.title ?? `Photograph ${(active ?? 0) + 1}`}
                fill
                sizes="100vw"
              />
            </div>
            <figcaption>
              <span>{[current.title, current.caption].filter(Boolean).join(". ")}</span>
              <span>
                {(active ?? 0) + 1} of {total}
              </span>
            </figcaption>
          </figure>
        ) : null}
        <button type="button" className="ws-lightbox-close" onClick={() => setActive(null)}>
          <X aria-hidden="true" />
          <span className="sr-only">Close</span>
        </button>
        {total > 1 ? (
          <>
            <button type="button" className="ws-lightbox-prev" onClick={() => step(-1)}>
              <ChevronLeft aria-hidden="true" />
              <span className="sr-only">Previous photograph</span>
            </button>
            <button type="button" className="ws-lightbox-next" onClick={() => step(1)}>
              <ChevronRight aria-hidden="true" />
              <span className="sr-only">Next photograph</span>
            </button>
          </>
        ) : null}
      </dialog>
    </>
  );
}
