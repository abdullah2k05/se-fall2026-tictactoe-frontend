import { createTransport } from "nodemailer";
import { ApiError } from "@/lib/api/errors";
import { getAppEnv } from "@/lib/env";

/**
 * Sends email through Gmail SMTP (NFR-2, REQ-ACC-5). Used for two-factor login codes and password
 * reset links. Configure SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASSWORD (a Google app password);
 * SMTP_FROM is optional. In development without SMTP the email is printed to the server console
 * instead, so the flows can be tried locally.
 */
export type Email = { to: string; subject: string; text: string; html?: string };

export type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
};

/** Pure: the SMTP settings from the environment, or null when they are incomplete. */
export function smtpConfig(
  env: Record<string, string | undefined> = process.env,
): SmtpConfig | null {
  const host = env.SMTP_HOST?.trim();
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASSWORD?.replace(/\s+/g, "");
  if (!host || !user || !pass) return null;
  const port = Number(env.SMTP_PORT ?? 465);
  return {
    host,
    port: Number.isInteger(port) && port > 0 ? port : 465,
    user,
    pass,
    from: env.SMTP_FROM?.trim() || `Tic Tac Toe <${user}>`,
  };
}

export type SendResult = { delivered: boolean };

/** Sends one email. Without SMTP it logs in development and fails in staging and production. */
export async function sendEmail(email: Email): Promise<SendResult> {
  const config = smtpConfig();
  if (!config) {
    if (getAppEnv() === "development") {
      console.info(
        `[email] SMTP not configured; email to ${email.to}:\n${email.subject}\n${email.text}`,
      );
      return { delivered: false };
    }
    throw new ApiError("SERVICE_UNAVAILABLE", "Email is not configured on this server.");
  }

  const transport = createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.pass },
  });
  try {
    await transport.sendMail({ from: config.from, ...email });
  } catch (error) {
    console.error("[email] sending failed:", error);
    throw new ApiError("SERVICE_UNAVAILABLE", "The email could not be sent. Try again later.");
  }
  return { delivered: true };
}
