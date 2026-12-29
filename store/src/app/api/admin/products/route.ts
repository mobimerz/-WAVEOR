import { revalidatePath } from "next/cache";
import { adminApi, body } from "@/server/http";
import { productInput, saveProduct } from "@/server/admin";

export const POST = adminApi(async (request) => {
  const id = await saveProduct(await body(request, productInput));
  revalidatePath("/", "layout");
  return { id };
});
