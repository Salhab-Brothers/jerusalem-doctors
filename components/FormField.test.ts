// Field ties its label, hint and error to the control, so a screen reader
// names every field and reads the error when the field is focused.

import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Field, OPTION_CARD_DISABLED } from "@/components/FormField";

const html = (props: Record<string, unknown>, child: React.ReactNode) =>
  renderToStaticMarkup(h(Field, { label: "الاسم", ...props } as never, child));
const attr = (markup: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(markup)?.[1];

describe("Field with a native control", () => {
  it("names the control without the caller passing an id", () => {
    const out = html({}, h("input", { className: "input" }));
    const id = attr(out, "id");
    expect(id).toBeTruthy();
    expect(attr(out, "for")).toBe(id);
  });

  it("keeps the id the caller gave", () => {
    const out = html({ htmlFor: "phone" }, h("input", { id: "phone" }));
    expect(attr(out, "for")).toBe("phone");
    expect(out.match(/id="phone"/g)).toHaveLength(1);
  });

  it("links the error to the control and marks it invalid", () => {
    const out = html({ error: "مطلوب" }, h("textarea", {}));
    expect(out).toContain('aria-invalid="true"');
    const describedBy = attr(out, "aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(out).toContain(`id="${describedBy}"`);
  });

  it("is not invalid, and describes nothing, without an error", () => {
    const out = html({}, h("input", {}));
    expect(out).not.toContain("aria-invalid");
    expect(out).not.toContain("aria-describedby");
  });

  it("shows a hint above the control and links it", () => {
    const out = html({ hint: "مثلًا: خبرة" }, h("textarea", {}));
    const id = attr(out, "aria-describedby");
    expect(out).toContain(`id="${id}"`);
    expect(out.indexOf("مثلًا")).toBeLessThan(out.indexOf("<textarea"));
  });

  it("keeps a describedby the control already has", () => {
    const out = html({ error: "x" }, h("input", { "aria-describedby": "hint" }));
    expect(attr(out, "aria-describedby")).toMatch(/^hint /);
  });
});

describe("Field around a custom control", () => {
  const Picker = () => h("div", {}, "x");
  it("is a labelled group, not a label that points at nothing", () => {
    const out = html({ error: "مطلوب" }, h(Picker));
    expect(out).toContain('role="group"');
    expect(out).not.toContain("<label");
    const labelledBy = attr(out, "aria-labelledby");
    expect(out).toContain(`id="${labelledBy}"`);
    expect(attr(out, "aria-describedby")).toBeTruthy();
  });
});

describe("a disabled option card", () => {
  it("is tinted and muted, never faded with opacity (that would fade the reason too)", () => {
    expect(OPTION_CARD_DISABLED).not.toMatch(/opacity/);
    expect(OPTION_CARD_DISABLED).toContain("text-muted");
  });
});
