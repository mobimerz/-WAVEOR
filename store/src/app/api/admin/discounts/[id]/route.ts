import { z } from "zod";
import { adminApi, body } from "@/server/http";
import { deleteDiscount, setDiscount } from "@/server/admin";

type P = { id: string };
export const PATCH = adminApi<P>(async (request, _user, { id }) => setDiscount(id, (await body(request, z.object({ active: z.boolean() }))).active), "owner");
export const DELETE = adminApi<P>(async (_request, _user, { id }) => deleteDiscount(id), "owner");
