import "server-only";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { authSecret, env } from "@/lib/env";
import { db, pool } from "./db";
import { sendEmail } from "./email";

/** Also used by the database setup, which makes the sign-in tables from it. */
export function authOptions() {
  return {
    baseURL: env.siteUrl,
    secret: authSecret(),
    database: pool(),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail(user.email, "Reset your ØWAVEOR password", `Open this link to choose a new password:\n${url}\n\nIf you did not ask for this, ignore this email.`);
      },
    },
    socialProviders: env.google.id && env.google.secret ? { google: { clientId: env.google.id, clientSecret: env.google.secret } } : {},
    user: { additionalFields: { role: { type: "string", defaultValue: "customer", input: false } } },
    rateLimit: { enabled: true, window: 60, max: 100, customRules: { "/sign-in/email": { window: 60, max: 10 }, "/sign-up/email": { window: 60, max: 10 }, "/change-password": { window: 60, max: 5 } } },
    plugins: [nextCookies()],
  } satisfies BetterAuthOptions;
}
const create = () => betterAuth(authOptions());

let instance: ReturnType<typeof create> | undefined;
export const auth = () => (instance ??= create());

export type Role = "owner" | "editor" | "customer";
export interface SessionUser { id: string; email: string; name: string; role: Role }

export async function currentUser(): Promise<SessionUser | null> {
  await db();
  const session = await auth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const u = session.user as typeof session.user & { role?: Role };
  return { id: u.id, email: u.email, name: u.name, role: u.role ?? "customer" };
}

export const isStaff = (u: SessionUser | null) => u?.role === "owner" || u?.role === "editor";

/** For admin pages only the owner may open. */
export async function requireOwner(): Promise<SessionUser> {
  const user = await requireStaff();
  if (user.role !== "owner") (await import("next/navigation")).redirect("/admin?only=owner");
  return user;
}

/** For admin pages. */
export async function requireStaff(): Promise<SessionUser> {
  const user = await currentUser();
  // Loaded here so that command-line scripts can use this file without the page router.
  if (!isStaff(user)) (await import("next/navigation")).redirect("/admin/sign-in");
  return user!;
}
