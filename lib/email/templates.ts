import type { BookingDetail } from "@/lib/data/bookings";
import { SERVICE_FEE_RATE, TAX_RATE } from "@/lib/pricing";
import { addDaysIso, formatLongDate } from "@/lib/booking/dates";
import { formatMoneyExact } from "@/lib/format";

/**
 * Transactional email bodies. Plain table-based HTML with inline styles, which is what
 * Gmail, Outlook and Apple Mail all render consistently, plus a text alternative.
 * Every dynamic value goes through esc(): property names and special requests are
 * editable by admins and guests, so they are untrusted in an HTML context.
 */

export type RenderedEmail = { subject: string; html: string; text: string };

const INK = "#1A1816";
const STONE = "#F3EFEA";
const BRONZE = "#B8864B";
const MUTED = "#6B645C";
const RULE = "#DDD5C9";
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type Row = { label: string; value: string; strong?: boolean };

function rowHtml(row: Row): string {
  const weight = row.strong ? "600" : "400";
  const top = row.strong ? `border-top:1px solid ${RULE};` : "";
  return `<tr>
  <td style="padding:${row.strong ? "14px" : "6px"} 0 6px 0;${top}font:${weight} 14px/1.4 ${SANS};color:${row.strong ? INK : MUTED};">${esc(row.label)}</td>
  <td align="right" style="padding:${row.strong ? "14px" : "6px"} 0 6px 0;${top}font:${weight} 14px/1.4 ${SANS};color:${INK};">${esc(row.value)}</td>
</tr>`;
}

function shell(args: {
  preheader: string;
  eyebrow: string;
  heading: string;
  intro: string;
  heroImage: string;
  heroAlt: string;
  detailRows: Row[];
  priceRows: Row[];
  note: string | null;
  ctaLabel: string;
  ctaUrl: string;
}): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(args.heading)}</title></head>
<body style="margin:0;padding:0;background:${STONE};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(args.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${STONE};">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#FFFFFF;">
    <tr><td style="padding:28px 36px 0 36px;font:500 13px/1 ${SERIF};letter-spacing:0.32em;text-transform:uppercase;color:${INK};">Solenne</td></tr>
    <tr><td style="padding:24px 0 0 0;"><img src="${esc(args.heroImage)}" alt="${esc(args.heroAlt)}" width="600" style="display:block;width:100%;height:auto;border:0;"></td></tr>
    <tr><td style="padding:32px 36px 0 36px;">
      <p style="margin:0;font:600 11px/1 ${SANS};letter-spacing:0.24em;text-transform:uppercase;color:${BRONZE};">${esc(args.eyebrow)}</p>
      <h1 style="margin:14px 0 0 0;font:400 32px/1.15 ${SERIF};color:${INK};">${esc(args.heading)}</h1>
      <p style="margin:16px 0 0 0;font:400 15px/1.6 ${SANS};color:${MUTED};">${esc(args.intro)}</p>
    </td></tr>
    <tr><td style="padding:28px 36px 0 36px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${RULE};">
        ${args.detailRows.map(rowHtml).join("\n")}
      </table>
    </td></tr>
    <tr><td style="padding:20px 36px 0 36px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${RULE};">
        ${args.priceRows.map(rowHtml).join("\n")}
      </table>
    </td></tr>
    ${
      args.note
        ? `<tr><td style="padding:20px 36px 0 36px;font:400 13px/1.6 ${SANS};color:${MUTED};">${esc(args.note)}</td></tr>`
        : ""
    }
    <tr><td style="padding:32px 36px 0 36px;">
      <a href="${esc(args.ctaUrl)}" style="display:inline-block;background:${INK};color:${STONE};padding:14px 28px;font:600 14px/1 ${SANS};text-decoration:none;">${esc(args.ctaLabel)}</a>
    </td></tr>
    <tr><td style="padding:36px;font:400 12px/1.6 ${SANS};color:${MUTED};">Solenne, boutique stays and lived experiences.<br>Reply to this email and the house team will help.</td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

