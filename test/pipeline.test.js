import { describe, it, expect } from "vitest";
import { pseudolocalize } from "../tools/pseudoloc.js";
import fs from "node:fs";
import { runQa, presetFor, reportMarkdown, RULES_VERSION } from "../tools/run-qa.js";

describe("pseudolocalize", () => {
  it("keeps placeholders and tags byte-identical", () => {
    const out = pseudolocalize("You earned {0} <b>coins</b>!");
    expect(out).toContain("{0}");
    expect(out).toContain("<b>");
    expect(out).toContain("</b>");
  });

  it("expands length for overflow testing", () => {
    const src = "Press START to begin.";
    expect([...pseudolocalize(src)].length).toBeGreaterThan(src.length);
  });

  it("wraps in brackets so truncation is visible", () => {
    const out = pseudolocalize("Quit");
    expect(out.startsWith("[")).toBe(true);
    expect(out.endsWith("]")).toBe(true);
  });
});

describe("runQa on broken fixtures", () => {
  const result = runQa("fixtures");

  it("catches the dropped placeholder as an error", () => {
    expect(result.rows.some(r => r.key === "hud.coins" && r.type === "Placeholder" && r.severity === "error")).toBe(true);
  });

  it("catches the length overflow as an error", () => {
    expect(result.rows.some(r => r.key === "menu.start" && r.type === "Length" && r.severity === "error")).toBe(true);
  });

  it("catches the missing key as an error", () => {
    expect(result.rows.some(r => r.key === "menu.quit" && r.type === "Coverage" && r.severity === "error")).toBe(true);
  });

  it("flags the stale key as a warning", () => {
    expect(result.rows.some(r => r.key === "menu.extra" && r.severity === "warn")).toBe(true);
  });

  it("exit condition: errors counted", () => {
    expect(result.errors).toBeGreaterThanOrEqual(3);
  });

  const has = (key, type, severity) => result.rows.some(r => r.key === key && r.type === type && r.severity === severity);

  it("a changed number value blocks the merge", () => {
    expect(has("shop.price", "Numbers", "error")).toBe(true); // 12,500 became 1.250
  });

  it("English number notation in a German string is a review item", () => {
    expect(has("stat.damage", "Number format", "warn")).toBe(true); // 1,250.5 instead of 1.250,5
    expect(has("stat.damage", "Numbers", "error")).toBe(false); // the value itself is intact
  });

  it("straight quotes in German are flagged", () => {
    expect(has("tip.start", "Quotes", "warn")).toBe(true);
  });

  it("a hyphen in a number range is flagged", () => {
    expect(has("tip.levels", "Dashes", "warn")).toBe(true);
  });
});

describe("shared rules", () => {
  it("come from lqa_checker at a pinned commit, not from a copy in this repo", () => {
    const spec = JSON.parse(fs.readFileSync("package.json", "utf8")).dependencies["lqa-checker"];
    expect(spec).toMatch(/zirafinjezik\/lqa_checker#[0-9a-f]{40}$/);
    expect(fs.existsSync("tools/checks.js")).toBe(false);
  });

  it("the report names the rules version and the language preset per file", () => {
    const report = reportMarkdown(runQa("fixtures"));
    expect(RULES_VERSION).toMatch(/^[0-9a-f]{7}$/);
    expect(report).toContain(`lqa_checker@${RULES_VERSION}`);
    expect(report).toContain("de → German (DE/AT)");
  });
});

describe("presetFor: file name to language preset", () => {
  it("uses an exact preset when there is one", () => {
    expect(presetFor("de")).toBe("de");
    expect(presetFor("hr")).toBe("hr");
    expect(presetFor("de-CH")).toBe("de-ch");
    expect(presetFor("de_CH")).toBe("de-ch");
  });

  it("falls back to the base language", () => {
    expect(presetFor("de-AT")).toBe("de");
    expect(presetFor("fr-CA")).toBe("fr");
  });

  it("checks unknown languages without judging their formatting", () => {
    expect(presetFor("ja")).toBe("any");
    expect(presetFor("any")).toBe("any");
    expect(presetFor("pseudo")).toBe("any");
  });
});

describe("runQa on the real string tables", () => {
  it("main stays green: de and hr pass with zero errors", () => {
    const result = runQa("strings");
    expect(result.errors).toBe(0);
  });
});
