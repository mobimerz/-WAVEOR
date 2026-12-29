"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useCart } from "../cart";
import { CartLines } from "./CartLines";
import { Summary } from "./Summary";

const post = (url: string, data: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

export function CartPage() {
  return (
    <div style={{ display: "grid", gap: 32, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
      <div><CartLines /></div>
      <Summary><Link className="btn btn-wide" href="/checkout">Checkout</Link></Summary>
    </div>
  );
}

export function TestPayment({ number, token }: { number: string; token: string }) {
  const router = useRouter();
  // Buttons wake up once the page can answer them, so an early click is not lost.
  const [busy, setBusy] = useState(true);
  useEffect(() => setBusy(false), []);
  async function act(action: "succeed" | "fail" | "cancel") {
    setBusy(true);
    await post("/api/checkout/test", { number, token, action });
    router.push(action === "cancel" ? "/checkout?cancelled=1" : `/order/${number}?token=${token}`);
  }
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <button className="btn" disabled={busy} onClick={() => act("succeed")}>Pay successfully</button>
      <button className="btn btn-line" disabled={busy} onClick={() => act("fail")}>Make the payment fail</button>
      <button className="btn btn-line" disabled={busy} onClick={() => act("cancel")}>Cancel payment</button>
    </div>
  );
}

/** On the confirmation page: empties the cart once paid, and waits for a slow provider. */
export function OrderWatcher({ paid, waiting, number, token, sessionId }: { paid: boolean; waiting: boolean; number: string; token: string; sessionId: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!paid || sessionStorage.getItem(`ow-done-${number}`)) return;
    sessionStorage.setItem(`ow-done-${number}`, "1");
    void Promise.resolve(useCart.persist.rehydrate()).then(() => { useCart.getState().replace([]); useCart.getState().setCode(""); });
  }, [paid, number]);
  useEffect(() => {
    if (!waiting) return;
    if (sessionId) void post("/api/checkout/confirm", { number, token, data: { session_id: sessionId } }).then((r) => r.ok && router.refresh());
    let n = 0;
    const t = setInterval(() => { if (++n > 20) clearInterval(t); else router.refresh(); }, 3000);
    return () => clearInterval(t);
  }, [waiting, sessionId, number, token, router]);
  return null;
}

export function TrackForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await post("/api/track", Object.fromEntries(new FormData(e.currentTarget)));
    const data = await res.json();
    if (res.ok) router.push(data.url);
    else setError(data.error);
  }
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 14, maxWidth: 420 }}>
      <label className="field">Order number<input name="number" required placeholder="OW12345678" /></label>
      <label className="field">Email used for the order<input name="email" type="email" required autoComplete="email" /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn">Find my order</button>
    </form>
  );
}

export function AuthForms({ google, admin, reset }: { google: boolean; admin?: boolean; reset?: string }) {
  const [mode, setMode] = useState<"in" | "up" | "forgot" | "reset">(reset ? "reset" : "in");
  const [message, setMessage] = useState<{ error?: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const home = admin ? "/admin" : "/account";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true); setMessage(null);
    const result =
      mode === "in" ? await authClient.signIn.email({ email: f.email, password: f.password })
      : mode === "up" ? await authClient.signUp.email({ email: f.email, password: f.password, name: f.name })
      : mode === "forgot" ? await authClient.requestPasswordReset({ email: f.email, redirectTo: "/account/reset" })
      : await authClient.resetPassword({ newPassword: f.password, token: reset! });
    setBusy(false);
    if (result.error) return setMessage({ error: true, text: result.error.message || "That did not work. Check your details and try again." });
    if (mode === "forgot") return setMessage({ text: "If there is an account for that email, a reset link is on its way." });
    if (mode === "reset") { setMode("in"); return setMessage({ text: "Password changed. Sign in with the new one." }); }
    router.push(home);
    router.refresh();
  }

  const titles = { in: admin ? "Sign in to manage your site" : "Welcome back", up: "Create account", forgot: "Reset your password", reset: "Choose a new password" };
  return (
    <div style={{ width: "min(420px, 100%)", marginInline: "auto", display: "grid", gap: 14 }}>
      <h1 style={{ fontSize: "1.9rem", margin: 0 }}>{titles[mode]}</h1>
      {!admin && mode === "in" && <p className="note">Sign in to your ØWAVEOR account</p>}
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        {mode === "up" && <label className="field">Your name<input name="name" required autoComplete="name" /></label>}
        {mode !== "reset" && <label className="field">Email address<input name="email" type="email" required autoComplete="email" /></label>}
        {mode !== "forgot" && <label className="field">{mode === "in" ? "Password" : "Password (8 characters or more)"}<input name="password" type="password" required minLength={mode === "in" ? 1 : 8} autoComplete={mode === "in" ? "current-password" : "new-password"} /></label>}
        {message && <p className={message.error ? "error" : "note"} role="alert">{message.text}</p>}
        <button className="btn" disabled={busy}>{{ in: "Sign in", up: "Create account", forgot: "Send reset link", reset: "Save password" }[mode]}</button>
      </form>
      {google && (mode === "in" || mode === "up") && <button type="button" className="btn btn-line" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: home })}>Sign in with Google</button>}
      <div className="row">
        {mode === "in" ? <button type="button" className="link" onClick={() => { setMode("forgot"); setMessage(null); }}>Forgot password?</button>
          : <button type="button" className="link" onClick={() => { setMode("in"); setMessage(null); }}>Back to sign in</button>}
        {mode === "in" && !admin && <button type="button" className="link" onClick={() => { setMode("up"); setMessage(null); }}>Create account</button>}
      </div>
    </div>
  );
}

export function SignOut({ to = "/account" }: { to?: string }) {
  return <button type="button" className="btn btn-line" onClick={async () => { await authClient.signOut(); sessionStorage.removeItem("ow-merged"); useCart.getState().replace([]); location.assign(to); }}>Sign out</button>;
}
