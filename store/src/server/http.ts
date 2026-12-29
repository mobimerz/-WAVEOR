import "server-only";
import { z, ZodError } from "zod";
import { currentUser, isStaff, type SessionUser } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const hits = new Map<string, { n: number; reset: number }>();
export function rateLimit(request: Request, name: string, max: number, windowMs = 60_000) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const key = `${name}:${ip}`;
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) hits.set(key, { n: 1, reset: now + windowMs });
  else if (++entry.n > max) throw new HttpError(429, "Too many tries. Wait a minute and try again.");
}

/** Blocks other websites from sending changes with a visitor's cookies. */
function sameOrigin(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) throw new HttpError(403, "This request came from another website.");
}

export async function body<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  return schema.parse(await request.json().catch(() => { throw new HttpError(400, "That did not arrive correctly. Try again."); }));
}

function fail(error: unknown) {
  if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join(".")] ??= issue.message;
    return Response.json({ error: "Check the highlighted fields.", fields }, { status: 422 });
  }
  console.error(error);
  return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
}

type Ctx<P> = { params: Promise<P> };

export function api<P = object>(fn: (request: Request, params: P) => Promise<unknown>) {
  return async (request: Request, ctx: Ctx<P>) => {
    try {
      sameOrigin(request);
      const out = await fn(request, await ctx.params);
      return out instanceof Response ? out : Response.json(out ?? { ok: true });
    } catch (error) {
      return fail(error);
    }
  };
}

/** Every admin route goes through this: the role is checked on the server each time. */
export function adminApi<P = object>(fn: (request: Request, user: SessionUser, params: P) => Promise<unknown>, role: "staff" | "owner" = "staff") {
  return api<P>(async (request, params) => {
    if (request.method !== "GET") rateLimit(request, "admin", 300);
    const user = await currentUser();
    if (!user) throw new HttpError(401, "Sign in to continue.");
    if (!isStaff(user) || (role === "owner" && user.role !== "owner")) throw new HttpError(403, "Your account cannot do this.");
    return fn(request, user, params);
  });
}
