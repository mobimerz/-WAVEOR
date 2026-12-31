import "server-only";
import { createHash } from "node:crypto";

export const env = {
  databaseUrl: process.env.DATABASE_URL || "",
  siteUrl: (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  authSecret: process.env.BETTER_AUTH_SECRET || "",
  ownerEmail: (process.env.OWNER_EMAIL || "").trim().toLowerCase(),
  currency: process.env.CURRENCY || "USD",
  provider: (process.env.PAYMENT_PROVIDER || "test") as "test" | "razorpay" | "stripe",
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || "",
    keySecret: process.env.RAZORPAY_KEY_SECRET || "",
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  },
  stripe: { secretKey: process.env.STRIPE_SECRET_KEY || "", webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "" },
  google: { id: process.env.GOOGLE_CLIENT_ID || "", secret: process.env.GOOGLE_CLIENT_SECRET || "" },
  blobToken: process.env.BLOB_READ_WRITE_TOKEN || "",
  resendKey: process.env.RESEND_API_KEY || "",
  emailFrom: process.env.EMAIL_FROM || "",
};

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
export const isLocalUrl = (url: string) => { try { return LOCAL.has(new URL(url).hostname); } catch { return false; } };

/** A deployed site must set its own secret; a local one gets a throwaway. */
export function authSecret() {
  if (env.authSecret) return env.authSecret;
  if (process.env.VERCEL || !isLocalUrl(env.siteUrl)) throw new Error("Set BETTER_AUTH_SECRET before running this site online.");
  return createHash("sha256").update(`local-only:${process.cwd()}`).digest("hex");
}

/** The pretend payment screen: local computers only, never on a deployed site. */
export function testPaymentsAllowed(host?: string | null) {
  if (env.provider !== "test" || process.env.VERCEL || !isLocalUrl(env.siteUrl)) return false;
  return !host || isLocalUrl(`http://${host}`);
}