function detailRows(booking: BookingDetail): Row[] {
  return [
    { label: "Reference", value: booking.reference },
    { label: "Stay", value: `${booking.property.name}, ${booking.property.destination}` },
    { label: "Check-in", value: formatLongDate(booking.checkIn) },
    { label: "Check-out", value: formatLongDate(booking.checkOut) },
    { label: "Guests", value: String(booking.guests) },
    ...(booking.specialRequests ? [{ label: "Requests", value: booking.specialRequests }] : []),
  ];
}

function priceRows(booking: BookingDetail): Row[] {
  const q = booking.quote;
  return [
    {
      label: `${formatMoneyExact(booking.property.nightlyRateCents)} x ${q.nights} ${q.nights === 1 ? "night" : "nights"}`,
      value: formatMoneyExact(q.staySubtotalCents),
    },
    ...booking.experiences.map((e) => ({
      label: `${e.title} (${e.guests} ${e.guests === 1 ? "guest" : "guests"})`,
      value: formatMoneyExact(e.totalCents),
    })),
    { label: `Service fee (${Math.round(SERVICE_FEE_RATE * 100)}%)`, value: formatMoneyExact(q.serviceFeeCents) },
    { label: `Taxes (${Math.round(TAX_RATE * 100)}%)`, value: formatMoneyExact(q.taxCents) },
    { label: "Total", value: formatMoneyExact(q.totalCents), strong: true },
  ];
}

function toText(heading: string, intro: string, rows: Row[], extra: string[], url: string): string {
  const lines = rows.map((r) => `${r.label}: ${r.value}`);
  return [heading, "", intro, "", ...lines, "", ...extra, url, "", "Solenne"].join("\n");
}

export function bookingConfirmationEmail(booking: BookingDetail, manageUrl: string): RenderedEmail {
  const firstName = booking.guest.name.split(" ")[0] ?? "there";
  const freeUntil = addDaysIso(booking.checkIn, -Math.max(0, booking.property.freeCancellationDays));
  const note = `Free cancellation until ${formatLongDate(freeUntil)}. After that, please contact the house team.`;
  const heading = "Your stay is confirmed";
  const intro = `Thank you, ${firstName}. ${booking.property.name} is expecting you.`;
  const detail = detailRows(booking);
  const price = priceRows(booking);

  return {
    subject: `Your Solenne reservation ${booking.reference} is confirmed`,
    html: shell({
      preheader: `${booking.property.name}, ${formatLongDate(booking.checkIn)} to ${formatLongDate(booking.checkOut)}`,
      eyebrow: "Reservation confirmed",
      heading,
      intro,
      heroImage: booking.property.heroImage,
      heroAlt: booking.property.name,
      detailRows: detail,
      priceRows: price,
      note,
      ctaLabel: "View your reservation",
      ctaUrl: manageUrl,
    }),
    text: toText(heading, intro, [...detail, ...price], [note, "View your reservation:"], manageUrl),
  };
}

export function bookingCancellationEmail(booking: BookingDetail, manageUrl: string): RenderedEmail {
  const firstName = booking.guest.name.split(" ")[0] ?? "there";
  const heading = "Your reservation is cancelled";
  const intro = `${firstName}, we have cancelled your stay at ${booking.property.name}. We hope to host you another time.`;
  const detail = [
    ...detailRows(booking),
    ...(booking.cancellationReason ? [{ label: "Reason", value: booking.cancellationReason }] : []),
  ];
  const price = priceRows(booking);
  const note = "Nothing further is due for this reservation.";

  return {
    subject: `Your Solenne reservation ${booking.reference} has been cancelled`,
    html: shell({
      preheader: `${booking.property.name} on ${formatLongDate(booking.checkIn)} is cancelled`,
      eyebrow: "Reservation cancelled",
      heading,
      intro,
      heroImage: booking.property.heroImage,
      heroAlt: booking.property.name,
      detailRows: detail,
      priceRows: price,
      note,
      ctaLabel: "Find another stay",
      ctaUrl: manageUrl,
    }),
    text: toText(heading, intro, [...detail, ...price], [note, "Find another stay:"], manageUrl),
  };
}
