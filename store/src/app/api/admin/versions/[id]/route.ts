import { adminApi, HttpError } from "@/server/http";
import { db } from "@/server/db";
import { Version } from "@/server/models";
import { isId } from "@/server/table";

export const GET = adminApi<{ id: string }>(async (_request, _user, { id }) => {
  await db();
  const version = isId(id) ? await Version.findOne({ id }) : null;
  if (!version) throw new HttpError(404, "That version no longer exists.");
  return { data: version.data };
});
