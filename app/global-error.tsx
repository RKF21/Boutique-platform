"use client";

import { useEffect } from "react";

/**
 * Last line of defence: runs only when the root layout itself fails, and replaces it entirely.
 * It therefore cannot rely on Tailwind, next/font or the theme variables. Everything is inline,
 * using the same obsidian and ivory as the site so it still feels like Solenne.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  useEffect(() => {
    console.error(error);
  }, [error]);

  const serif = 'ui-serif, Georgia, "Times New Roman", serif';
  const sans = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0E0E0D", color: "#F5F0E8", fontFamily: sans }}>
        <title>Something went wrong · Solenne</title>
        <main
          style={{
            minHeight: "100svh",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "clamp(1.5rem, 6vw, 6rem)",
          }}
        >
          <p style={{ margin: 0, fontSize: 11, letterSpacing: "0.32em", textTransform: "uppercase", color: "#B8864B" }}>
            Solenne
          </p>
          <h1
            style={{
              margin: "1rem 0 0",
              maxWidth: "16ch",
              fontFamily: serif,
              fontWeight: 400,
              fontSize: "clamp(2.5rem, 9vw, 6rem)",
              lineHeight: 1.02,
            }}
          >
            We are having trouble right now.
          </h1>
          <p style={{ margin: "2rem 0 0", maxWidth: "34rem", fontSize: 18, lineHeight: 1.6, opacity: 0.7 }}>
            Something failed before the page could load. Please try again in a moment. If you were reserving a stay,
            sign in and check your trips to see whether it went through.
          </p>
          <div style={{ marginTop: "2.5rem", display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{
                cursor: "pointer",
                border: 0,
                borderRadius: 999,
                background: "#F5F0E8",
                color: "#0E0E0D",
                padding: "0.85rem 1.75rem",
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              Try again
            </button>
            {/* A plain anchor on purpose: this replaces the root layout and the client router may be what broke. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                borderRadius: 999,
                border: "1px solid rgba(245,240,232,0.35)",
                color: "#F5F0E8",
                padding: "0.85rem 1.75rem",
                fontSize: 14,
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Back to home
            </a>
          </div>
          {digest ? (
            <p style={{ margin: "3rem 0 0", fontFamily: "ui-monospace, monospace", fontSize: 12, opacity: 0.45 }}>
              Reference {digest}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
