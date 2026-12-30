import { z } from "zod";
import { adminApi, body } from "@/server/http";
import { db } from "@/server/db";
import { Version } from "@/server/models";
import { cleanSite } from "@/server/site-save";

export const GET = adminApi(async () => {
  await db();
  const list = await Version.findLight({}, { sort: [["createdAt", "DESC"]], limit: 60 });
  return list.map((v) => ({ id: v.id, label: v.label, by: v.by, at: v.createdAt }));
});

export const POST = adminApi(async (request, user) => {
  const b = await body(request, z.object({ label: z.string().trim().min(1).max(80), data: z.unknown() }));
  await db();
  await Version.create({ data: cleanSite(b.data), label: b.label, by: user.name });
});
