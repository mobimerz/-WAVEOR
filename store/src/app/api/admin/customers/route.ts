import { adminApi, body } from "@/server/http";
import { customerInput, saveCustomer } from "@/server/admin";

export const PUT = adminApi(async (request) => saveCustomer(await body(request, customerInput)));
