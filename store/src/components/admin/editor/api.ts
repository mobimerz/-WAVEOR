"use client";
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function call<T = unknown>(url: string, method = "GET", data?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: data ? { "Content-Type": "application/json" } : undefined, body: data ? JSON.stringify(data) : undefined });
  const out = await res.json().catch(() => ({}));
  if (res.status === 401) location.assign("/admin/sign-in");
  if (!res.ok) throw new ApiError(res.status, (out.fields && Object.values(out.fields)[0] as string) || out.error || "Something went wrong. Try again.");
  return out as T;
}

export async function uploadImage(file: File, blob: boolean): Promise<string> {
  if (blob) {
    const { upload } = await import("@vercel/blob/client");
    return (await upload(file.name, file, { access: "public", handleUploadUrl: "/api/admin/media/blob" })).url;
  }
  const form = new FormData();
  form.set("file", file);
  const res = await fetch("/api/admin/media", { method: "POST", body: form });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, out.error ?? "The upload did not finish.");
  return out.url;
}
