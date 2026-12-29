import "server-only";
import { env } from "@/lib/env";
import { db } from "./db";
import { Email } from "./models";

/** Every email is kept in the outbox. With a mail key it is also sent. */
export async function sendEmail(to: string, subject: string, text: string) {
  await db();
  let sent = false;
  if (env.resendKey && env.emailFrom) {
    sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.emailFrom, to, subject, text }),
    }).then((r) => r.ok, () => false);
  }
  await Email.create({ to, subject, text, sent });
}
