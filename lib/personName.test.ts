import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { HIDDEN, personName } from "@/lib/personName";
import { MIGRATIONS_DIR } from "@/lib/migrationFiles";

describe("personName", () => {
  const schema = personName(2);

  it("keeps ordinary Arabic, Hebrew and Latin names, and trims them", () => {
    expect(schema.parse("  عبد الرحمن ")).toBe("عبد الرحمن");
    expect(schema.parse("יוסף")).toBe("יוסף");
    expect(schema.parse("O'Brien-Smith")).toBe("O'Brien-Smith");
  });

  it("keeps the left-to-right and right-to-left marks pasted from other apps", () => {
    expect(schema.parse("יוסף\u200F")).toBe("יוסף\u200F");
  });

  it.each([
    ["a right-to-left override", "יוסף\u202Eכהן"],
    ["a bidi isolate", "יוסף\u2066כהן"],
    ["a zero-width space", "يوسف\u200Bحداد"],
    ["a byte order mark", "يوسف\uFEFFحداد"],
    ["a control character", "يوسف\u0007حداد"],
    ["a line break", "يوسف\nحداد"],
  ])("rejects %s, which can make one name pass for another", (_label, value) => {
    expect(schema.safeParse(value).success).toBe(false);
  });

  it("still enforces the length bounds", () => {
    expect(schema.safeParse("ا").success).toBe(false);
    expect(personName(2, 5).safeParse("abcdef").success).toBe(false);
    expect(personName(0).safeParse("").success).toBe(true);
  });

  it("composes with optional and nullable like a plain string", () => {
    expect(personName(0).nullable().optional().parse(null)).toBeNull();
    expect(personName(0).nullable().optional().parse(undefined)).toBeUndefined();
  });
});

describe("the database's rule for names", () => {
  // The migration and the form must refuse the same characters, or a name the
  // form lets through could be refused by the table (or the other way round).
  it("lists the same hidden characters as the form (the table cannot hold the NUL character)", () => {
    const sql = readFileSync(path.join(MIGRATIONS_DIR, "20261206120000_names_without_hidden_characters.sql"), "utf8");
    const patterns = new Set([...sql.matchAll(/'(\[\\u[^']+\])'/g)].map((m) => m[1]));
    expect([...patterns], "the migration should use one pattern everywhere").toHaveLength(1);
    expect([...patterns][0]).toBe(HIDDEN.source.replace("\\u0000-", "\\u0001-"));
  });
});
