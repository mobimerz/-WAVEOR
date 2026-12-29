import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { currentUser, isStaff } from "@/server/auth";
import { db } from "@/server/db";
import { Media } from "@/server/models";

/** Direct browser uploads to Vercel Blob. Only signed-in staff get an upload permit. */
export async function POST(request: Request) {
  const payload = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body: payload,
      request,
      onBeforeGenerateToken: async () => {
        if (!isStaff(await currentUser())) throw new Error("Sign in to upload.");
        return { allowedContentTypes: ["image/jpeg", "image/png", "image/webp"], maximumSizeInBytes: 10 * 1024 * 1024, addRandomSuffix: true };
      },
      onUploadCompleted: async ({ blob }) => {
        await db();
        await Media.create({ url: blob.url, name: blob.pathname });
      },
    });
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Upload failed." }, { status: 400 });
  }
}
