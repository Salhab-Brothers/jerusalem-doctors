// The states people meet when something goes wrong, and data that is not the
// tidy seed: a failed search can be retried, a lost connection says so, a slow
// browser check explains itself, an expired code step offers a way out, and a
// name that is very long, unbroken or full of markup cannot break the page.

import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { stateFile } from "../helpers";
import { createDoctor } from "../seed";

/** The page's own alerts: Next's route announcer is an empty alert too. */
const alerts = (page: Page) => page.locator('[role="alert"]').filter({ hasText: /\S/ });
const json = (status: number, body: unknown) => ({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Cloudflare's widget answers at once, so a form can be submitted in a test. */
async function passTurnstile(page: Page) {
  await page.route("https://challenges.cloudflare.com/**", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: 'window.turnstile={render:function(el,o){setTimeout(function(){o.callback&&o.callback("tok")},50);return "w"},remove:function(){},reset:function(){}};',
    }),
  );
}

async function sendPhone(page: Page) {
  await page.goto("/login");
  await page.getByLabel("رقم الهاتف").fill("0521234501");
  await page.getByRole("button", { name: "إرسال رمز التحقق" }).click();
}

test.describe("a visitor", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("a lost connection says the network failed, not the server", async ({ page }) => {
    await passTurnstile(page);
    await page.route("**/api/login/start", (r) => r.abort());
    await sendPhone(page);
    await expect(alerts(page)).toHaveText("تعذّر الاتصال. تحقّق من الشبكة وحاول مجددًا.");
  });

  test("a browser check that takes long explains the wait instead of spinning silently", async ({ page }) => {
    await page.route("https://challenges.cloudflare.com/**", () => new Promise(() => {}));
    await sendPhone(page);
    await expect(page.getByRole("status").filter({ hasText: "يستغرق وقتًا أطول" })).toBeVisible({ timeout: 8000 });
  });

  test("sent to the login by another page, the page says why", async ({ page }) => {
    await page.goto("/login?next=%2Fdashboard");
    await expect(page.getByRole("status")).toContainText("تحتاج إلى تسجيل الدخول");
    await page.goto("/login");
    await expect(page.getByRole("status")).toHaveCount(0);
  });

  test("an expired code step offers to start again", async ({ page }) => {
    await passTurnstile(page);
    await page.route("**/api/login/start", (r) => r.fulfill(json(200, { ok: true })));
    await sendPhone(page);
    await page.waitForURL(/verify/);
    await page.route(/\/api\/(login|signup)\/verify/, (r) => r.fulfill(json(400, { code: "session_expired" })));
    await page.getByLabel("رمز التحقق").fill("123456");
    await page.getByRole("button", { name: "تأكيد" }).click();
    await expect(alerts(page).getByRole("link", { name: "ابدأ من جديد" })).toHaveAttribute("href", "/login");
  });
});

test.describe("a doctor", () => {
  test.use({ storageState: stateFile("doctor") });

  test("a failed search can be sent again, and answers when it works @phone", async ({ page }) => {
    let fail = true;
    await page.route("**/api/search?*", (r) => (fail ? r.fulfill(json(500, {})) : r.continue()));
    await page.goto("/dashboard?q=%D9%84%D9%8A%D9%84%D9%89");
    const alert = alerts(page);
    await expect(alert).toContainText("حدث خطأ أثناء البحث");
    fail = false;
    await alert.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(page.getByRole("heading", { name: "ليلى الخطيب" })).toBeVisible();
    await expect(alerts(page)).toHaveCount(0);
  });

  test("a platform error page instead of JSON is a failed search, not a lost connection", async ({ page }) => {
    await page.route("**/api/search?*", (r) => r.fulfill({ status: 502, contentType: "text/html", body: "<html>Bad gateway</html>" }));
    await page.goto("/dashboard?q=%D9%84%D9%8A%D9%84%D9%89");
    await expect(alerts(page)).toContainText("حدث خطأ أثناء البحث");
  });

  test("a rejected photo is announced to a screen reader", async ({ page }) => {
    await page.goto("/profile");
    await page.locator('input[type="file"]').setInputFiles({ name: "a.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(10) });
    await expect(alerts(page)).toContainText("نوع الملف غير مدعوم");
  });

  test("a very long unbroken name, and a name made of markup, cannot break the page @phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    const long = await createDoctor({ first: "محمد", family: "أبوالعبدالرحمنالحسينيالمقدسيالبيتلحميالشريفالأنصاريالخليلي" });
    const markup = await createDoctor({ first: "<img src=x onerror=window.__xss=1>", family: "zzmarkup<b>x</b>&amp;" });
    try {
      await page.goto("/dashboard?q=" + encodeURIComponent("أبوالعبد"));
      await expect(page.getByRole("heading", { name: /أبوالعبد/ })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

      await page.goto("/dashboard?q=zzmarkup");
      await expect(page.getByRole("heading", { name: /zzmarkup/ })).toBeVisible();
      expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss ?? 0)).toBe(0);
      await expect(page.locator("main img[src='x']")).toHaveCount(0);
    } finally {
      await long.remove();
      await markup.remove();
    }
  });
});

test.describe("an admin", () => {
  test.use({ storageState: stateFile("admin") });

  test("a very long unbroken name stays inside its row in the doctors list @phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    const long = await createDoctor({ first: "محمد", family: "أبوالعبدالرحمنالحسينيالمقدسيالبيتلحميالشريفالأنصاريالخليلي" });
    try {
      await page.goto("/admin?q=" + encodeURIComponent("أبوالعبد"));
      const name = page.getByRole("button", { name: /أبوالعبد/ }).first();
      await expect(name).toBeVisible();
      const box = await name.boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= 375, `the name spans ${JSON.stringify(box)}`).toBe(true);
    } finally {
      await long.remove();
    }
  });
});
