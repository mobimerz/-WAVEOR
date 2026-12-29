import { z } from "zod";

export const items = z.array(z.object({ productId: z.string().max(40), sizeKey: z.string().max(20), qty: z.number().int().min(1).max(20) })).max(50);
const req = (label: string, max = 120) => z.string().trim().min(1, `Enter your ${label}.`).max(max);
export const checkout = z.object({
  items,
  code: z.string().max(30).default(""),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  name: req("full name"),
  address: z.object({
    line1: req("address"),
    line2: z.string().trim().max(120).default(""),
    city: req("city"),
    region: z.string().trim().max(80).default(""),
    postalCode: z.string().trim().max(20).default(""),
    country: z.string().regex(/^[A-Z]{2}$/, "Choose your country."),
    phone: z.string().trim().min(6, "Enter a phone number.").max(30),
  }),
});
