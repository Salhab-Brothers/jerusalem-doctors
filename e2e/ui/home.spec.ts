// The home page for visitors: searching asks them to sign up or sign in.

import { expect, test } from "../fixtures";

test("a visitor's search opens the sign-up box @phone", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("dialog", { name: "البحث متاح للأطباء المسجّلين فقط" });
  await expect(box).toBeHidden();

  // One control, not a fake input beside a second button that did the same.
  const search = page.getByRole("button", { name: "ابحث عن طبيب أو تخصص أو مكان عمل" });
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await search.click();
  await expect(box).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  // The keyboard opens it too, and Escape returns focus to it.
  await search.focus();
  await page.keyboard.press("Enter");
  await expect(box).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused();

  await search.click();
  await box.getByRole("link", { name: "إنشاء حساب" }).click();
  await expect(page).toHaveURL(/\/signup$/);
});
