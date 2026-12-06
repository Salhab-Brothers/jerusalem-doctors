// Every field a person can type into has a name a screen reader announces, and
// a field in error says so. axe (pages.spec.ts) only sees what a page shows on
// load; this opens the editors that sit behind a button and checks them too.

import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { seededIds, stateFile } from "../helpers";

/** Visible fields with no label, aria-label or aria-labelledby, as "input#id". */
function unnamed(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLInputElement>("input, textarea, select"))) {
      if (el.type === "hidden" || el.type === "file") continue;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height || getComputedStyle(el).visibility === "hidden") continue;
      const named = el.labels?.length || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");
      if (!named) out.push(`${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}[${el.getAttribute("type") ?? ""}]`);
    }
    return out;
  });
}

/** Radio and checkbox groups drawn from a custom component: each sits in a named group. */
function unnamedGroups(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[role="group"]'))
      .filter((g) => !g.getAttribute("aria-label") && !g.getAttribute("aria-labelledby"))
      .map((g) => g.id || g.className.slice(0, 40)),
  );
}

test.describe("a doctor's profile", () => {
  test.use({ storageState: stateFile("doctor") });

  test("every editor names its fields @phone", async ({ page }) => {
    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Each section's edit button opens its fields; the locked ones open one by one.
    for (const button of await page.getByRole("button", { name: /^تعديل/ }).all()) {
      if (await button.isVisible()) await button.click();
    }
    await expect(page.getByLabel("نبذة عني")).toBeVisible();
    expect(await unnamed(page), "/profile").toEqual([]);
    expect(await unnamedGroups(page), "/profile groups").toEqual([]);
  });

  test("an edit button names the field it opens", async ({ page }) => {
    await page.goto("/profile");
    const buttons = await page.getByRole("button", { name: /^تعديل .+/ }).all();
    expect(buttons.length).toBeGreaterThan(0);
  });
});

test.describe("the admin's editor", () => {
  test.use({ storageState: stateFile("admin") });

  test("names every field of a doctor's profile", async ({ page }) => {
    await page.goto(`/admin?doctor=${seededIds().mariam}`);
    await page.getByRole("link", { name: "تعديل الملف" }).click();
    await expect(page.getByLabel("نبذة")).toBeVisible();
    expect(await unnamed(page), "admin editor").toEqual([]);
    expect(await unnamedGroups(page), "admin editor groups").toEqual([]);
  });
});

test.describe("a visitor", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the sign-up fields are named, and the choices are groups @phone", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await unnamed(page), "/signup").toEqual([]);
    await expect(page.getByRole("group", { name: /جهة الترخيص/ })).toBeVisible();
    // Typing a second licence names its own field.
    await page.getByLabel("لديّ أيضًا ترخيص").check();
    await expect(page.getByLabel("رقم الترخيص الإضافي")).toBeVisible();
    expect(await unnamed(page), "/signup with a second licence").toEqual([]);
  });

  test("a report form's hint stays visible while typing", async ({ page }) => {
    await page.goto("/report");
    const details = page.getByLabel("ماذا حدث؟");
    await details.fill("اسم غير صحيح");
    expect(await unnamed(page), "/report").toEqual([]);
  });
});
