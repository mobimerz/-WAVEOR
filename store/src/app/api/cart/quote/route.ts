import { z } from "zod";
import { api, body } from "@/server/http";
import { quote } from "@/server/quote";
import { items } from "@/server/input";

const schema = z.object({ items, code: z.string().max(30).default(""), country: z.string().max(2).default("") });
export const POST = api(async (request) => {
  const b = await body(request, schema);
  return quote(b.items, b.code, b.country);
});
