const CODES = "AE AR AT AU BD BE BG BH BR CA CH CL CN CO CY CZ DE DK EE EG ES FI FR GB GH GR HK HR HU ID IE IL IN IS IT JM JO JP KE KR KW LB LK LT LU LV MA MT MU MX MY NG NL NO NP NZ OM PE PH PK PL PT QA RO RS SA SE SG SI SK TH TR TT TW UA US VN ZA".split(" ");
const names = new Intl.DisplayNames(["en"], { type: "region" });
export const COUNTRIES = CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name));
export const countryName = (code: string) => (code === "*" ? "Everywhere else" : names.of(code) ?? code);
