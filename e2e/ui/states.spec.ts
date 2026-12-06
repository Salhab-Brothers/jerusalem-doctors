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

/** Cloudflare's widget answers at once, and again after a reset, so a form can be submitted in a test. */
async function passTurnstile(page: Page) {
  await page.route("https://challenges.cloudflare.com/**", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: 'var O;window.turnstile={render:function(el,o){O=o;setTimeout(function(){o.callback&&o.callback("tok")},50);return "w"},remove:function(){},reset:function(){setTimeout(function(){O&&O.callback&&O.callback("tok2")},50)}};',
    }),
  );
}

async function sendPhone(page: Page) {
  await page.goto("/login");
  await page.getByLabel("رقم الهاتف").fill("0521234501");
  await page.getByRole("button", { name: "إرسال رمز التحقق" }).click();
}

/** The signup wizard filled in through its three steps, up to the last click. */
async function submitSignup(page: Page) {
  await passTurnstile(page);
  await page.goto("/signup");
  await page.getByLabel("رقم الهاتف").fill("0521110009");
  await page.getByLabel(/^رقم الترخيص/).fill("510999");
  await page.getByLabel("البريد الإلكتروني").fill("zz@example.test");
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByLabel("الاسم بالعربية").fill("سامر");
  await page.getByLabel("اسم العائلة بالعربية").fill("ناصر");
  await page.getByLabel(/^الاسم بالعبرية/).fill("סאמר");
  await page.getByLabel(/^اسم العائلة بالعبرية/).fill("נאסר");
  await page.getByRole("button", { name: "التالي" }).click();
  await page.getByRole("radio", { name: /طب عام/ }).check();
  await page.getByRole("checkbox", { name: /أبحث عن فرصة عمل/ }).check();
  await page.getByRole("checkbox", { name: /أوافق على ما ورد أعلاه/ }).check();
  await page.getByRole("checkbox", { name: /ألتزم باستخدام أرقام الزملاء/ }).check();
  await page.getByRole("button", { name: "تسجيل وإرسال رمز التحقق برسالة نصية" }).click();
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

  test("a registry pre-check that fails does not stop a signup: the server checks again", async ({ page }) => {
    await page.route("**/api/signup/check-license", (r) => r.fulfill({ status: 502, contentType: "text/html", body: "<html>Bad gateway</html>" }));
    await page.route("**/api/signup/start", (r) => r.fulfill(json(200, { signup_session_id: "s" })));
    await submitSignup(page);
    await expect(page).toHaveURL(/\/verify\?mode=signup/);
  });

  test("a signup that loses its connection says so in the app's usual words", async ({ page }) => {
    await page.route("**/api/signup/check-license", (r) => r.fulfill(json(200, { status: "verified" })));
    await page.route("**/api/signup/start", (r) => r.abort());
    await submitSignup(page);
    await expect(alerts(page)).toHaveText("تعذّر الاتصال. تحقّق من الشبكة وحاول مجددًا.");
  });

  test("a platform error page on the code step is a failed check, not a lost connection", async ({ page }) => {
    await passTurnstile(page);
    await page.route("**/api/login/start", (r) => r.fulfill(json(200, { ok: true })));
    await sendPhone(page);
    await page.waitForURL(/verify/);
    await page.route("**/api/login/verify", (r) => r.fulfill({ status: 502, contentType: "text/html", body: "<html>Bad gateway</html>" }));
    await page.getByLabel("رمز التحقق").fill("123456");
    await expect(page.locator("p[role=alert]")).toHaveText("حدث خطأ. الرجاء المحاولة لاحقًا.");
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

  test("a search says aloud how many it found, or that it found none, and the footer links are named", async ({ page }) => {
    await page.goto("/dashboard?q=%D9%84%D9%8A%D9%84%D9%89");
    const said = page.locator('p.sr-only[role="status"]');
    await expect(said).toHaveText("عدد النتائج: 1");
    await page.goto("/dashboard?q=zzzzqqqq");
    await expect(said).toHaveText("لا توجد نتائج مطابقة لبحثك.");
    await expect(page.getByRole("navigation", { name: "روابط الموقع" })).toBeVisible();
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
