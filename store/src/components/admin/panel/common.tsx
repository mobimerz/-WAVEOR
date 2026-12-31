"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, call } from "../editor/api";
import { SignOut } from "@/components/shop/Pieces";
import { Ico, type IconName } from "./icons";

const LINKS: [string, string, IconName][] = [["/admin", "Dashboard", "dashboard"], ["/admin/site", "Edit Site", "site"], ["/admin/products", "Products", "products"], ["/admin/inventory", "Inventory", "inventory"], ["/admin/orders", "Orders", "orders"], ["/admin/customers", "Customers", "customers"], ["/admin/discounts", "Discounts", "discounts"], ["/admin/reports", "Reports", "reports"], ["/admin/settings", "Settings", "settings"]];
const OWNER_ONLY = new Set(["/admin/discounts", "/admin/reports", "/admin/settings"]);

export function Nav({ email, role, waiting }: { email: string; role: string; waiting: number }) {
  const path = usePathname();
  return (
    <header className="a-nav">
      <Link href="/admin" className="a-brand"><img src="/seed/emblem.webp" alt="" /><span>ØWAVEOR<small>Store manager</small></span></Link>
      <nav aria-label="Admin">
        {LINKS.filter(([href]) => role === "owner" || !OWNER_ONLY.has(href)).map(([href, label, icon]) => (
          <Link key={href} href={href} aria-current={(href === "/admin" ? path === href : path.startsWith(href)) ? "page" : undefined}>
            <Ico name={icon} />{label}
            {href === "/admin/orders" && waiting > 0 && <b className="a-badge" aria-label={`${waiting} to handle`}>{waiting}</b>}
          </Link>
        ))}
      </nav>
      <div className="a-navfoot">
        <a className="a-store" href="/" target="_blank" rel="noopener"><Ico name="external" size={18} />View store</a>
        <Link className="a-me" href="/admin/account" aria-label="Your account and password"><i aria-hidden="true">{email[0]?.toUpperCase()}</i><span>{email}<small>{role === "owner" ? "Owner" : "Editor"} · Change password</small></span></Link>
        <SignOut to="/admin/sign-in" />
      </div>
    </header>
  );
}

/** Runs one change, shows what went wrong in plain words, and refreshes the page. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  async function run<T = { id?: string }>(url: string, method: string, data?: unknown, done = "Saved"): Promise<T | null> {
    setBusy(true); setMessage(""); setFailed(false);
    try {
      const out = await call<T>(url, method, data ?? {});
      setMessage(done);
      router.refresh();
      return out ?? ({} as T);
    } catch (error) {
      setFailed(true);
      const fields = error instanceof ApiError ? error.message : "You seem to be offline. Try again.";
      setMessage(fields);
      return null;
    } finally {
      setBusy(false);
    }
  }
  const note = <p role="status" className={failed ? "a-error" : "a-hint"}>{message}</p>;
  return { run, busy, note, router };
}

export const when = (iso: string) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
export function Day({ iso }: { iso: string }) {
  return <time dateTime={iso} suppressHydrationWarning>{when(iso)}</time>;
}
