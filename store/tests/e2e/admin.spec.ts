import { expect, test, type Page } from "@playwright/test";
import { MongoClient } from "mongodb";
import { OWNER } from "./owner";

test.describe.configure({ mode: "serial" });

const BUYER = "admin-test-buyer@example.com";
const HELPER = { email: "admin-test-helper@example.com", password: "local-test-helper-1357", name: "Helper" };
const NAME = "Admin Trial Shirt";
const CODE = "TRIAL10";

let admin: Page;
let settingsBefore: Record<string, unknown>;
const errors: string[] = [];
const db = new MongoClient(process.env.MONGODB_URI || "mongodb://127.0.0.1:27027/owaveor");

const send = (page: Page, url: string, method: string, body?: unknown) =>
  page.evaluate(async ([url, method, body]) => (await fetch(url as string, { method: method as string, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })).status, [url, method, body] as const);

async function clean() {
  const d = db.db();
  await Promise.all([
    d.collection("products").deleteMany({ name: { $regex: `^${NAME}` } }),
    d.collection("orders").deleteMany({ email: BUYER }),
    d.collection("discounts").deleteMany({ code: CODE }),
  ]);
  const user = await d.collection("user").findOne({ email: HELPER.email });
  if (user) {
    await Promise.all([d.collection("account").deleteMany({ userId: user._id }), d.collection("session").deleteMany({ userId: user._id }), d.collection("user").deleteOne({ _id: user._id })]);
  }
}

test.beforeAll(async ({ browser }) => {
  await db.connect();
  await clean();
  settingsBefore = (await db.db().collection("storesettings").findOne({ key: "store" }))!;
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
  const { _id, ...rest } = settingsBefore as { _id: never };
  await db.db().collection("storesettings").replaceOne({ _id }, rest);
  await db.close();
  await admin.close();
});

test("visitors cannot open or call the management pages", async ({ browser, request }) => {
  const visitor = await browser.newPage();
  for (const path of ["/admin", "/admin/products", "/admin/orders", "/admin/customers", "/admin/discounts", "/admin/settings"]) {
    await visitor.goto(path);
    await expect(visitor, path).toHaveURL(/\/admin\/sign-in/);
  }
  await visitor.close();
  expect((await request.get("/api/admin/orders/export")).status()).toBe(401);
  expect((await request.post("/api/admin/discounts", { data: {} })).status()).toBe(401);
  expect((await request.put("/api/admin/settings", { data: {} })).status()).toBe(401);
});

test("the owner adds a product and a discount code", async () => {
  await admin.goto("/admin/products/new");
  await admin.getByRole("textbox", { name: "Name", exact: true }).fill(NAME);
  await admin.getByLabel(/^Price/).fill("20");
  await admin.locator("input[type=file]").setInputFiles("public/seed/owaveor-front.webp");
  await expect(admin.locator(".a-photos li")).toHaveCount(1);
  await admin.getByRole("button", { name: "Adults M", exact: true }).click();
  await admin.getByLabel("Stock for Adults M").fill("5");
  await admin.getByRole("button", { name: "Publish" }).click();
  await admin.waitForURL(/\/admin\/products\/[a-f0-9]{24}$/);
  await expect(admin.getByRole("heading", { name: NAME })).toBeVisible();

  await admin.goto("/admin/discounts");
  await admin.getByLabel("Code").fill(CODE);
  await admin.getByLabel("Percent", { exact: true }).fill("10");
  await admin.getByRole("button", { name: "Create code" }).click();
  await expect(admin.getByRole("cell", { name: CODE })).toBeVisible();
});

test("a guest buys it with the code", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("ow-intro", "1"));
  await page.goto("/product/admin-trial-shirt");
  await page.getByRole("button", { name: "Adults M", exact: true }).click();
  await page.getByRole("button", { name: "Add to Cart" }).first().click();
  await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible();
  const productId = await page.evaluate(() => JSON.parse(localStorage.getItem("owaveor-cart")!).state.items[0].productId);
  const res = await page.request.post("/api/checkout", { data: {
    items: [{ productId, sizeKey: "adults-M", qty: 2 }], code: CODE, email: BUYER, name: "Trial Buyer",
    address: { line1: "1 Test Street", city: "Austin", country: "US", phone: "5550001234" },
  } });
  const order = await res.json();
  await page.goto(order.start.url);
  await page.getByRole("button", { name: "Pay successfully" }).click();
  await expect(page.getByTestId("status")).toHaveText("paid");
  const saved = await db.db().collection("orders").findOne({ email: BUYER });
  expect(saved!.total).toBe(3600);
});

test("the owner ships the order, then refunds it and stock returns", async () => {
  const stock = async () => (await db.db().collection("products").findOne({ name: NAME }))!.sizes[0].stock;
  expect(await stock()).toBe(3);
  await admin.goto(`/admin/orders?q=${encodeURIComponent(BUYER)}`);
  await admin.locator(".a-table tbody a").first().click();
  await admin.getByLabel("Tracking number").fill("TRACK-123");
  await admin.getByRole("button", { name: "Shipped", exact: true }).click();
  await expect(admin.locator("h1 .a-tag")).toHaveText("Shipped");
  const csv = await admin.request.get("/api/admin/orders/export");
  expect(await csv.text()).toContain("TRACK-123");
  await admin.getByRole("button", { name: /^Refund / }).click();
  await expect(admin.locator("h1 .a-tag")).toHaveText("Refunded");
  expect(await stock()).toBe(5);
  await admin.getByRole("link", { name: "Packing slip" }).click();
  await expect(admin.getByText("Trial Buyer")).toBeVisible();
  await admin.goto("/admin/customers");
  await expect(admin.getByRole("heading", { name: "Customers" })).toBeVisible();
});

test("the owner saves settings, and every page opens on a phone without sideways scrolling", async () => {
  await admin.goto("/admin/settings");
  await admin.getByLabel("Contact email").fill("hello@example.com");
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText("Saved", { exact: true })).toBeVisible();
  for (const [name, path] of [["dashboard", "/admin"], ["products", "/admin/products"], ["product-new", "/admin/products/new"], ["orders", "/admin/orders?view=all"], ["customers", "/admin/customers"], ["discounts", "/admin/discounts"], ["settings", "/admin/settings"]]) {
    for (const [size, width] of [["desk", 1440], ["phone", 390]] as const) {
      await admin.setViewportSize({ width, height: 900 });
      await admin.goto(path);
      await admin.locator("h1").waitFor();
      expect(await admin.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} ${size}`).toBeLessThanOrEqual(0);
      await admin.screenshot({ path: `../screenshots/admin-${name}-${size}.png`, fullPage: true });
    }
  }
});

test("an editor can manage products but not money or settings", async ({ browser }) => {
  const page = await browser.newPage();
  await page.goto("/");
  expect(await send(page, "/api/auth/sign-up/email", "POST", HELPER)).toBe(200);
  expect(await send(admin, "/api/admin/share", "POST", { email: HELPER.email, role: "editor" })).toBe(200);
  await page.goto("/admin/products");
  await expect(page.getByRole("heading", { name: "Products" })).toBeVisible();
  await page.goto("/admin/settings");
  await expect(page.getByText("Only the owner can open that page.")).toBeVisible();
  expect(await send(page, "/api/admin/discounts", "POST", {})).toBe(403);
  expect(await send(page, "/api/admin/settings", "PUT", {})).toBe(403);
  expect(await send(page, `/api/admin/orders/${"a".repeat(24)}`, "POST", { restock: true })).toBe(403);
  await page.close();
  expect(errors).toEqual([]);
});
