import { adminApi, HttpError } from "@/server/http";
import { db } from "@/server/db";
import { Version } from "@/server/models";

export const GET = adminApi<{ id: string }>(async (_request, _user, { id }) => {
  await db();
  const version = /^[a-f0-9]{24}$/.test(id) ? await Version.findById(id).lean() : null;
  if (!version) throw new HttpError(404, "That version no longer exists.");
  return { data: version.data };
});
