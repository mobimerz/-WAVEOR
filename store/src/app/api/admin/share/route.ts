import { z } from "zod";
import { adminApi, body, HttpError } from "@/server/http";
import { accounts } from "@/server/db";

export const GET = adminApi(async () => {
  const list = await accounts.list("staff");
  return list.map((u) => ({ email: u.email, name: u.name, role: u.role }));
});

export const POST = adminApi(async (request, me) => {
  const b = await body(request, z.object({ email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")), role: z.enum(["editor", "none"]) }));
  if (b.email === me.email) throw new HttpError(400, "You cannot change your own access.");
  const person = await accounts.byEmail(b.email);
  if (!person) throw new HttpError(404, "No account uses that email yet. Ask them to create one on the store’s Account page, then add them here.");
  if (person.role === "owner") throw new HttpError(400, "That person is an owner.");
  await accounts.setRole(b.email, b.role === "editor" ? "editor" : "customer");
}, "owner");
