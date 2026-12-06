// What a keyboard sees, and how steady the page is while it loads: focus is
// always visible, the admin panel and the filter menu open and close from the
// keyboard, repeated admin buttons say which row they act on, and the
// dashboard and profile do not jump as they load.

import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { stateFile } from "../helpers";

/** Total layout shift (the CLS score) over the page's first seconds. */
async function layoutShift(page: Page, path: string): Promise<number> {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!e.hadRecentInput) w.__cls += e.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(path);
  await page.waitForTimeout(1500);
  return page.evaluate(() => (window as unknown as { __cls: number }).__cls);
}

/** Tabs through the page and returns the elements that took focus with nothing to show it. */
async function unmarkedFocus(page: Page, stops: number): Promise<string[]> {
  const bad: string[] = [];
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press("Tab");
    const lost = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const ring = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
      const shadow = s.boxShadow !== "none";
      return ring || shadow ? null : `${el.tagName} ${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}`;
    });
    if (lost) bad.push(lost);
  }
  return bad;
}

test.describe("a doctor", () => {
  test.use({ storageState: stateFile("doctor") });

  test("every tab stop on the dashboard shows where focus is", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("main")).toBeVisible();
    expect(await unmarkedFocus(page, 14)).toEqual([]);
  });

  test("the filter menu opens from the keyboard, Escape closes it and focus returns to its chip", async ({ page }) => {
    await page.goto("/dashboard");
    const chip = page.getByRole("button", { name: "التخصص", exact: true });
    await chip.focus();
    await page.keyboard.press("Enter");
    await expect(chip).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("listbox", { name: "التخصص" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(chip).toHaveAttribute("aria-expanded", "false");
    await expect(chip).toBeFocused();
  });

  test("the dashboard and the profile do not jump while loading", async ({ page }) => {
    expect(await layoutShift(page, "/dashboard"), "/dashboard").toBeLessThan(0.1);
    expect(await layoutShift(page, "/profile"), "/profile").toBeLessThan(0.1);
  });
});

test.describe("an admin", () => {
  test.use({ storageState: stateFile("admin") });

  test("the doctor panel opens from the keyboard, keeps Tab inside, and Escape closes it", async ({ page }) => {
    await page.goto("/admin");
    const open = page.getByRole("button", { name: /^التفاصيل: / }).first();
    await open.focus();
    await page.keyboard.press("Enter");
    const panel = page.getByRole("dialog");
    await expect(panel).toBeVisible();
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
      expect(inside, `Tab ${i + 1} left the panel`).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(page).not.toHaveURL(/doctor=/);
  });

  test("repeated buttons on the admin lists say which row they act on", async ({ page }) => {
    for (const path of ["/admin", "/admin/specialties", "/admin/audit"]) {
      await page.goto(path);
      await expect(page.getByRole("main")).toBeVisible();
      const repeated = await page.evaluate(() => {
        // A name is repeated when it is on two buttons, or on links to two places.
        // Two links to the same place (a doctor in two audit events) are one destination.
        const seen = new Map<string, { n: number; targets: Set<string> }>();
        for (const b of Array.from(document.querySelectorAll<HTMLElement>("main button, main a[href]"))) {
          if (!b.getBoundingClientRect().width) continue;
          const name = (b.getAttribute("aria-label") ?? b.textContent ?? "").trim().replace(/\s+/g, " ");
          if (!name) continue;
          const entry = seen.get(name) ?? { n: 0, targets: new Set<string>() };
          entry.n += 1;
          entry.targets.add(b.getAttribute("href") ?? `button-${entry.n}`);
          seen.set(name, entry);
        }
        return [...seen].filter(([, e]) => e.targets.size > 1).map(([name, e]) => `${name} x${e.targets.size}`);
      });
      expect(repeated, path).toEqual([]);
    }
  });

  test("the count on a doctors filter chip reads at 4.5:1", async ({ page }) => {
    await page.goto("/admin");
    const count = page.getByRole("link", { name: /مقبولون/ }).locator("span.tabular-nums");
    await expect(count).toBeVisible();
    const ratio = await count.evaluate((node) => {
      const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      const lum = ([r, g, b]: number[]) => 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
      const fg = parse(getComputedStyle(node).color);
      let bg = [255, 255, 255];
      for (let p: Element | null = node; p; p = p.parentElement) {
        const c = parse(getComputedStyle(p).backgroundColor);
        if (c.length && (c[3] ?? 1) === 1) { bg = c; break; }
      }
      const [a, b] = [lum(fg), lum(bg)];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    // Opacity fades text without changing its colour, so the ratio above cannot see it.
    const faded = await count.evaluate((el) => {
      for (let p: Element | null = el; p; p = p.parentElement) if (getComputedStyle(p).opacity !== "1") return true;
      return false;
    });
    expect(faded, "the count is faded with opacity").toBe(false);
  });

  // A trial on one page: the tabs above the doctors list are walked through on every visit without it.
  test("the doctors list has a skip link that jumps past the tabs; other admin pages do not", async ({ page }) => {
    await page.goto("/admin");
    const skip = page.getByRole("link", { name: "تخطَّ إلى المحتوى" });
    await expect(skip).toBeAttached();
    for (let i = 0; i < 6 && !(await skip.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.locator("#admin-content")).toBeFocused();
    await page.goto("/admin/settings");
    await expect(page.getByRole("link", { name: "تخطَّ إلى المحتوى" })).toHaveCount(0);
  });
});
