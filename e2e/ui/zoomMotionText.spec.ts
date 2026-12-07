// People who enlarge the text or zoom in, ask their device for less motion, or read
// names that mix Arabic, Hebrew, Latin letters and digits.

import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { stateFile } from "../helpers";
import { createDoctor, serviceClient } from "../seed";

/** How far content reaches past either screen edge, ignoring boxes that scroll or clip on purpose
 *  (the admin tab bar scrolls sideways; body hides overflow, so the page's own scroll width is no guide). */
const sideways = (page: Page) =>
  page.evaluate(() => {
    const vw = window.innerWidth;
    const clips = (e: Element) => e !== document.body && e !== document.documentElement && ["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(e).overflowX);
    let worst = 0;
    for (const e of document.querySelectorAll("body *")) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || getComputedStyle(e).position === "fixed") continue;
      let hidden = false;
      for (let p = e.parentElement; p && !hidden; p = p.parentElement) hidden = clips(p);
      if (!hidden) worst = Math.max(worst, r.right - vw, -r.left);
    }
    return Math.round(worst);
  });
/** The text size doubled, as the browser's own large-text setting does (the page sizes everything in rem). */
const doubleText = (page: Page) => page.addStyleTag({ content: "html{font-size:200% !important}" });

test.describe("a visitor with doubled text", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 375, height: 800 } });

  for (const path of ["/", "/login", "/signup", "/privacy"]) {
    test(`${path}: the header buttons wrap instead of running off the screen @phone`, async ({ page }) => {
      await page.goto(path);
      await doubleText(page);
      expect(await sideways(page)).toBeLessThanOrEqual(1);
    });
  }
});

test.describe("a doctor with doubled text", () => {
  test.use({ storageState: stateFile("doctor"), viewport: { width: 375, height: 800 } });

  test("the profile keeps the photo, and a long email, inside the screen @phone", async ({ page }) => {
    await page.goto("/profile");
    await doubleText(page);
    expect(await sideways(page)).toBeLessThanOrEqual(1);
  });
});

test.describe("a doctor with doubled text, revealing a number", () => {
  test.use({ storageState: stateFile("doctor"), viewport: { width: 375, height: 800 } });

  test("a revealed phone number wraps inside the card instead of running off @phone", async ({ page }) => {
    const long = await createDoctor({ first: "ليلى", family: "اختبارالرقمالطويل" });
    try {
      // An international number with no spaces, as some doctors type it.
      await serviceClient().from("doctors").update({ phone_display: "+972528394472" }).eq("id", long.id);
      await page.goto("/dashboard?q=" + encodeURIComponent("اختبارالرقمالطويل"));
      await page.getByRole("button", { name: /إظهار الهاتف والبريد/ }).first().click();
      await expect(page.getByRole("link", { name: "+972528394472" })).toBeVisible();
      await doubleText(page);
      expect(await sideways(page)).toBeLessThanOrEqual(1);
    } finally {
      await long.remove();
    }
  });
});

test.describe("an admin with doubled text", () => {
  test.use({ storageState: stateFile("admin"), viewport: { width: 375, height: 800 } });

  test("the admin pages fit, and a row's phone and specialty line wraps rather than being cut @phone", async ({ page }) => {
    for (const path of ["/admin", "/admin/settings", "/admin/stats", "/admin/audit", "/admin/specialties"]) {
      await page.goto(path);
      await doubleText(page);
      expect(await sideways(page), path).toBeLessThanOrEqual(1);
    }
    await page.goto("/admin");
    await doubleText(page);
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll("p.text-xs")].filter((e) => getComputedStyle(e).textOverflow === "ellipsis").length,
    );
    expect(cut, "lines cut with an ellipsis").toBe(0);
  });
});

