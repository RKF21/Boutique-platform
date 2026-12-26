"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

type SafeImageProps = Omit<ImageProps, "fill" | "alt"> & { alt: string };

/**
 * Always fills its (relatively positioned) parent. If the remote image 404s or
 * is blocked, renders a quiet tonal block instead of a broken-image icon.
 */
export function SafeImage({ alt, className, ...props }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`absolute inset-0 ${className ?? ""}`}
        style={{
          background:
            "linear-gradient(135deg, color-mix(in oklab, var(--bronze) 32%, var(--surface)), color-mix(in oklab, var(--ink) 10%, var(--surface)))",
        }}
      />
    );
  }

  return <Image {...props} alt={alt} fill className={className} onError={() => setFailed(true)} />;
}
