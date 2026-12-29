import { expect, test, type Page } from "@playwright/test";

async function sizeStock(page: Page) {
  const res = await page.request.post("/api/cart/quote", { data: { items: [{ productId: ids.id, sizeKey: "adults-M", qty: 1 }] } });
  return (await res.json()).lines[0].available as number;
}
const ids = { id: "" };

async function toPayment(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem("ow-intro", "1"));
  await page.goto("/product/craft-the-galaxies");
  await page.getByRole("button", { name: "Add to Cart" }).first().click();
  await expect(page.getByText("Choose a size first").first()).toBeVisible();
  await page.getByRole("button", { name: "Adults M", exact: true }).click();
  await page.getByRole("button", { name: "Add to Cart" }).first().click();
  await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible();
  ids.id = await page.evaluate(() => JSON.parse(localStorage.getItem("owaveor-cart")!).state.items[0].productId);
  await page.goto("/checkout");
  await page.getByLabel("Email", { exact: true }).fill("buyer@example.com");
  await page.getByLabel("Full name").fill("Test Buyer");
  await page.getByLabel("Country").selectOption("US");
  await page.getByLabel("Address", { exact: true }).fill("1 Test Street");
  await page.getByLabel("City").fill("Austin");
  await page.getByLabel("Phone").fill("5550001234");
}

test("a guest buys Craft the Galaxies, Adults M: order is paid and stock drops by one", async ({ page }) => {
  await toPayment(page);
  const before = await sizeStock(page);
  await page.getByRole("button", { name: /^Pay / }).click();
  await expect(page.getByRole("heading", { name: "Test Payment" })).toBeVisible();
  await page.getByRole("button", { name: "Pay successfully" }).click();
  await expect(page.getByTestId("status")).toHaveText("paid");
  expect(await sizeStock(page)).toBe(before - 1);
});

for (const [button, message] of [["Make the payment fail", "The payment did not go through"], ["Cancel payment", "Payment was cancelled"]] as const) {
  test(`${button.toLowerCase()}: cart is kept and stock is untouched`, async ({ page }) => {
    await toPayment(page);
    const before = await sizeStock(page);
    await page.getByRole("button", { name: /^Pay / }).click();
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByText(message).first()).toBeVisible();
    expect(await sizeStock(page)).toBe(before);
    const left = await page.evaluate(() => JSON.parse(localStorage.getItem("owaveor-cart")!).state.items.length);
    expect(left).toBe(1);
  });
}

test("prices sent by the browser are ignored, and unsigned webhooks are refused", async ({ page, request }) => {
  await toPayment(page);
  const res = await request.post("/api/cart/quote", { data: { items: [{ productId: ids.id, sizeKey: "adults-M", qty: 1, unitPrice: 1, price: 1 }] } });
  const q = await res.json();
  expect(q.lines[0].unitPrice).toBe(1000);
  for (const provider of ["test", "razorpay", "stripe"]) {
    const hook = await request.post(`/api/webhooks/${provider}`, { data: { eventId: "x", ref: "x", outcome: "paid" }, headers: { "x-test-signature": "bad", "x-razorpay-signature": "bad", "stripe-signature": "bad" } });
    expect(hook.status()).toBe(400);
  }
});
