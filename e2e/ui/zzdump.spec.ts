import { expect, test } from "../fixtures";
import { stateFile } from "../helpers";
test.use({ storageState: stateFile("doctor") });
test("dump the dashboard's search inputs after a second visit @phone", async ({ page }) => {
  await page.goto("/dashboard");
  const searched = page.waitForResponse((r) => r.url().includes("/api/search") && r.ok());
  await page.getByPlaceholder("ابحث عن طبيب أو تخصص").fill("ا");
  await searched;
  await page.goto("/dashboard");
  const dump = async () =>
    page.evaluate(() => ({
      url: location.href,
      mains: Array.from(document.querySelectorAll("main")).map((m) => {
        const chain: string[] = [];
        for (let p: Element | null = m; p && chain.length < 6; p = p.parentElement) chain.push(`${p.tagName.toLowerCase()}${p.id ? "#" + p.id : ""}${p.hasAttribute("hidden") ? "[hidden]" : ""}${p.hasAttribute("aria-busy") ? "[busy]" : ""}`);
        return chain.join("<") + ` inputs=${m.querySelectorAll("input[type=search]").length}`;
      }),
      templates: Array.from(document.querySelectorAll('[id^="S:"]')).map((e) => e.id),
      ready: document.readyState,
    }));
  const out: unknown[] = [await dump()];
  for (const ms of [100, 500, 2000]) {
    await page.waitForTimeout(ms);
    out.push(await dump());
  }
  expect(JSON.stringify(out)).toBe("DUMP");
});
