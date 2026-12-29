import { z } from "zod";
import { adminApi, body, HttpError } from "@/server/http";
import { getSite } from "@/server/catalog";
import { Site } from "@/server/models";
import { cleanSite } from "@/server/site-save";

export const GET = adminApi(async () => {
  const [draft, published] = await Promise.all([getSite("draft"), getSite("published")]);
  return { ...draft, published: published.data };
});

/** Saves the draft. A save based on an old copy is refused, so nobody silently overwrites another editor. */
export const PUT = adminApi(async (request, user) => {
  const b = await body(request, z.object({ data: z.unknown(), revision: z.number().int(), force: z.boolean().default(false) }));
  const data = cleanSite(b.data);
  await getSite("draft");
  const saved = await Site.findOneAndUpdate(
    { key: "draft", ...(b.force ? {} : { revision: b.revision }) },
    { $set: { data, updatedBy: user.name }, $inc: { revision: 1 } },
    { returnDocument: "after" },
  ).lean();
  if (!saved) {
    const current = await Site.findOne({ key: "draft" }).lean();
    throw new HttpError(409, `${current?.updatedBy ?? "Someone"} changed the site while you were editing.`);
  }
  return { revision: saved.revision };
});