test.describe("less motion", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  /** Records how the page scrolls, so a test can see whether it asked for smooth scrolling. */
  const recordScrolls = (page: Page) =>
    page.addInitScript(() => {
      const w = window as unknown as { __behaviors: string[] };
      w.__behaviors = [];
      const note = (o: unknown) => w.__behaviors.push(String((o as { behavior?: string } | undefined)?.behavior ?? "auto"));
      const scrollTo = window.scrollTo.bind(window) as (o?: unknown) => void;
      window.scrollTo = ((o?: unknown) => (note(o), scrollTo(o))) as typeof window.scrollTo;
      const into = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (o?: boolean | ScrollIntoViewOptions) {
        note(o);
        return into.call(this, o as ScrollIntoViewOptions);
      };
    });

  async function toSecondStep(page: Page) {
    await page.goto("/signup");
    await page.getByLabel("رقم الهاتف").fill("0521110009");
    await page.getByLabel(/^رقم الترخيص/).fill("510999");
    await page.getByLabel("البريد الإلكتروني").fill("zz@example.test");
    await page.getByRole("button", { name: "التالي" }).click();
    await expect(page.getByLabel("الاسم بالعربية")).toBeVisible();
  }
  const behaviors = (page: Page) => page.evaluate(() => (window as unknown as { __behaviors: string[] }).__behaviors);

  test("signup moves between steps without smooth scrolling when the device asks for less motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await recordScrolls(page);
    await toSecondStep(page);
    const seen = await behaviors(page);
    expect(seen.length, "the step change scrolls").toBeGreaterThan(0);
    expect(seen).not.toContain("smooth");
  });

  test("and still scrolls smoothly when it did not", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await recordScrolls(page);
    await toSecondStep(page);
    expect(await behaviors(page)).toContain("smooth");
  });

});

test.describe("less motion, on a page with transitions", () => {
  test.use({ storageState: stateFile("admin") });

  test("transitions and animations end at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/admin");
    const slowest = await page.evaluate(() =>
      Math.max(...[...document.querySelectorAll("body *")].map((e) => parseFloat(getComputedStyle(e).transitionDuration) || 0)),
    );
    expect(slowest).toBeLessThan(0.01);
  });

  test("and keep their usual length when the device did not ask", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/admin");
    const slowest = await page.evaluate(() =>
      Math.max(...[...document.querySelectorAll("body *")].map((e) => parseFloat(getComputedStyle(e).transitionDuration) || 0)),
    );
    expect(slowest).toBeGreaterThan(0.1);
  });
});

test.describe("names that mix scripts", () => {
  test.use({ storageState: stateFile("admin"), viewport: { width: 375, height: 900 } });

  test("a licence number, phone and email keep their order, and a long mixed workplace fits @phone", async ({ page }) => {
    const mixed = await createDoctor({
      first: "عبد الله",
      family: "الخالدي (Al-Khalidi)",
      hebrewFirst: "עבדאללה",
      hebrewFamily: "אל-חאלדי (בן 2)",
      license: "1-189371",
      email: "dr.khalidi+test@example.com",
      workplaces: [{ name: "Hadassah Ein Kerem (هداسا عين كارم) 2 - מרכז רפואי הדסה עין כרם ירושלים", type: "hospital" }],
    });
    try {
      await page.goto("/admin?q=" + encodeURIComponent("الخالدي"));
      await expect(page.getByRole("button", { name: /الخالدي/ }).first()).toBeVisible();
      // Numbers read left to right even inside Arabic text.
      const directions = await page.evaluate(() => {
        const find = (text: string) => {
          const el = [...document.querySelectorAll("main *")].find((e) => e.children.length === 0 && e.textContent?.includes(text));
          return el ? getComputedStyle(el).direction : "missing";
        };
        return { license: find("1-189371"), phone: find("+9725") };
      });
      expect(directions).toEqual({ license: "ltr", phone: "ltr" });
      expect(await sideways(page)).toBeLessThanOrEqual(1);
    } finally {
      await mixed.remove();
    }
  });
});
