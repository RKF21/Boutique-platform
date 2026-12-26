import { tone } from "@/lib/design";
import { formatMoneyExact } from "@/lib/format";
import { SERVICE_FEE_RATE, TAX_RATE, type Quote } from "@/lib/pricing";

type Props = {
  nightlyRateCents: number;
  quote: Quote;
  experiences: { title: string; guests: number; totalCents: number }[];
  /** Only the widget animates the total; it passes a ref-able id. */
  totalId?: string;
};

/**
 * Itemised price, in the order a guest reads it. Pure markup with no hooks, so the live
 * widget (client) and the confirmation page (server) render exactly the same lines.
 * The widget feeds it the client's preview; the page feeds it the numbers stored by the server.
 */
export function PriceBreakdown({ nightlyRateCents, quote, experiences, totalId }: Props) {
  const rows: { key: string; label: string; amount: number }[] = [
    {
      key: "stay",
      label: `${formatMoneyExact(nightlyRateCents)} × ${quote.nights} ${quote.nights === 1 ? "night" : "nights"}`,
      amount: quote.staySubtotalCents,
    },
    ...experiences.map((e) => ({
      key: `exp-${e.title}`,
      label: `${e.title}, ${e.guests} ${e.guests === 1 ? "guest" : "guests"}`,
      amount: e.totalCents,
    })),
    { key: "fee", label: `Service fee (${Math.round(SERVICE_FEE_RATE * 100)}%)`, amount: quote.serviceFeeCents },
    { key: "tax", label: `Taxes (${Math.round(TAX_RATE * 100)}%)`, amount: quote.taxCents },
  ];

  return (
    <dl className="text-sm">
      {rows.map((row) => (
        <div key={row.key} className="flex justify-between gap-4 py-1.5">
          <dt className={tone.muted}>{row.label}</dt>
          <dd className="shrink-0 tabular-nums">{formatMoneyExact(row.amount)}</dd>
        </div>
      ))}
      <div className={`mt-2 flex items-baseline justify-between gap-4 border-t pt-3 ${tone.line}`}>
        <dt className="font-medium">Total</dt>
        <dd id={totalId} className="text-lg font-medium tabular-nums">
          {formatMoneyExact(quote.totalCents)}
        </dd>
      </div>
    </dl>
  );
}
