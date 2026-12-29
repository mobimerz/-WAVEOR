import { z } from "zod";
import { adminApi, body, HttpError } from "@/server/http";
import { getSite } from "@/server/catalog";
import { Site, Version } from "@/server/models";

export const POST = adminApi(async (request, user) => {
  const { revision } = await body(request, z.object({ revision: z.number().int() }));
  await getSite("draft");
  const draft = await Site.findOne({ key: "draft", revision }).lean();
  if (!draft) throw new HttpError(409, "The draft changed just now. Check it, then publish again.");
  await Site.updateOne({ key: "published" }, { $set: { data: draft.data, updatedBy: user.name }, $inc: { revision: 1 } });
  await Version.create({ data: draft.data, label: "Published", by: user.name });
});
