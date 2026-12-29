import { api, body, rateLimit } from "@/server/http";
import { currentUser } from "@/server/auth";
import { placeOrder } from "@/server/orders";
import { checkout } from "@/server/input";

export const POST = api(async (request) => {
  rateLimit(request, "checkout", 20);
  const input = await body(request, checkout);
  const user = await currentUser();
  const { order, start } = await placeOrder({ ...input, userId: user?.id ?? null });
  return { number: order.number, token: order.token, start };
});
