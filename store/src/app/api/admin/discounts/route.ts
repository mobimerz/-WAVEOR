import { adminApi, body } from "@/server/http";
import { createDiscount, discountInput } from "@/server/admin";

export const POST = adminApi(async (request) => createDiscount(await body(request, discountInput)), "owner");
