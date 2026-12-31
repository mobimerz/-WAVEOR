import { expect, test, type Page } from "@playwright/test";
import { createPool, type RowDataPacket } from "mysql2/promise";
import { OWNER } from "./owner";

test.describe.configure({ mode: "serial" });

const BUYER = "panel-test-buyer@example.com";
const HELPER = { email: "panel-test-helper@example.com", password: "local-test-helper-2468", name: "Panel Helper" };
const NAME = "Panel Trial Cap";
const db = createPool(process.env.DATABASE_URL || "mysql://root@127.0.0.1:33077/owaveor");
let admin: Page, settingsBefore: string, orderUrl = "";
const errors: string[] = [];

const rows = async (sql: string, args: unknown[] = []) => (await db.query<RowDataPacket[]>(sql, args))[0];
const product = async () => {
  const [r] = await rows("SELECT id, category, data FROM store_products WHERE name = ?", [NAME]);
  const data = JSON.parse(r.data) as { images: { url: string }[]; sizes: { key: string; color?: string; sku?: string; stock: number }[] };
  return { ...data, id: r.id as string, category: r.category as string };
};
const stock = async (key: string) => (await product()).sizes.find((s) => s.key === key)!.stock;
const send = (page: Page, url: string, method: string, body?: unknown) =>
  page.evaluate(async ([url, method, body]) => { const r = await fetch(url as string, { method: method as string, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; }, [url, method, body] as const);

async function clean() {
  await db.query("DELETE FROM store_products WHERE name LIKE ?", [`${NAME}%`]);
  await db.query("DELETE FROM store_orders WHERE email = ?", [BUYER]);
  await db.query("DELETE FROM store_customers WHERE email = ?", [BUYER]);
  await db.query("DELETE FROM account WHERE userId IN (SELECT id FROM `user` WHERE email = ?)", [HELPER.email]);
  await db.query("DELETE FROM `user` WHERE email = ?", [HELPER.email]);
}

test.beforeAll(async ({ browser }) => {
  await clean();
  settingsBefore = (await rows("SELECT data FROM store_settings WHERE `key` = 'store'"))[0].data;
  admin = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  admin.on("pageerror", (e) => errors.push(e.message));
  admin.on("dialog", (d) => void d.accept());
  await admin.goto("/admin/sign-in");
  await admin.getByLabel("Email address").fill(OWNER.email);
  await admin.getByLabel("Password").fill(OWNER.password);
  await admin.getByRole("button", { name: /sign in/i }).click();
  await admin.waitForURL(/\/admin$/);
});
test.afterAll(async () => {
  await clean();
  await db.query("UPDATE store_settings SET data = ? WHERE `key` = 'store'", [settingsBefore]);
  await db.end();
  await admin.close();
});

test("a new category and a product in two colours", async () => {
  await admin.goto("/admin/settings");
  await admin.getByLabel("New category").fill("Caps");
  await admin.getByRole("button", { name: "Add category" }).click();
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText("Saved", { exact: true })).toBeVisible();

  await admin.goto("/admin/products/new");
  await admin.getByRole("textbox", { name: "Name", exact: true }).fill(NAME);
  await admin.getByLabel("Category").selectOption("caps");
  await admin.getByLabel(/^Price/).fill("30");
  await admin.locator("input[type=file]").setInputFiles("public/seed/owaveor-front.webp");
  await expect(admin.locator(".a-photos li")).toHaveCount(1);
  await admin.getByRole("button", { name: "Adults M", exact: true }).click();
  await admin.getByLabel("Stock for Adults M").fill("4");
  await admin.getByLabel("New colour").fill("Black");
  await admin.getByRole("button", { name: "Add colour" }).click();
  await admin.getByLabel("New colour").fill("Space Grey");
  await admin.getByRole("button", { name: "Add colour" }).click();
  await admin.getByLabel("Stock for Space Grey Adults M").fill("6");
  await admin.getByText("How it looks on Google").click();
  await admin.getByLabel("Title").fill("Best space cap");
  await admin.getByRole("button", { name: "Publish" }).click();
  await admin.waitForURL(/\/admin\/products\/[a-f0-9]{24}$/);
  const p = await product();
  expect(p.category).toBe("caps");
  expect(p.sizes.map((s) => [s.key, s.stock])).toEqual([["adults-M~black", 4], ["adults-M~space-grey", 6]]);

  // The picture is in the database, not in a folder that a new release could empty.
  const name = p.images[0].url.replace("/media/", "");
  expect((await rows("SELECT LENGTH(bytes) AS n FROM store_files WHERE name = ?", [name]))[0].n).toBeGreaterThan(1000);
  const picture = await admin.request.get(p.images[0].url);
  expect(picture.headers()["content-type"]).toBe("image/webp");

  // A category in use cannot disappear.
  await admin.goto("/admin/settings");
  await admin.getByRole("button", { name: "Remove category caps" }).click();
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText(/still used by/)).toBeVisible();
});

