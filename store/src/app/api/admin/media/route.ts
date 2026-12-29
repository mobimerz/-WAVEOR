import { adminApi, HttpError } from "@/server/http";
import { listMedia, saveUpload, usesBlob } from "@/server/media";

export const GET = adminApi(async () => listMedia());

export const POST = adminApi(async (request) => {
  if (usesBlob()) throw new HttpError(400, "Uploads go straight to cloud storage on this site.");
  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose a picture first.");
  return { url: await saveUpload(file) };
});
