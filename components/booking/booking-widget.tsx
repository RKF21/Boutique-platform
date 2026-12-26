"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PriceBreakdown } from "@/components/booking/price-breakdown";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { createBooking } from "@/lib/actions/booking";
import {
  MAX_NIGHTS,
  blockedNightSet,
  isoToLocalDate,
  localDateToIso,
  nightsBetween,
  rangeHasBlockedNight,
  type DateRangeIso,
} from "@/lib/booking/dates";
import { HOLD_MINUTES } from "@/lib/booking/hold-constants";
import { DISPLAY, tone } from "@/lib/design";
import { formatDuration, formatMoney, formatShortDate } from "@/lib/format";
import { gsap, useGSAP } from "@/lib/gsap";
import { calculateQuote } from "@/lib/pricing";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { MAX_SPECIAL_REQUEST_LENGTH } from "@/lib/validation/booking";

export type WidgetExperience = {
  id: string;
  title: string;
  pricePerGuestCents: number;
  maxGuests: number;
  durationMinutes: number;
};

export type BookingWidgetProps = {
  property: {
    id: string;
    slug: string;
    nightlyRateCents: number;
    maxGuests: number;
    freeCancellationDays: number;
  };
  experiences: WidgetExperience[];
  /** Occupied nights as half-open [from, to) ranges. Shown struck through in the calendar. */
  blocked: DateRangeIso[];
  signedIn: boolean;
  initial: { from?: string; to?: string; guests?: number };
  ratingLabel: string | null;
};

type Notice = { tone: "info" | "error"; text: string } | null;
type Step = "plan" | "review";

const stepperButton =
  "flex size-8 items-center justify-center rounded-full border border-[color:color-mix(in_oklab,var(--ink)_24%,transparent)] text-lg leading-none transition-colors hover:bg-[color:color-mix(in_oklab,var(--ink)_8%,transparent)] disabled:opacity-30";

const labelClass = `mb-1 block text-xs font-medium ${tone.muted}`;

