import { providers } from "@/server/payments";
import { applyPaymentEvent } from "@/server/orders";

export async function POST(request: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  if (!Object.hasOwn(providers, provider)) return new Response("Not found", { status: 404 });
  const raw = await request.text();
  const event = providers[provider as keyof typeof providers].webhook(raw, request.headers);
  if (!event) return new Response("Bad signature", { status: 400 });
  return Response.json(await applyPaymentEvent(event));
}
