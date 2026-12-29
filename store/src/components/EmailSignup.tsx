"use client";
import { useState } from "react";

export function EmailSignup({ title, note, button, inert }: { title: string; note: string; button: string; inert?: boolean }) {
  const [state, setState] = useState<{ ok?: boolean; message?: string; busy?: boolean }>({});
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inert) return;
    const email = String(new FormData(e.currentTarget).get("email") || "");
    setState({ busy: true });
    const res = await fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, source: location.pathname }) }).catch(() => null);
    setState(res?.ok ? { ok: true, message: "You are on the list." } : { message: res ? "Enter a valid email address." : "You seem to be offline. Try again." });
  }
  return (
    <div style={{ display: "grid", justifyItems: "center", textAlign: "center", gap: 10 }}>
      <h2 style={{ margin: 0 }}>{title}</h2>
      <p className="note" style={{ margin: 0 }}>{note}</p>
      {state.ok ? <p role="status">{state.message}</p> : (
        <form onSubmit={submit} noValidate style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", width: "100%" }}>
          <input className="input" style={{ maxWidth: 320 }} type="email" name="email" required autoComplete="email" aria-label="Email address" placeholder="you@example.com" />
          <button className="btn" disabled={state.busy}>{button}</button>
          <p role="status" className="error" style={{ width: "100%" }}>{state.message}</p>
        </form>
      )}
    </div>
  );
}
