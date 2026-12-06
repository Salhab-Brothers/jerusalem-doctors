// A visitor sent to the sign-in from another page is taken back to it after
// signing in, and only ever to a page of this site.

import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { ACCOUNTS, PASSWORD } from "../env";
import { flushRateLimits } from "../global-setup";

test.beforeEach(flushRateLimits);

const json = (status: number, body: unknown) => ({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Cloudflare's widget answers at once, so the phone form can be submitted. */
async function passTurnstile(page: Page) {
  await page.route("https://challenges.cloudflare.com/**", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: 'window.turnstile={render:function(el,o){setTimeout(function(){o.callback&&o.callback("tok")},50);return "w"},remove:function(){},reset:function(){}};',
    }),
  );
}

/** The phone sign-in up to the code, with the server's answers faked: the code is accepted. */
async function signInByPhone(page: Page, from: string) {
  await passTurnstile(page);
  await page.route("**/api/login/start", (r) => r.fulfill(json(200, { ok: true })));
  await page.route("**/api/login/verify", (r) => r.fulfill(json(200, {})));
  await page.goto(from);
  await page.getByLabel("رقم الهاتف").fill("0521234501");
  await page.getByRole("button", { name: "إرسال رمز التحقق" }).click();
  await page.waitForURL(/verify/);
}

/** The code step sends itself when the sixth digit is typed. */
const enterCode = (page: Page) => page.getByLabel("رمز التحقق").fill("123456");
const navigatesTo = (page: Page, path: string) =>
  page.waitForRequest((r) => new URL(r.url()).pathname === path && r.isNavigationRequest());

test("an admin sent to the sign-in from a page lands on that page after signing in with a password", async ({ page }) => {
  await page.goto("/admin/stats");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fstats/);
  await expect(page.getByRole("status")).toContainText("بعد الدخول نعيدك إليها");
  await page.getByRole("link", { name: "دخول المشرفين بالبريد وكلمة المرور" }).click();
  await expect(page).toHaveURL(/\/login\/dev\?next=%2Fadmin%2Fstats/);
  await page.getByLabel("البريد الإلكتروني").fill(ACCOUNTS.admin);
  await page.getByLabel("كلمة المرور").fill(PASSWORD);
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await expect(page).toHaveURL(/\/admin\/stats/);
});

test("a doctor signing in by phone goes back to the page they were sent from", async ({ page }) => {
  await signInByPhone(page, "/login?next=%2Fprofile");
  const back = navigatesTo(page, "/profile");
  await enterCode(page);
  await back;
});

test("another site in the address is ignored: the doctor lands on the dashboard", async ({ page }) => {
  await page.goto("/login?next=https%3A%2F%2Fevil.example%2F");
  await expect(page.getByRole("status")).not.toContainText("نعيدك إليها");
  await signInByPhone(page, "/login?next=%2F%2Fevil.example");
  const requested: string[] = [];
  page.on("request", (r) => r.isNavigationRequest() && requested.push(new URL(r.url()).host + new URL(r.url()).pathname));
  const dashboard = navigatesTo(page, "/dashboard");
  await enterCode(page);
  await dashboard;
  expect(requested.filter((u) => u.includes("evil"))).toEqual([]);
});

test("a destination from an earlier visit does not linger into the next sign-in", async ({ page }) => {
  await passTurnstile(page);
  await page.route("**/api/login/start", (r) => r.fulfill(json(200, { ok: true })));
  await page.goto("/login?next=%2Fprofile");
  await page.getByLabel("رقم الهاتف").fill("0521234501");
  await page.getByRole("button", { name: "إرسال رمز التحقق" }).click();
  await page.waitForURL(/verify/);
  // The person turns back and signs in again, this time from the plain login page.
  await page.route("**/api/login/verify", (r) => r.fulfill(json(200, {})));
  await page.goto("/login");
  await page.getByLabel("رقم الهاتف").fill("0521234501");
  await page.getByRole("button", { name: "إرسال رمز التحقق" }).click();
  await page.waitForURL(/verify/);
  const dashboard = navigatesTo(page, "/dashboard");
  await enterCode(page);
  await dashboard;
});
