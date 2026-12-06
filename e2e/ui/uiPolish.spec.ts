// What the second unslop review found: buttons that say the same thing in a
// list, a badge and a disabled reason too faint to read, the featured card out
// of line with the others, a truncated panel title, and 12px badges.

import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { seededIds, stateFile } from "../helpers";

/** WCAG contrast ratio of an element's text on its own background. */
function contrastOf(el: Locator): Promise<number> {
  return el.evaluate((node) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
    };
    const style = getComputedStyle(node);
    const fg = parse(style.color);
    // The background is every translucent layer from the element up, laid over the first opaque one.
    const layers: number[][] = [];
    for (let p: Element | null = node; p; p = p.parentElement) {
      const c = parse(getComputedStyle(p).backgroundColor);
      if (c.length && (c[3] ?? 1) > 0) layers.push(c);
      if (c.length && (c[3] ?? 1) === 1) break;
    }
    const bg = layers.reverse().reduce((under, c) => {
      const alpha = c[3] ?? 1;
      return [0, 1, 2].map((i) => c[i]! * alpha + under[i]! * (1 - alpha));
    }, [255, 255, 255]);
    const [a, b] = [lum(fg), lum(bg)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
}

/** Accessible names that more than one button on the page shares. */
function repeatedButtonNames(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const seen = new Map<string, number>();
    for (const b of Array.from(document.querySelectorAll<HTMLElement>("main button, main a[href]"))) {
      if (!b.getBoundingClientRect().width) continue;
      const name = (b.getAttribute("aria-label") ?? b.textContent ?? "").trim().replace(/\s+/g, " ");
      if (name) seen.set(name, (seen.get(name) ?? 0) + 1);
    }
    return [...seen].filter(([, n]) => n > 1).map(([name, n]) => `${name} x${n}`);
  });
}

test.describe("a doctor", () => {
  test.use({ storageState: stateFile("doctor") });

  test("the profile's three edit buttons say what they edit", async ({ page }) => {
    await page.goto("/profile");
    await expect(page.getByRole("button", { name: "تعديل المرحلة المهنية" })).toBeVisible();
    await expect(page.getByRole("button", { name: "تعديل التخصص" })).toBeVisible();
    await expect(page.getByRole("button", { name: "تعديل مكان العمل" })).toBeVisible();
    expect(await repeatedButtonNames(page), "/profile").toEqual([]);
  });

  test("the cards' buttons name the doctor, and the badges are 14px or more @phone", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("button", { name: /إظهار الهاتف والبريد، د\. ليلى الخطيب/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /أبلغ عن هذا الملف، د\. ليلى الخطيب/ })).toBeVisible();
    expect(await repeatedButtonNames(page), "/dashboard").toEqual([]);
    const badge = page.getByRole("listitem").filter({ hasText: "طبيب أخصائي" }).first();
    const size = await page.getByText("طبيب أخصائي").first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size, `${await badge.count()} badge`).toBeGreaterThanOrEqual(14);
  });

  test("the featured doctor's card is as wide as the cards below it", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dashboard");
    const featured = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "ليلى الخطيب" }) }).first();
    const other = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "يوسف حداد" }) }).first();
    const [a, b] = [await featured.boundingBox(), await other.boundingBox()];
    expect(a && b && Math.abs(a.width - b.width)).toBeLessThanOrEqual(2);
  });
});

test.describe("an admin", () => {
  test.use({ storageState: stateFile("admin") });

  test("the institutions' rows name the place they edit and delete", async ({ page }) => {
    await page.goto("/admin/institutions");
    await expect(page.getByRole("button", { name: /^تعديل .+/ }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^حذف .+/ }).first()).toBeVisible();
    expect(await repeatedButtonNames(page), "/admin/institutions").toEqual([]);
  });

  test("the waiting-count badge on the account button reads at 4.5:1", async ({ page }) => {
    await page.goto("/admin");
    const badge = page.locator('button[aria-haspopup="menu"] span[aria-hidden="true"]').filter({ hasText: /^\d+$/ });
    await expect(badge).toBeVisible();
    expect(await contrastOf(badge)).toBeGreaterThanOrEqual(4.5);
  });

  test("a disabled option's reason is not faded, and the panel title is not cut off @phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(`/admin?doctor=${seededIds().mariam}&edit=1`);
    const reason = page.getByText(/لا يجتمع مع/).first();
    await expect(reason).toBeVisible();
    const faded = await reason.evaluate((el) => {
      for (let p: Element | null = el; p; p = p.parentElement) if (getComputedStyle(p).opacity !== "1") return true;
      return false;
    });
    expect(faded, "the reason sits inside a faded element").toBe(false);
    expect(await contrastOf(reason)).toBeGreaterThanOrEqual(4.5);
    const title = page.locator("#doctor-panel-title");
    expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), "the title is clipped").toBe(true);
  });
});
