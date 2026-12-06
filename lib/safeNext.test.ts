import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safeNext";

describe("safeNext", () => {
  it.each(["/dashboard", "/profile", "/admin/stats", "/admin/institutions?x=1"])("keeps the site's own page %s", (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it("keeps an encoded path as it is, without decoding it into something else", () => {
    expect(safeNext("/%2F%2Fevil.com")).toBe("/%2F%2Fevil.com");
  });

  it.each([
    ["another site", "https://evil.example/x"],
    ["a protocol-relative address", "//evil.example"],
    ["three slashes", "///evil.example"],
    ["a backslash the browser reads as a slash", "/\\evil.example"],
    ["a tab the URL parser drops", "/\t/evil.example"],
    ["a line break", "/\n/evil.example"],
    ["a script address", "javascript:alert(1)"],
    ["a data address", "data:text/html,x"],
    ["a path without its leading slash", "dashboard"],
    ["a space", "/a b"],
    ["nothing", ""],
    ["a number", 5],
    ["null", null],
    ["undefined", undefined],
    ["a very long address", "/" + "a".repeat(400)],
  ])("refuses %s", (_label, value) => {
    expect(safeNext(value)).toBeNull();
  });

  it.each(["/login", "/login/dev", "/verify?mode=login", "/signup", "/api/profile", "/_next/static/x.js"])(
    "refuses %s: signing in must not send the person back into the sign-in or onto a route",
    (path) => {
      expect(safeNext(path)).toBeNull();
    },
  );

  it("does not mistake a page that merely starts like a blocked one", () => {
    expect(safeNext("/loginx")).toBe("/loginx");
    expect(safeNext("/apiary")).toBe("/apiary");
  });
});
