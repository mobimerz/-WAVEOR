/** Money is always an integer in the smallest unit of the currency. */
const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "CLP"]);
export const decimals = (currency: string) => (ZERO_DECIMAL.has(currency) ? 0 : 2);
export const formatMoney = (minor: number, currency = "USD") =>
  new Intl.NumberFormat("en", { style: "currency", currency }).format(minor / 10 ** decimals(currency));
export const toMinor = (input: string | number, currency = "USD"): number | null => {
  const n = typeof input === "number" ? input : Number(String(input).replace(/[,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10 ** decimals(currency)) : null;
};
export const fromMinor = (minor: number, currency = "USD") => (minor / 10 ** decimals(currency)).toFixed(decimals(currency));
