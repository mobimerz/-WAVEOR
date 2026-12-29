import { z } from "zod";
import { MongoClient } from "mongodb";
import { adminApi, body, HttpError } from "@/server/http";
import { env } from "@/lib/env";

const cache = globalThis as unknown as { _shareClient?: MongoClient };
const users = () => (cache._shareClient ??= new MongoClient(env.mongoUri)).db().collection<{ email: string; name: string; role?: string }>("user");

export const GET = adminApi(async () => {
  const list = await users().find({ role: { $in: ["owner", "editor"] } }).toArray();
  return list.map((u) => ({ email: u.email, name: u.name, role: u.role }));
});

export const POST = adminApi(async (request, me) => {
  const b = await body(request, z.object({ email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")), role: z.enum(["editor", "none"]) }));
  if (b.email === me.email) throw new HttpError(400, "You cannot change your own access.");
  const person = await users().findOne({ email: b.email });
  if (!person) throw new HttpError(404, "No account uses that email yet. Ask them to create one on the store’s Account page, then add them here.");
  if (person.role === "owner") throw new HttpError(400, "That person is an owner.");
  await users().updateOne({ email: b.email }, { $set: { role: b.role === "editor" ? "editor" : "customer" } });
}, "owner");
