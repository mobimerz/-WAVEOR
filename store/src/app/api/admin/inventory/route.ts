import { revalidatePath } from "next/cache";
import { adminApi, body } from "@/server/http";
import { inventoryInput, saveInventory } from "@/server/admin";

export const PUT = adminApi(async (request) => {
  const out = await saveInventory(await body(request, inventoryInput));
  revalidatePath("/", "layout");
  return out;
});
