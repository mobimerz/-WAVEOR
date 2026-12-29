import { getProducts, getSite } from "@/server/catalog";
import { currency } from "@/server/site";
import { PageView } from "../PageView";

/** Anything the owner added to the Cart or Account page in the editor shows under the built-in part. */
export async function SystemExtras({ slug }: { slug: string }) {
  const [{ data }, catalog] = await Promise.all([getSite(), getProducts()]);
  const sections = data.pages.find((p) => p.slug === slug)?.sections ?? [];
  return sections.length ? <PageView sections={sections} ctx={{ catalog, currency: currency(), social: {} }} /> : null;
}
