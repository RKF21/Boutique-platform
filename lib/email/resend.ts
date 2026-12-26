import "server-only";
import { Resend } from "resend";
import { env } from "@/lib/env";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export type EmailResult =
  | { status: "sent"; id: string | null }
  | { status: "logged"; reason: string }
  | { status: "failed"; reason: string };

/** Reserved TLDs and example domains never receive mail; sending to them only hurts sender reputation. */
const UNDELIVERABLE = /(\.test|\.invalid|\.example|\.localhost)$|@example\.(com|org|net)$/i;

let client: Resend | null = null;

function getClient(apiKey: string): Resend {
  client ??= new Resend(apiKey);
  return client;
}

/**
 * Sends one transactional email. NEVER throws: a mail outage must not undo a booking.
 *  - No RESEND_API_KEY (local dev): the message is logged to the server console instead.
 *  - Demo/test addresses (guest@solenne.test): logged, never sent.
 *  - Resend's onboarding@resend.dev sender can only deliver to the account owner's own
 *    address until you verify a domain; that rejection is logged, not thrown.
 */
export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  if (UNDELIVERABLE.test(message.to)) {
    console.info(`[email] skipped (reserved address) -> ${message.to}: ${message.subject}`);
    return { status: "logged", reason: "reserved address" };
  }

  if (!env.RESEND_API_KEY) {
    console.info(`[email] RESEND_API_KEY not set, logging instead -> ${message.to}: ${message.subject}\n${message.text}`);
    return { status: "logged", reason: "no api key" };
  }

  try {
    const { data, error } = await getClient(env.RESEND_API_KEY).emails.send({
      from: env.EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
    if (error) {
      console.error(`[email] Resend rejected "${message.subject}" for ${message.to}: ${error.name}: ${error.message}`);
      return { status: "failed", reason: error.message };
    }
    return { status: "sent", id: data?.id ?? null };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`[email] sending "${message.subject}" to ${message.to} threw: ${reason}`);
    return { status: "failed", reason };
  }
}