test("inventory: SKU and stock are saved together, and a sale made meanwhile still counts", async () => {
  await admin.goto("/admin/inventory");
  await admin.getByLabel("Search inventory").fill(NAME);
  await admin.getByLabel(`SKU for ${NAME}, Black, Adults M`).fill("CAP-BLK-M");
  await admin.getByLabel(`Stock for ${NAME}, Black, Adults M`).fill("10");
  const p = await product();
  await db.query("UPDATE store_products SET data = REPLACE(data, '\"stock\":4', '\"stock\":3') WHERE id = ?", [p.id]);
  await admin.getByRole("button", { name: "Save 1 change" }).click();
  await expect(admin.getByText("Stock saved")).toBeVisible();
  expect(await stock("adults-M~black")).toBe(9);
  expect((await product()).sizes[0].sku).toBe("CAP-BLK-M");
});

test("product filters and bulk changes", async () => {
  await admin.goto("/admin/products");
  await admin.getByLabel("Search products").fill("cap-blk");
  await expect(admin.locator(".a-table tbody tr")).toHaveCount(1);
  await admin.getByLabel(`Select ${NAME}`).check();
  await admin.getByLabel("What to do").selectOption("percent");
  await admin.getByLabel("Percent").fill("-50");
  await admin.getByRole("button", { name: "Apply" }).click();
  await expect(admin.getByText("$15.00")).toBeVisible();
  await admin.getByLabel(`Select ${NAME}`).check();
  await admin.getByLabel("What to do").selectOption("price");
  await admin.getByLabel(/^New price/).fill("20");
  await admin.getByRole("button", { name: "Apply" }).click();
  await expect(admin.getByText("$20.00")).toBeVisible();
  expect((await send(admin, "/api/admin/products/bulk", "POST", { ids: [(await product()).id], action: "percent", value: "-100" })).status).toBe(422);
});

test("a shopper picks a colour and pays", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("ow-intro", "1"));
  await page.goto("/product/panel-trial-cap");
  await expect(page).toHaveTitle(/Best space cap/);
  expect(await page.content()).not.toContain("CAP-BLK-M");
  await page.getByRole("button", { name: "Space Grey" }).click();
  await page.getByRole("button", { name: "Adults M", exact: true }).click();
  await page.getByRole("button", { name: "Black", exact: true }).click();
  await expect(page.getByText("Black, Adults M selected")).toBeVisible();
  await page.getByRole("button", { name: "Add to Cart" }).first().click();
  await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible();
  const item = await page.evaluate(() => JSON.parse(localStorage.getItem("owaveor-cart")!).state.items[0]);
  expect(item.sizeKey).toBe("adults-M~black");
  const res = await page.request.post("/api/checkout", { data: {
    items: [{ ...item, qty: 3 }], email: BUYER, name: "Panel Buyer", address: { line1: "1 Test Street", city: "Austin", country: "US", phone: "5550001234" },
  } });
  await page.goto((await res.json()).start.url);
  await page.getByRole("button", { name: "Pay successfully" }).click();
  await expect(page.getByTestId("status")).toHaveText("paid");
  expect(await stock("adults-M~black")).toBe(6);
});

test("partial refunds, the timeline and stock", async () => {
  await admin.goto(`/admin/orders?q=${encodeURIComponent(BUYER)}`);
  await admin.locator(".a-table tbody a").first().click();
  await admin.waitForURL(/orders\/[a-f0-9]{24}$/);
  orderUrl = admin.url();
  const api = `/api/admin/orders/${orderUrl.split("/").pop()}`;
  await expect(admin.getByText("CAP-BLK-M")).toBeVisible();
  await admin.getByLabel("Comment for staff").fill("Customer called about size");
  await admin.getByRole("button", { name: "Add", exact: true }).click();
  await expect(admin.locator(".a-timeline")).toContainText("Customer called about size");
  await admin.getByLabel(/^Amount/).fill("20");
  await admin.getByLabel(/to put back$/).fill("1");
  await admin.getByRole("button", { name: "Refund $20.00" }).click();
  await expect(admin.locator("h1").getByText("Partly refunded")).toBeVisible();
  await expect(admin.locator(".a-timeline")).toContainText("Refunded $20.00");
  expect(await stock("adults-M~black")).toBe(7);
  // Never more than was paid, or more stock than was sold, even when asked directly.
  expect((await send(admin, api, "POST", { amount: "40.01" })).status).toBe(409);
  expect((await send(admin, api, "POST", { amount: "0" })).status).toBe(409);
  expect((await send(admin, api, "POST", { amount: "5", restock: [{ index: 0, qty: 3 }] })).status).toBe(409);
  // Two refunds at once: only one may go through.
  const both = await Promise.all([send(admin, api, "POST", { amount: "30" }), send(admin, api, "POST", { amount: "30" })]);
  expect(both.filter((r) => r.status === 200)).toHaveLength(1);
  await admin.reload();
  await admin.getByRole("button", { name: "Refund $10.00" }).click();
  await expect(admin.locator("h1").getByText("Refunded", { exact: true })).toBeVisible();
  expect(await stock("adults-M~black")).toBe(9);
  expect((await rows("SELECT refunded, total FROM store_orders WHERE email = ?", [BUYER]))[0]).toEqual({ refunded: 6000, total: 6000 });
});

