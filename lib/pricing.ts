/**
 * Single source of truth for money maths. Pure and integer-only (cents),
 * so the seed, the Day 3 booking Server Action and the live widget all agree.
 * The client may DISPLAY a quote, but the server always recomputes it.
 */
export const SERVICE_FEE_RATE = 0.08;
export const TAX_RATE = 0.1;

export type QuoteExperienceInput = {
  pricePerGuestCents: number;
  guests: number;
};

export type QuoteInput = {
  nightlyRateCents: number;
  nights: number;
  experiences?: QuoteExperienceInput[];
};

export type Quote = {
  nights: number;
  staySubtotalCents: number;
  experiencesSubtotalCents: number;
  serviceFeeCents: number;
  taxCents: number;
  totalCents: number;
};

function assertPositiveInt(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${label} must be a positive integer`);
  }
}

export function calculateQuote(input: QuoteInput): Quote {
  assertPositiveInt(input.nightlyRateCents, "nightlyRateCents");
  assertPositiveInt(input.nights, "nights");

  let experiencesSubtotalCents = 0;
  for (const item of input.experiences ?? []) {
    assertPositiveInt(item.pricePerGuestCents, "pricePerGuestCents");
    assertPositiveInt(item.guests, "guests");
    experiencesSubtotalCents += item.pricePerGuestCents * item.guests;
  }

  const staySubtotalCents = input.nightlyRateCents * input.nights;
  const base = staySubtotalCents + experiencesSubtotalCents;
  const serviceFeeCents = Math.round(base * SERVICE_FEE_RATE);
  const taxCents = Math.round((base + serviceFeeCents) * TAX_RATE);

  return {
    nights: input.nights,
    staySubtotalCents,
    experiencesSubtotalCents,
    serviceFeeCents,
    taxCents,
    totalCents: base + serviceFeeCents + taxCents,
  };
}
