import { expect, test, type Page } from "@playwright/test";
import { OWNER } from "./owner";

test.describe.configure({ mode: "serial" });

let page: Page;
let original: unknown;
const errors: string[] = [];

const api = (url: string, method = "GET", body?: unknown) =>
  page.evaluate(async ([url, method, body]) => {
    const res = await fetch(url as string, { method: method as string, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json().catch(() => null) };
  }, [url, method, body] as const);
const draft = async () => (await api("/api/admin/site")).body;
const saved = () => expect(page.locator(".a-status")).toHaveText("All changes saved");
const publish = async () => {
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("button", { name: "Published" })).toBeVisible();
};
const tab = (name: string) => page.getByRole("tab", { name }).click();
const pageRow = (name: string) => page.locator(".a-page").filter({ has: page.locator(".a-pagename", { hasText: name }) });
const pageMenu = async (name: string, item: string) => {
  await page.getByRole("button", { name: `Options for ${name}`, exact: true }).click();
  await page.getByRole("menuitem", { name: item }).click();
};

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/admin/sign-in");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/admin(\/site)?$/);
  await page.goto("/admin/site");
  await page.locator(".a-canvas").waitFor();
  original = (await draft()).published;
});

test.afterAll(async () => {
  // Put the site back the way it was.
  await page.goto("/admin/site");
  await page.locator(".a-canvas").waitFor();
  const current = await draft();
  const put = await api("/api/admin/site", "PUT", { data: original, revision: current.revision, force: true });
  await api("/api/admin/publish", "POST", { revision: put.body.revision });
  await page.close();
});

test("visitors cannot reach the admin", async ({ browser, request }) => {
  const visitor = await browser.newPage();
  await visitor.goto("/admin/site");
  await expect(visitor).toHaveURL(/\/admin\/sign-in/);
  await visitor.close();
  for (const url of ["/api/admin/site", "/api/admin/media", "/api/admin/versions", "/api/admin/share"]) {
    expect((await request.get(url)).status(), url).toBeGreaterThanOrEqual(401);
  }
});

test("a new page stays private until Publish", async ({ browser }) => {
  await tab("Pages");
  await page.getByRole("button", { name: "Add a page" }).click();
  await page.getByRole("menuitem", { name: "New page" }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Editor Trial");
  await page.getByRole("button", { name: "Create" }).click();
  await tab("Insert");
  await page.getByRole("button", { name: "Text box" }).click();
  const box = page.locator(".a-canvas > .a-section .ProseMirror").last();
  await box.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Hello from the editor");
  await saved();

  const visitor = await browser.newPage();
  expect((await visitor.goto("/editor-trial"))!.status()).toBe(404);
  await publish();
  await visitor.goto("/editor-trial");
  await expect(visitor.getByText("Hello from the editor")).toBeVisible();
  await visitor.close();
});

test("undo and redo", async () => {
  await page.locator(".a-sitename").fill("ØWAVEOR Trial");
  await saved();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".a-sitename")).toHaveValue("ØWAVEOR");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.locator(".a-sitename")).toHaveValue("ØWAVEOR Trial");
  await page.getByRole("button", { name: "Undo" }).click();
  await saved();
});

test("upload a picture, resize it and drag it beside the text", async () => {
  await tab("Insert");
  await page.locator(".a-canvas .a-block").filter({ hasText: "Hello from the editor" }).click();
  await page.getByRole("button", { name: "Media library" }).click();
  await page.locator(".a-drop input").setInputFiles("public/seed/cat-shirts.webp");
  await saved();
  const blocks = async () => (await draft()).data.pages.find((p: { slug: string }) => p.slug === "editor-trial").sections[0].blocks;
  await expect.poll(async () => (await blocks()).length).toBe(2);
  expect((await blocks())[1].props.src).toMatch(/^\/media\/[a-z0-9]+\.webp$/);

  const items = page.locator(".a-grid .react-grid-item");
  await page.getByRole("button", { name: "Close" }).click();
  // Narrow both blocks from their right edge, then drag the picture up beside the text.
  for (const i of [0, 1]) {
    await items.nth(i).hover();
    const handle = (await items.nth(i).locator(".react-resizable-handle-e").boundingBox())!;
    const item = (await items.nth(i).boundingBox())!;
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(item.x + item.width / 2, handle.y + handle.height / 2, { steps: 12 });
    await page.mouse.up();
    await saved();
  }
  await items.nth(1).hover();
  const grip = (await items.nth(1).locator(".a-drag").boundingBox())!;
  const first = (await items.nth(0).boundingBox())!;
  await page.mouse.move(grip.x + 8, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width * 1.6, first.y + 6, { steps: 20 });
  await page.mouse.up();
  await saved();
  const [text, image] = await blocks();
  expect(text.w).toBeLessThan(12);
  expect(image.x).toBeGreaterThanOrEqual(text.w - 1);
  expect(image.y).toBe(text.y);
});

test("reorder, hide, duplicate, delete and restore pages", async () => {
  await tab("Pages");
  const order = async () => (await draft()).data.pages.map((p: { title: string }) => p.title) as string[];
  const before = (await order()).indexOf("Editor Trial");
  await pageRow("Editor Trial").locator(".a-drag").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(200);
  await page.keyboard.press("Space");
  await saved();
  await expect.poll(async () => (await order()).indexOf("Editor Trial")).toBeLessThan(before);

  await pageMenu("Editor Trial", "Hide from navigation");
  await expect(pageRow("Editor Trial")).toContainText("hidden from menu");
  await pageMenu("Editor Trial", "Duplicate");
  await expect(pageRow("Editor Trial copy")).toBeVisible();
  await pageMenu("Editor Trial copy", "Delete");
  await page.getByRole("button", { name: "Delete page" }).click();
  await expect(pageRow("Editor Trial copy")).toHaveCount(0);
  await page.locator(".a-toast").getByRole("button", { name: "Undo" }).click();
  await expect(pageRow("Editor Trial copy")).toBeVisible();
  await saved();
});

test("a theme change reaches the whole store", async ({ browser }) => {
  const visitor = await browser.newPage();
  const background = async (url: string) => { await visitor.goto(url); return visitor.evaluate(() => getComputedStyle(document.body).backgroundColor); };
  const dark = await background("/shirts");
  await tab("Themes");
  await page.getByRole("button", { name: "Chrome", exact: true }).click();
  await saved();
  expect(await background("/shirts")).toBe(dark);
  await publish();
  expect(await background("/shirts")).not.toBe(dark);
  expect(await background("/hoodies")).not.toBe(dark);
  await visitor.close();
});

test("two editors cannot silently overwrite each other", async () => {
  const current = await draft();
  await api("/api/admin/site", "PUT", { data: current.data, revision: current.revision });
  await page.locator(".a-sitename").fill("ØWAVEOR mine");
  await expect(page.locator(".a-banner")).toContainText("changed the site while you were editing");
  await page.getByRole("button", { name: "Load their version" }).click();
  await expect(page.locator(".a-sitename")).toHaveValue("ØWAVEOR");
});

test("preview shows the draft on a phone", async () => {
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Phone" }).click();
  await expect(page.frameLocator("iframe").locator("#main")).toBeVisible();
  await page.screenshot({ path: "../screenshots/admin-preview-phone.png" });
  await page.getByRole("button", { name: "Close preview" }).click();
  expect(errors).toEqual([]);
});
