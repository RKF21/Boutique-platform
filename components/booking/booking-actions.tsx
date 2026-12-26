"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cancelBooking, confirmBooking } from "@/lib/actions/booking";

function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

type HoldPanelProps = {
  reference: string;
  /** ISO timestamp of Booking.holdExpiresAt. */
  holdExpiresAt: string;
  propertySlug: string;
};

/**
 * Countdown + Confirm / Release for a live PENDING hold. The server decides everything:
 * the countdown is only a display, and a click after expiry is refused by confirmBooking.
 * `now` starts as null so server and client render the same HTML (no hydration mismatch).
 */
export function HoldPanel({ reference, holdExpiresAt, propertySlug }: HoldPanelProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [now, setNow] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refreshed = useRef(false);
  const expiresAt = new Date(holdExpiresAt).getTime();

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = now === null ? null : expiresAt - now;
  const expired = remaining !== null && remaining <= 0;

  useEffect(() => {
    if (expired && !refreshed.current) {
      refreshed.current = true;
      router.refresh(); // the server page now shows the expired state
    }
  }, [expired, router]);

  const confirm = () => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await confirmBooking({ reference });
        if (result.ok) {
          router.refresh();
          return;
        }
        setError(result.message);
        if (result.code === "HOLD_EXPIRED") router.refresh();
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  };

  const release = () => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await cancelBooking({ reference });
        if (result.ok) {
          router.replace(`/stays/${propertySlug}`);
          return;
        }
        setError(result.message);
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  };

  return (
    <div className="border border-border p-6">
      <p className="text-[0.7rem] uppercase tracking-[0.28em] text-bronze">Your dates are held</p>
      <p
        className="mt-3 font-display text-6xl font-light tabular-nums"
        aria-live="off"
        aria-label={remaining === null ? "Time remaining" : `${formatClock(remaining)} remaining`}
      >
        {remaining === null ? "–:––" : formatClock(remaining)}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        Confirm before the timer ends or the dates are released to other guests.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button className="h-12 flex-1 text-base" onClick={confirm} disabled={pending || expired}>
          {pending ? "Working…" : "Confirm reservation"}
        </Button>
        <Button variant="outline" className="h-12 sm:px-6" onClick={release} disabled={pending}>
          Release dates
        </Button>
      </div>

      {error ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type CancelProps = { reference: string };

/** Two-step cancel for a CONFIRMED stay. Eligibility is re-checked on the server. */
export function CancelStayButton({ reference }: CancelProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = () => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await cancelBooking({ reference });
        if (result.ok) {
          setAsking(false);
          router.refresh();
          return;
        }
        setError(result.message);
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  };

  if (!asking) {
    return (
      <Button variant="outline" onClick={() => setAsking(true)}>
        Cancel reservation
      </Button>
    );
  }

  return (
    <div className="border border-border p-5">
      <p className="text-sm">Cancel this reservation? The dates will be released and we will email you a confirmation.</p>
      <div className="mt-4 flex gap-3">
        <Button variant="destructive" onClick={cancel} disabled={pending}>
          {pending ? "Cancelling…" : "Yes, cancel it"}
        </Button>
        <Button variant="ghost" onClick={() => setAsking(false)} disabled={pending}>
          Keep my stay
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
