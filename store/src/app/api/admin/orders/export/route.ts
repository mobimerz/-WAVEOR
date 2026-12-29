import { adminApi } from "@/server/http";
import { ordersCsv } from "@/server/admin";

export const GET = adminApi(async () => new Response(await ordersCsv(), {
  headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="orders.csv"', "Cache-Control": "no-store" },
}), "owner");
