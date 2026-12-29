import { revalidatePath } from "next/cache";
import { adminApi, body } from "@/server/http";
import { deleteProduct, duplicateProduct, productInput, saveProduct } from "@/server/admin";

type P = { id: string };
const done = <T>(value: T) => { revalidatePath("/", "layout"); return value; };

export const PUT = adminApi<P>(async (request, _user, { id }) => done({ id: await saveProduct(await body(request, productInput), id) }));
/** Makes a draft copy. */
export const POST = adminApi<P>(async (_request, _user, { id }) => done({ id: await duplicateProduct(id) }));
export const DELETE = adminApi<P>(async (_request, _user, { id }) => done(await deleteProduct(id)));