test("customer page, reports and downloads", async () => {
  await admin.goto(`/admin/customers`);
  await admin.getByLabel("Search customers").fill(BUYER);
  await admin.getByRole("link", { name: "Panel Buyer" }).click();
  await expect(admin.getByRole("heading", { name: "Panel Buyer" })).toBeVisible();
  await admin.getByLabel("Private notes").fill("Likes caps");
  await admin.getByLabel("Tags").fill("vip, vip, caps");
  await admin.getByRole("button", { name: "Save notes" }).click();
  await expect(admin.getByText("Saved", { exact: true })).toBeVisible();
  await admin.reload();
  await expect(admin.getByLabel("Tags")).toHaveValue("vip, caps");

  // An order kept in full, so the report has something to show. It has no "refunded" value, like orders made before refunds were counted.
  await db.query("UPDATE store_orders SET status = 'paid', refunded = NULL WHERE email = ?", [BUYER]);
  await admin.goto("/admin/reports");
  await expect(admin.getByRole("cell", { name: NAME })).toBeVisible();
  await expect(admin.locator(".a-plot button")).toHaveCount(30);
  await admin.locator(".a-plot button").last().hover();
  await expect(admin.locator(".a-tip")).toContainText("order");
  await admin.getByRole("link", { name: "12 months" }).click();
  await expect(admin.getByText("Net sales by month")).toBeVisible();
  await admin.goto("/admin/reports?from=2026-13-45&to=nonsense");
  await expect(admin.getByRole("heading", { name: "Reports" })).toBeVisible();
  for (const kind of ["customers", "subscribers", "sales"]) expect((await admin.request.get(`/api/admin/export/${kind}`)).status()).toBe(200);
  expect((await admin.request.get("/api/admin/export/nothing")).status()).toBe(404);
});

test("an editor changes their own password, and cannot reach money pages", async ({ browser }) => {
  const page = await browser.newPage();
  await page.goto("/");
  expect((await send(page, "/api/auth/sign-up/email", "POST", HELPER)).status).toBe(200);
  expect((await send(admin, "/api/admin/share", "POST", { email: HELPER.email, role: "editor" })).status).toBe(200);
  await page.goto("/admin/account");
  await expect(page.getByRole("link", { name: "Reports" })).toHaveCount(0);
  const fill = async (now: string, next: string) => {
    await page.getByLabel("Current password").fill(now);
    await page.getByLabel("New password", { exact: true }).fill(next);
    await page.getByLabel("New password again").fill(next);
    await page.getByRole("button", { name: "Change password" }).click();
  };
  await fill("wrong-password-1", "a-much-better-one-9");
  await expect(page.getByText("Your current password is not right.")).toBeVisible();
  await fill(HELPER.password, "a-much-better-one-9");
  await expect(page.getByText(/Password changed/)).toBeVisible();
  expect((await send(page, "/api/auth/sign-in/email", "POST", { email: HELPER.email, password: HELPER.password })).status).toBe(401);
  expect((await send(page, "/api/auth/sign-in/email", "POST", { email: HELPER.email, password: "a-much-better-one-9" })).status).toBe(200);
  for (const kind of ["customers", "subscribers", "sales"]) expect((await page.request.get(`/api/admin/export/${kind}`)).status()).toBe(403);
  await page.goto("/admin/reports");
  await expect(page.getByText("Only the owner can open that page.")).toBeVisible();
  await page.context().clearCookies();
  for (const [url, method] of [["/api/admin/inventory", "PUT"], ["/api/admin/products/bulk", "POST"], ["/api/admin/customers", "PUT"]]) expect((await send(page, url, method, {})).status).toBe(401);
  await page.close();
});

test("the new pages fit a phone", async () => {
  for (const [name, path] of [["inventory", "/admin/inventory"], ["reports", "/admin/reports"], ["account", "/admin/account"], ["products", "/admin/products"], ["order", orderUrl], ["customer", `/admin/customers/view?email=${encodeURIComponent(BUYER)}`]]) {
    for (const [size, width] of [["desk", 1440], ["phone", 390]] as const) {
      await admin.setViewportSize({ width, height: 900 });
      await admin.goto(path);
      await admin.locator("h1").waitFor();
      expect(await admin.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} ${size}`).toBeLessThanOrEqual(0);
      await admin.screenshot({ path: `../screenshots/panel-${name}-${size}.png`, fullPage: true });
    }
  }
  expect(errors).toEqual([]);
});
