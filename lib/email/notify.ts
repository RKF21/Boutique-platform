import "server-only";
import { getBookingDetail } from "@/lib/data/bookings";
import { env } from "@/lib/env";
import { sendEmail, type EmailResult } from "@/lib/email/resend";
import { bookingCancellationEmail, bookingConfirmationEmail } from "@/lib/email/templates";

export type BookingEmailKind = "confirmation" | "cancellation";

/**
 * Loads the reservation fresh (so the email always reflects what is in the database),
 * renders it and sends it to the guest. Never throws. Call it from `after()` so the
 * guest does not wait on an email provider. Day 4's admin actions reuse it.
 */
export async function notifyBooking(reference: string, kind: BookingEmailKind): Promise<EmailResult> {
  try {
    const booking = await getBookingDetail(reference, { userId: "", isAdmin: true });
    if (!booking) return { status: "failed", reason: "booking not found" };

    const base = env.BETTER_AUTH_URL.replace(/\/$/, "");
    const rendered =
      kind === "confirmation"
        ? bookingConfirmationEmail(booking, `${base}/booking/${booking.reference}`)
        : bookingCancellationEmail(booking, `${base}/stays`);

    return await sendEmail({ to: booking.guest.email, ...rendered });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`[email] could not prepare ${kind} email for ${reference}: ${reason}`);
    return { status: "failed", reason };
  }
}
