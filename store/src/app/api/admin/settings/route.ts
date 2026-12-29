import { revalidatePath } from "next/cache";
import { adminApi, body } from "@/server/http";
import { saveSettings, settingsInput } from "@/server/admin";

export const PUT = adminApi(async (request) => {
  await saveSettings(await body(request, settingsInput));
  revalidatePath("/", "layout");
}, "owner");