function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function BookingWidget({ property, experiences, blocked, signedIn, initial, ratingLabel }: BookingWidgetProps) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [pending, startTransition] = useTransition();

  const blockedSet = useMemo(() => blockedNightSet(blocked), [blocked]);

  const [from, setFrom] = useState<string | null>(() =>
    initial.from && initial.to && !rangeHasBlockedNight(initial.from, initial.to, blockedSet) ? initial.from : null,
  );
  const [to, setTo] = useState<string | null>(() =>
    initial.from && initial.to && !rangeHasBlockedNight(initial.from, initial.to, blockedSet) ? initial.to : null,
  );
  const [guests, setGuests] = useState(() => Math.max(1, Math.min(initial.guests ?? 2, property.maxGuests)));
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [requests, setRequests] = useState("");
  const [step, setStep] = useState<Step>("plan");
  const [datesOpen, setDatesOpen] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  // ───────── derived (the same maths the server runs; the server still recomputes) ─────────
  const nights = from && to ? nightsBetween(from, to) : 0;
  const chosen = experiences
    .filter((e) => selected[e.id] !== undefined)
    .map((e) => ({ experience: e, guests: Math.max(1, Math.min(selected[e.id] ?? 1, guests, e.maxGuests)) }));

  const quote =
    nights >= 1 && nights <= MAX_NIGHTS
      ? calculateQuote({
          nightlyRateCents: property.nightlyRateCents,
          nights,
          experiences: chosen.map((c) => ({ pricePerGuestCents: c.experience.pricePerGuestCents, guests: c.guests })),
        })
      : null;

  const breakdownLines = chosen.map((c) => ({
    title: c.experience.title,
    guests: c.guests,
    totalCents: c.experience.pricePerGuestCents * c.guests,
  }));

  const signInHref = (() => {
    const params = new URLSearchParams();
    if (from && to) {
      params.set("from", from);
      params.set("to", to);
    }
    params.set("guests", String(guests));
    return `/sign-in?next=${encodeURIComponent(`/stays/${property.slug}?${params.toString()}`)}`;
  })();

  // ───────── motion: transform/opacity/clip-path only ─────────
  const hasQuote = quote !== null;
  const firstRun = useRef(true);

  useGSAP(
    () => {
      if (reduced) return;
      const el = rootRef.current?.querySelector<HTMLElement>("[data-quote]");
      if (!el) return;
      gsap.fromTo(
        el,
        { clipPath: "inset(0 0 100% 0)", opacity: 0, y: 10 },
        { clipPath: "inset(0 0 0% 0)", opacity: 1, y: 0, duration: 0.7, ease: "expo.out", clearProps: "clipPath" },
      );
    },
    { scope: rootRef, dependencies: [hasQuote, step, reduced] },
  );

  useGSAP(
    () => {
      if (firstRun.current) {
        firstRun.current = false;
        return;
      }
      const panel = rootRef.current?.querySelector<HTMLElement>("[data-panel]");
      if (!panel || reduced) return;
      gsap.fromTo(
        panel,
        { x: step === "review" ? 28 : -28, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.55, ease: "power3.out" },
      );
    },
    { scope: rootRef, dependencies: [step, reduced] },
  );

  useGSAP(
    () => {
      if (reduced || !quote) return;
      const total = rootRef.current?.querySelector<HTMLElement>("#widget-total");
      if (!total) return;
      gsap.fromTo(total, { y: 8, opacity: 0.25 }, { y: 0, opacity: 1, duration: 0.45, ease: "power3.out" });
    },
    { scope: rootRef, dependencies: [quote?.totalCents, reduced] },
  );

  // ───────── calendar interaction ─────────
  const startSelection = (iso: string) => {
    if (blockedSet.has(iso)) {
      setNotice({ tone: "info", text: "That night is already booked. You can still choose it as your check-out day." });
      return;
    }
    setFrom(iso);
    setTo(null);
  };

  const handleDay = (date: Date) => {
    const iso = localDateToIso(date);
    setNotice(null);

    if (!from || to || iso <= from) {
      startSelection(iso);
      return;
    }
    if (rangeHasBlockedNight(from, iso, blockedSet)) {
      setNotice({ tone: "info", text: "Those dates include a night that is already booked, so we started a new selection." });
      if (!blockedSet.has(iso)) {
        setFrom(iso);
        setTo(null);
      }
      return;
    }
    if (nightsBetween(from, iso) > MAX_NIGHTS) {
      setNotice({ tone: "info", text: `Stays are limited to ${MAX_NIGHTS} nights online.` });
      return;
    }
    setTo(iso);
    setDatesOpen(false);
  };

  const dateLabel =
    from && to
      ? `${formatShortDate(from)} to ${formatShortDate(to)}, ${nights} ${nights === 1 ? "night" : "nights"}`
      : from
        ? `${formatShortDate(from)}, choose check-out`
        : "Add dates";

  // ───────── experiences ─────────
  const toggleExperience = (e: WidgetExperience) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[e.id] !== undefined) delete next[e.id];
      else next[e.id] = Math.min(guests, e.maxGuests);
      return next;
    });
  };

  const setExperienceGuests = (e: WidgetExperience, value: number) => {
    setSelected((prev) => ({ ...prev, [e.id]: Math.max(1, Math.min(value, guests, e.maxGuests)) }));
  };

  // ───────── reserve ─────────
  const reserve = () => {
    if (!from || !to) return;
    setNotice(null);
    startTransition(async () => {
      try {
        const result = await createBooking({
          propertyId: property.id,
          checkIn: from,
          checkOut: to,
          guests,
          experiences: chosen.map((c) => ({ experienceId: c.experience.id, guests: c.guests })),
          specialRequests: requests.trim() ? requests.trim() : undefined,
        });

        if (result.ok) {
          router.push(`/booking/${result.reference}`);
          return;
        }
        if (result.code === "UNAUTHENTICATED") {
          router.push(signInHref);
          return;
        }
        setNotice({ tone: "error", text: result.message });
        if (result.code === "DATES_TAKEN") {
          setFrom(null);
          setTo(null);
          setStep("plan");
          router.refresh(); // pull the fresh calendar
        }
      } catch {
        setNotice({ tone: "error", text: "Something went wrong. Please try again." });
      }
    });
  };

  const noticeEl = notice ? (
    <p
      role={notice.tone === "error" ? "alert" : "status"}
      className={`text-sm ${notice.tone === "error" ? "text-destructive" : tone.muted}`}
    >
      {notice.text}
    </p>
  ) : null;

  return (
    <div ref={rootRef} className={`rounded-sm border p-6 sm:p-7 ${tone.lineStrong}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className={`${DISPLAY} text-4xl`}>
          {formatMoney(property.nightlyRateCents)}
          <span className={`ml-1.5 font-sans text-sm ${tone.muted}`}>a night</span>
        </p>
        {ratingLabel ? <p className="text-sm">★ {ratingLabel}</p> : null}
      </div>

      {step === "plan" ? (
        <div data-panel className="mt-6 space-y-5">
          <div>
            <span className={labelClass}>Dates</span>
            <Popover open={datesOpen} onOpenChange={setDatesOpen}>
              <PopoverTrigger
                className={`flex h-11 w-full items-center justify-between gap-3 border-b bg-transparent px-0 text-left text-sm focus-visible:border-[color:var(--bronze)] focus-visible:outline-none ${tone.lineStrong}`}
              >
                <span className={from ? "" : tone.muted}>{dateLabel}</span>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-auto p-0">
                <Calendar
                  mode="range"
                  numberOfMonths={1}
                  selected={from ? { from: isoToLocalDate(from), to: to ? isoToLocalDate(to) : undefined } : undefined}
                  onDayClick={handleDay}
                  disabled={{ before: startOfToday() }}
                  defaultMonth={from ? isoToLocalDate(from) : startOfToday()}
                  modifiers={{ booked: (date: Date) => blockedSet.has(localDateToIso(date)) }}
                  modifiersClassNames={{ booked: "[&_button]:line-through [&_button]:opacity-40" }}
                />
                <div className="border-t px-4 py-3 text-xs text-muted-foreground">
                  Struck-through nights are taken. Check-out can fall on a taken night.
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <div>
            <span className={labelClass} id="widget-guests-label">
              Guests
            </span>
            <div
              role="group"
              aria-labelledby="widget-guests-label"
              className={`flex h-11 items-center justify-between border-b ${tone.lineStrong}`}
            >
              <button
                type="button"
                aria-label="Fewer guests"
                className={stepperButton}
                disabled={guests <= 1}
                onClick={() => setGuests((g) => Math.max(1, g - 1))}
              >
                <span aria-hidden="true">−</span>
              </button>
              <span className="text-sm" aria-live="polite">
                {guests} {guests === 1 ? "guest" : "guests"}
              </span>
              <button
                type="button"
                aria-label="More guests"
                className={stepperButton}
                disabled={guests >= property.maxGuests}
                onClick={() => setGuests((g) => Math.min(property.maxGuests, g + 1))}
              >
                <span aria-hidden="true">+</span>
              </button>
            </div>
            <p className={`mt-1.5 text-xs ${tone.faint}`}>Sleeps up to {property.maxGuests}</p>
          </div>

          {experiences.length > 0 ? (
            <div>
              <span className={labelClass}>Add experiences</span>
              <ul className="space-y-2">
                {experiences.map((e) => {
                  const on = selected[e.id] !== undefined;
                  const count = Math.max(1, Math.min(selected[e.id] ?? 1, guests, e.maxGuests));
                  const cap = Math.min(guests, e.maxGuests);
                  return (
                    <li key={e.id} className={`rounded-sm border transition-colors ${on ? "border-[color:var(--bronze)]" : tone.line}`}>
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleExperience(e)}
                        className="flex w-full items-start justify-between gap-3 p-3 text-left"
                      >
                        <span>
                          <span className="block text-sm font-medium">{e.title}</span>
                          <span className={`block text-xs ${tone.muted}`}>
                            {formatMoney(e.pricePerGuestCents)} per guest, {formatDuration(e.durationMinutes)}
                          </span>
                        </span>
                        <span className={`shrink-0 text-xs ${on ? tone.bronze : tone.muted}`}>{on ? "Added" : "Add"}</span>
                      </button>
                      {on ? (
                        <div className={`flex items-center justify-between border-t px-3 py-2 ${tone.line}`}>
                          <span className={`text-xs ${tone.muted}`}>Guests for this experience</span>
                          <span className="flex items-center gap-3">
                            <button
                              type="button"
                              aria-label={`Fewer guests for ${e.title}`}
                              className={stepperButton}
                              disabled={count <= 1}
                              onClick={() => setExperienceGuests(e, count - 1)}
                            >
                              <span aria-hidden="true">−</span>
                            </button>
                            <span className="w-4 text-center text-sm tabular-nums">{count}</span>
                            <button
                              type="button"
                              aria-label={`More guests for ${e.title}`}
                              className={stepperButton}
                              disabled={count >= cap}
                              onClick={() => setExperienceGuests(e, count + 1)}
                            >
                              <span aria-hidden="true">+</span>
                            </button>
                          </span>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {quote ? (
            <div data-quote className={`border-t pt-4 ${tone.line}`}>
              <PriceBreakdown
                nightlyRateCents={property.nightlyRateCents}
                quote={quote}
                experiences={breakdownLines}
                totalId="widget-total"
              />
            </div>
          ) : null}

          {noticeEl}

          <Button className="h-12 w-full text-base" disabled={!quote} onClick={() => setStep("review")}>
            {quote ? "Review reservation" : "Choose your dates"}
          </Button>
        </div>
      ) : (
        <div data-panel className="mt-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium">
                {from ? formatShortDate(from) : ""} to {to ? formatShortDate(to) : ""}
              </p>
              <p className={`text-sm ${tone.muted}`}>
                {nights} {nights === 1 ? "night" : "nights"}, {guests} {guests === 1 ? "guest" : "guests"}
              </p>
            </div>
            <button type="button" onClick={() => setStep("plan")} className="text-sm underline underline-offset-4" disabled={pending}>
              Edit
            </button>
          </div>

          {quote ? (
            <div data-quote className={`border-t pt-4 ${tone.line}`}>
              <PriceBreakdown
                nightlyRateCents={property.nightlyRateCents}
                quote={quote}
                experiences={breakdownLines}
                totalId="widget-total"
              />
            </div>
          ) : null}

          <div>
            <label htmlFor="widget-requests" className={labelClass}>
              Special requests (optional)
            </label>
            <textarea
              id="widget-requests"
              value={requests}
              onChange={(e) => setRequests(e.target.value)}
              maxLength={MAX_SPECIAL_REQUEST_LENGTH}
              rows={3}
              placeholder="Arrival time, dietary notes, a celebration…"
              className={`w-full resize-none rounded-sm border bg-transparent p-3 text-sm placeholder:text-[color:color-mix(in_oklab,var(--ink)_40%,transparent)] focus-visible:border-[color:var(--bronze)] focus-visible:outline-none ${tone.lineStrong}`}
            />
          </div>

          {noticeEl}

          {signedIn ? (
            <Button className="h-12 w-full text-base" disabled={pending || !quote} onClick={reserve}>
              {pending ? "Holding your dates…" : "Hold these dates"}
            </Button>
          ) : (
            <Link
              href={signInHref}
              className="flex h-12 w-full items-center justify-center rounded-lg bg-primary text-base font-medium text-primary-foreground"
            >
              Sign in to reserve
            </Link>
          )}
          <p className={`text-center text-xs ${tone.muted}`}>
            Nothing is charged today. We hold your dates for {HOLD_MINUTES} minutes while you confirm.
          </p>
        </div>
      )}

      <p className={`mt-6 border-t pt-4 text-xs ${tone.muted} ${tone.line}`}>
        Free cancellation up to {property.freeCancellationDays} days before arrival.
      </p>
    </div>
  );
}
