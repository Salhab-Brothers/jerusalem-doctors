import { describe, expect, it } from "vitest";
import { chipsToggleLabel } from "@/lib/chipsToggleLabel";

describe("chipsToggleLabel", () => {
  it("contains the text the button shows", () => {
    expect(chipsToggleLabel(false, 3)).toContain("+3");
    expect(chipsToggleLabel(true, 3)).toContain("أقل");
  });
  it("still says what pressing it does", () => {
    expect(chipsToggleLabel(false, 3)).toContain("عرض كل التخصصات");
    expect(chipsToggleLabel(true, 3)).toContain("عرض تخصصات أقل");
  });
});
