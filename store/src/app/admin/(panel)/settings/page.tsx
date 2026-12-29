import { MongoClient } from "mongodb";
import { env } from "@/lib/env";
import { fromMinor } from "@/lib/money";
import { requireOwner } from "@/server/auth";
import { storeSettings } from "@/server/catalog";
import { paymentStatus, recentEmails, SOCIALS } from "@/server/admin";
import { SettingsForm, Staff, type SettingsDraft } from "@/components/admin/panel/Settings";
import { Day } from "@/components/admin/panel/common";
import { CardHead, PageHead } from "@/components/admin/panel/icons";

export const metadata = { title: "Settings" };
const cache = globalThis as unknown as { _staffClient?: MongoClient };

export default async function Settings() {
  const me = await requireOwner();
  const [s, emails, people] = await Promise.all([
    storeSettings(), recentEmails(),
    (cache._staffClient ??= new MongoClient(env.mongoUri)).db().collection<{ email: string; role?: string }>("user").find({ role: { $in: ["owner", "editor"] } }).toArray(),
  ]);
  const pay = paymentStatus();
  const social = (s.social ?? {}) as Record<string, string>;
  return (
    <>
      <PageHead icon="settings" title="Settings" sub="Payments, shipping, tax and your team." />
      <section className="a-card">
        <CardHead icon="money" title="Payments" tone="green"><span className="a-tag" data-state={pay.live ? "delivered" : "attention"}>{pay.live ? "Live" : "Test mode"}</span></CardHead>
        <p>{pay.provider}, charging in {pay.currency}. {pay.connected ? "Connected." : "Not connected, so shoppers cannot pay."} {pay.connected && !pay.webhook ? "The payment confirmation secret is missing." : ""}</p>
        <p className="a-hint">{pay.live ? "Real money is being taken." : "No real money can be taken."} Payment keys are set on the server by whoever hosts the site, never here.</p>
      </section>
      <SettingsForm currency={pay.currency} start={{
        shippingRates: s.shippingRates.map((r) => ({ name: r.name ?? "", countries: [...r.countries], amount: fromMinor(r.amount ?? 0, pay.currency), freeOver: r.freeOver != null ? fromMinor(r.freeOver, pay.currency) : "" })),
        taxPercent: s.taxPercent, lowStock: s.lowStock, contactEmail: s.contactEmail ?? "", businessCountry: s.businessCountry ?? "",
        social: Object.fromEntries(SOCIALS.map((k) => [k, social[k] ?? ""])) as SettingsDraft["social"],
      }} />
      <Staff me={me.email} people={people.map((p) => ({ email: p.email, role: p.role! }))} />
      <section className="a-card a-scroll">
        <CardHead icon="mail" title="Emails" tone="blue" />
        <p className="a-hint">{pay.email ? "Emails are being sent." : "Email sending is not set up, so these were recorded but not delivered."}</p>
        {emails.length > 0 && (
          <table className="a-table">
            <thead><tr><th>To</th><th>Subject</th><th>Date</th><th>Delivered</th></tr></thead>
            <tbody>{emails.map((e, i) => <tr key={i}><td>{e.to}</td><td>{e.subject}</td><td><Day iso={e.at} /></td><td>{e.sent ? "Sent" : "Not sent"}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
