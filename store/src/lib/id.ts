export const uid = () => Math.random().toString(36).slice(2, 10);
export const slugify = (s: string) =>
  s.toLowerCase().replace(/ø/g, "o").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "page";
export function uniqueSlug(base: string, taken: Set<string>) {
  let slug = slugify(base);
  for (let i = 2; taken.has(slug); i++) slug = `${slugify(base)}-${i}`;
  return slug;
}
