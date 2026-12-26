"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLenis } from "lenis/react";
import { SafeImage } from "@/components/stays/safe-image";

type Props = {
  name: string;
  images: string[];
};

/**
 * Mosaic gallery with a native <dialog> lightbox (focus trap and Escape for free).
 * Lenis is paused while the lightbox is open so the page behind cannot scroll.
 */
export function Gallery({ name, images }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const lenis = useLenis();

  const open = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
    lenis?.stop();
  };

  const close = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  const step = useCallback(
    (delta: number) => {
      setIndex((current) =>
        current === null ? current : (current + delta + images.length) % images.length,
      );
    },
    [images.length],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => {
      setIndex(null);
      lenis?.start();
    };
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, [lenis]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, step]);

  if (images.length === 0) return null;

  const layout = [
    "col-span-2 row-span-2 aspect-square sm:aspect-auto",
    "aspect-[4/3]",
    "aspect-[4/3]",
    "aspect-[4/3]",
    "aspect-[4/3]",
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:grid-rows-2">
        {images.slice(0, 5).map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => open(i)}
            className={`group relative overflow-hidden rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--bronze)] ${layout[i] ?? "aspect-[4/3]"} ${i === 0 ? "sm:col-span-2 sm:row-span-2" : ""}`}
            aria-label={`Open photo ${i + 1} of ${images.length} for ${name}`}
          >
            <SafeImage
              src={src}
              alt={`${name}, photo ${i + 1}`}
              sizes={i === 0 ? "(min-width: 640px) 50vw, 100vw" : "(min-width: 640px) 25vw, 50vw"}
              className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]"
            />
            {i === 4 && images.length > 5 && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-sm font-medium text-white">
                Show all {images.length} photos
              </span>
            )}
          </button>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        data-lenis-prevent
        aria-label={`${name} photo viewer`}
        className="m-0 h-dvh max-h-none w-screen max-w-none overscroll-contain bg-black/95 p-0 text-white backdrop:bg-black"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        {index !== null && (
          <div className="relative flex h-full w-full items-center justify-center">
            <div className="relative h-[80dvh] w-[92vw] max-w-6xl">
              <SafeImage
                key={images[index]}
                src={images[index]!}
                alt={`${name}, photo ${index + 1} of ${images.length}`}
                sizes="92vw"
                className="object-contain"
              />
            </div>

            <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-sm text-white/70">
              {index + 1} of {images.length}
            </p>

            <button
              type="button"
              onClick={close}
              className="absolute top-5 right-5 rounded-full border border-white/30 px-4 py-2 text-sm hover:bg-white/10"
            >
              Close
            </button>
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Previous photo"
                  className="absolute top-1/2 left-4 size-12 -translate-y-1/2 rounded-full border border-white/30 text-xl hover:bg-white/10"
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Next photo"
                  className="absolute top-1/2 right-4 size-12 -translate-y-1/2 rounded-full border border-white/30 text-xl hover:bg-white/10"
                >
                  <span aria-hidden="true">›</span>
                </button>
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
