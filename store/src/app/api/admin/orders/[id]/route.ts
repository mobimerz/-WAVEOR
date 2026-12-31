import { adminApi, body } from "@/server/http";
import { orderInput, refundInput, refundOrder, updateOrder } from "@/server/admin";

type P = { id: string };
export const PATCH = adminApi<P>(async (request, user, { id }) => updateOrder(id, await body(request, orderInput), user.name));
/** Refunds move money, so only the owner may do them. */
export const POST = adminApi<P>(async (request, user, { id }) => refundOrder(id, await body(request, refundInput), user.name), "owner");
