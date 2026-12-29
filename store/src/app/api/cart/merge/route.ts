import { z } from "zod";
import { api, body, HttpError } from "@/server/http";
import { currentUser } from "@/server/auth";
import { db } from "@/server/db";
import { Cart } from "@/server/models";
import { items } from "@/server/input";

/** merge: combine this device's cart with the saved one (at sign-in). save: keep the saved one up to date. */
export const POST = api(async (request) => {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Sign in to continue.");
  const b = await body(request, z.object({ items, mode: z.enum(["merge", "save"]) }));
  await db();
  let next = b.items;
  if (b.mode === "merge") {
    const saved = (await Cart.findOne({ userId: user.id }).lean())?.items ?? [];
    const out = new Map(b.items.map((i) => [`${i.productId}:${i.sizeKey}`, i]));
    for (const s of saved) {
      const key = `${s.productId}:${s.sizeKey}`;
      if (!out.has(key)) out.set(key, { productId: s.productId!, sizeKey: s.sizeKey!, qty: s.qty! });
    }
    next = [...out.values()];
  }
  await Cart.updateOne({ userId: user.id }, { $set: { items: next } }, { upsert: true });
  return { items: next };
});
