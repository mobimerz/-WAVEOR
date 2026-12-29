export interface ShippingRate { name: string; countries: string[]; amount: number; freeOver: number | null }
export interface DiscountRule { code: string; type: "percent" | "fixed"; value: number; minSubtotal: number }

export function pickShipping(rates: ShippingRate[], country: string): ShippingRate | null {
  const c = country.toUpperCase();
  return rates.find((r) => r.countries.includes(c)) ?? rates.find((r) => r.countries.includes("*")) ?? null;
}

export function computeTotals(input: {
  subtotal: number; discount: DiscountRule | null; rate: ShippingRate | null; taxPercent: number;
}) {
  const { subtotal, discount, rate, taxPercent } = input;
  let off = 0;
  if (discount && subtotal >= discount.minSubtotal) {
    off = discount.type === "percent" ? Math.round((subtotal * discount.value) / 100) : discount.value;
    off = Math.min(off, subtotal);
  }
  const goods = subtotal - off;
  const shipping = !rate || subtotal === 0 ? 0 : rate.freeOver !== null && goods >= rate.freeOver ? 0 : rate.amount;
  const tax = Math.round((goods * taxPercent) / 100);
  return { discount: off, shipping, tax, total: goods + shipping + tax };
}
