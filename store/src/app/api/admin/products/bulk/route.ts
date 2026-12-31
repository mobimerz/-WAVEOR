import { revalidatePath } from "next/cache";
import { adminApi, body } from "@/server/http";
import { bulkInput, bulkProducts } from "@/server/admin";

export const POST = adminApi(async (request) => {
  const out = await bulkProducts(await body(request, bulkInput));
  revalidatePath("/", "layout");
  return out;
});
