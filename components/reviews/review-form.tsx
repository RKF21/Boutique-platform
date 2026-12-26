"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { StarIcon } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { submitReview } from "@/lib/actions/reviews";
import {
  MAX_REVIEW_LENGTH,
  MAX_REVIEW_TITLE_LENGTH,
  reviewInputSchema,
} from "@/lib/validation/review";

type Props = {
  bookingId: string;
  propertyName: string;
};

/**
 * Inline review composer for a COMPLETED stay. Client-side zod gives instant field errors;
 * the Server Action re-validates and re-checks ownership and eligibility, so nothing here
 * is trusted. On success the page re-fetches and the form is replaced by the saved review.
 */
export function ReviewForm({ bookingId, propertyName }: Props) {
  const router = useRouter();
  const uid = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  // Architectural reveal: the panel opens like a frame being drawn, not a fade.
  useGSAP(
    () => {
      const panel = panelRef.current;
      if (!open || !panel) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.fromTo(
        panel,
        { clipPath: "inset(0% 0% 100% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "expo.out", clearProps: "clipPath" },
      );
    },
    { scope: panelRef, dependencies: [open] },
  );

  if (done) {
    return <p className="text-sm text-muted-foreground">Thank you. Your review is on its way to the stay page.</p>;
  }

  if (!open) {
    return (
      <Button variant="outline" size="lg" className="h-11 px-5" onClick={() => setOpen(true)}>
        Write a review
      </Button>
    );
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const payload = { bookingId, rating: rating || undefined, title, body };
    const parsed = reviewInputSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[issue.path.join(".") || "form"] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});

    startTransition(async () => {
      try {
        const result = await submitReview(parsed.data);
        if (result.ok) {
          setDone(true);
          router.refresh();
          return;
        }
        if (result.fieldErrors) setErrors(result.fieldErrors);
        setFormError(result.message);
        // The review already exists (double submit, other tab): re-fetch to show it.
        if (result.code === "ALREADY_REVIEWED") router.refresh();
      } catch {
        setFormError("Something went wrong. Please try again.");
      }
    });
  };

  const shown = hover || rating;

  return (
    <div ref={panelRef} className="border border-border p-6">
      <form onSubmit={submit} noValidate className="space-y-6">
        <div>
          <p className="font-display text-2xl font-light">How was {propertyName}?</p>
          <p className="mt-1 text-sm text-muted-foreground">Only guests who completed a stay can review it.</p>
        </div>

        <fieldset aria-describedby={errors.rating ? `${uid}-rating-error` : undefined}>
          <legend className="text-sm text-muted-foreground">Your rating</legend>
          <div className="mt-2 flex gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((value) => (
              <label
                key={value}
                className="relative cursor-pointer rounded-sm p-1 has-focus-visible:ring-2 has-focus-visible:ring-[color:var(--bronze)]"
                onMouseEnter={() => setHover(value)}
              >
                <input
                  type="radio"
                  name={`${uid}-rating`}
                  value={value}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  className="sr-only"
                  aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                />
                <StarIcon
                  aria-hidden="true"
                  className={`size-7 transition-colors ${shown >= value ? "text-[color:var(--bronze)]" : "opacity-30"}`}
                  fill={shown >= value ? "currentColor" : "none"}
                />
              </label>
            ))}
          </div>
          {errors.rating ? (
            <p id={`${uid}-rating-error`} role="alert" className="mt-2 text-sm text-destructive">
              {errors.rating}
            </p>
          ) : null}
        </fieldset>

        <div className="space-y-2">
          <label htmlFor={`${uid}-title`} className="text-sm text-muted-foreground">
            Headline (optional)
          </label>
          <Input
            id={`${uid}-title`}
            className="h-10"
            value={title}
            maxLength={MAX_REVIEW_TITLE_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={Boolean(errors.title)}
          />
          {errors.title ? <p className="text-sm text-destructive">{errors.title}</p> : null}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${uid}-body`} className="text-sm text-muted-foreground">
            Your review
          </label>
          <Textarea
            id={`${uid}-body`}
            rows={5}
            value={body}
            maxLength={MAX_REVIEW_LENGTH}
            onChange={(e) => setBody(e.target.value)}
            aria-invalid={Boolean(errors.body)}
            aria-describedby={errors.body ? `${uid}-body-error` : undefined}
          />
          <div className="flex justify-between gap-4 text-sm">
            <span id={`${uid}-body-error`} role={errors.body ? "alert" : undefined} className="text-destructive">
              {errors.body ?? ""}
            </span>
            <span className="text-muted-foreground tabular-nums">
              {body.length}/{MAX_REVIEW_LENGTH}
            </span>
          </div>
        </div>

        {formError && !errors.body && !errors.rating && !errors.title ? (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        ) : null}

        <div className="flex gap-3">
          <Button type="submit" size="lg" className="h-11 px-6" disabled={pending}>
            {pending ? "Saving…" : "Publish review"}
          </Button>
          <Button type="button" variant="ghost" size="lg" className="h-11 px-4" onClick={() => setOpen(false)} disabled={pending}>
            Not now
          </Button>
        </div>
      </form>
    </div>
  );
}
