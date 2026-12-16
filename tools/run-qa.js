// QA gate: compares every target string table in strings/ against en.json,
// runs the lqa_checker rules per string, writes a report, exits nonzero on errors.
//
// The rules are not copied into this repo. They are the lqa_checker module
// itself, installed at the commit pinned in package.json, so the browser tool
// and this gate cannot drift apart. Each target file is checked with the
// conventions of its own language, taken from the file name (de.json, hr.json).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runChecks } from "lqa-checker/src/lib/checks.js";
import { getLocale, LOCALE_IDS } from "lqa-checker/src/lib/locales.js";

const SOURCE_LOCALE = "en";
const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));

// "…lqa_checker#83f66eb1…" -> "83f66eb"; shown in every report.
export const RULES_VERSION = (pkg.dependencies["lqa-checker"].split("#")[1] || "unpinned").slice(0, 7);

// File name -> lqa_checker language preset: exact id first (de-CH), then the
// base language (de-AT -> de). Anything else gets "any": values are still
// compared, formatting conventions are not judged.
export function presetFor(fileLocale) {
  const id = fileLocale.toLowerCase().replace("_", "-");
  if (id !== "any" && LOCALE_IDS.includes(id)) return id;
  const base = id.split("-")[0];
  return base !== "any" && LOCALE_IDS.includes(base) ? base : "any";
}

export function runQa(stringsDir) {
  const source = JSON.parse(fs.readFileSync(path.join(stringsDir, "en.json"), "utf8"));
  const targets = fs.readdirSync(stringsDir)
    .filter(f => f.endsWith(".json") && f !== "en.json")
    .sort();

  const rows = [];
  for (const file of targets) {
    const locale = file.replace(/\.json$/, "");
    const opts = { srcLoc: getLocale(SOURCE_LOCALE), tgtLoc: getLocale(presetFor(locale)) };
    const table = JSON.parse(fs.readFileSync(path.join(stringsDir, file), "utf8"));

    for (const [key, entry] of Object.entries(source)) {
      const target = table[key];
      if (target === undefined) {
        rows.push({ locale, key, severity: "error", type: "Coverage", msg: "Key missing in target" });
        continue;
      }
      for (const issue of runChecks(entry.text, target, entry.limit || 0, opts)) {
        if (issue.severity === "pass") continue;
        rows.push({ locale, key, severity: issue.severity, type: issue.type, msg: issue.msg });
      }
    }
    for (const key of Object.keys(table)) {
      if (!(key in source)) rows.push({ locale, key, severity: "warn", type: "Coverage", msg: "Key not in source, stale or misspelled" });
    }
  }

  const errors = rows.filter(r => r.severity === "error").length;
  const warns = rows.filter(r => r.severity === "warn").length;
  const locales = targets.map(f => f.replace(/\.json$/, ""));
  return { rows, errors, warns, locales, presets: Object.fromEntries(locales.map(l => [l, presetFor(l)])), rules: RULES_VERSION };
}

export function reportMarkdown(result) {
  const lines = [
    "# String QA report",
    "",
    `Locales checked: ${result.locales.join(", ") || "none"}. Errors: ${result.errors}. Warnings: ${result.warns}.`,
    "",
    `Rules: lqa_checker@${result.rules}. Language presets: ${result.locales.map(l => `${l} → ${getLocale(result.presets[l]).label}`).join(", ") || "none"}.`,
    "",
  ];
  if (result.rows.length) {
    lines.push("| Locale | Key | Severity | Check | Detail |", "|---|---|---|---|---|");
    for (const r of result.rows) lines.push(`| ${r.locale} | ${r.key} | ${r.severity} | ${r.type} | ${r.msg} |`);
  } else {
    lines.push("All strings pass.");
  }
  return lines.join("\n") + "\n";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] || "strings";
  const result = runQa(dir);
  fs.mkdirSync("reports", { recursive: true });
  fs.writeFileSync("reports/qa-report.md", reportMarkdown(result));
  fs.writeFileSync("reports/qa-report.json", JSON.stringify(result, null, 2));
  console.log(reportMarkdown(result));
  if (result.errors > 0) {
    console.error(`QA gate failed: ${result.errors} error(s).`);
    process.exit(1);
  }
}
