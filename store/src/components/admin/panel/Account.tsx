"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { CardHead } from "./icons";

export function ChangePassword() {
  const [f, setF] = useState({ now: "", next: "", again: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const field = (key: keyof typeof f, label: string, complete: string) => (
    <label className="a-field"><span>{label}</span><input type="password" autoComplete={complete} required value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></label>
  );
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (f.next.length < 10) return setMessage({ text: "Use at least 10 characters.", bad: true });
    if (f.next !== f.again) return setMessage({ text: "The two new passwords are not the same.", bad: true });
    if (f.next === f.now) return setMessage({ text: "Choose a password you are not using now.", bad: true });
    setBusy(true); setMessage(null);
    const { error } = await authClient.changePassword({ currentPassword: f.now, newPassword: f.next, revokeOtherSessions: true }).catch(() => ({ error: { status: 0, message: "" } }));
    setBusy(false);
    if (error) return setMessage({ bad: true, text: error.status === 429 ? "Too many tries. Wait a minute and try again." : error.status === 400 ? "Your current password is not right." : "The password was not changed. Try again." });
    setF({ now: "", next: "", again: "" });
    setMessage({ text: "Password changed. Every other device has been signed out.", bad: false });
  }
  return (
    <form className="a-card" onSubmit={save}>
      <CardHead icon="lock" title="Change password" tone="rose" />
      {field("now", "Current password", "current-password")}
      {field("next", "New password", "new-password")}
      {field("again", "New password again", "new-password")}
      <p className="a-hint">At least 10 characters. A few unrelated words are strong and easy to remember.</p>
      <div className="a-row"><button className="a-btn primary" disabled={busy}>Change password</button></div>
      <p role="status" className={message?.bad ? "a-error" : "a-hint"}>{message?.text}</p>
    </form>
  );
}
