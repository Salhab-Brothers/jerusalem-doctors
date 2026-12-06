import { expect, test } from "../fixtures";
import { stateFile } from "../helpers";
test.use({ storageState: stateFile("doctor") });
test("dump the dashboard's search inputs after load @phone", async ({ page }) => {
  await page.goto("/dashboard");
  const dump = async () =>
    page.evaluate(() => ({
      inputs: Array.from(document.querySelectorAll("input[type=search]")).map((el) => {
        const chain: string[] = [];
        for (let p: Element | null = el; p && chain.length < 9; p = p.parentElement) chain.push(`${p.tagName.toLowerCase()}${p.id ? "#" + p.id : ""}${p.hasAttribute("hidden") ? "[hidden]" : ""}`);
        return chain.join("<");
      }),
      templates: document.querySelectorAll('[id^="S:"]').length,
      boundaries: document.querySelectorAll("[aria-busy]").length,
      ready: document.readyState,
    }));
  const out: unknown[] = [await dump()];
  for (const ms of [100, 500, 2000]) {
    await page.waitForTimeout(ms);
    out.push(await dump());
  }
  expect(JSON.stringify(out, null, 1)).toBe("DUMP");
});
