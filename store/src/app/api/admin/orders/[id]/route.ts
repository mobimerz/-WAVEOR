import { z } from "zod";
import { adminApi, body } from "@/server/http";
import { orderInput, refundOrder, updateOrder } from "@/server/admin";

type P = { id: string };
export const PATCH = adminApi<P>(async (request, _user, { id }) => updateOrder(id, await body(request, orderInput)));
/** Refunds move money, so only the owner may do them. */
export const POST = adminApi<P>(async (request, _user, { id }) => {
  const { restock } = await body(request, z.object({ restock: z.boolean() }));
  await refundOrder(id, restock);
}, "owner");
