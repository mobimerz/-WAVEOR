import { adminApi, HttpError } from "@/server/http";
import { customersCsv, reportCsv, subscribersCsv } from "@/server/admin";

/** Spreadsheets of customers, email sign-ups and sales. Personal details and money: owner only. */
export const GET = adminApi<{ kind: string }>(async (request, _user, { kind }) => {
  const q = new URL(request.url).searchParams;
  const make = { customers: customersCsv, subscribers: subscribersCsv, sales: () => reportCsv(q.get("from") ?? undefined, q.get("to") ?? undefined) }[kind];
  if (!make) throw new HttpError(404, "Not found.");
  return new Response(await make(), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}.csv"`, "Cache-Control": "no-store" },
  });
}, "owner");
