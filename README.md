**Continuous localization QA: string tables gated by automated checks in CI**

Continuous localization QA. Game string tables live in the repo; every push and pull request runs an automated QA gate that blocks merges when a translation would break the build or the layout.

This repo connects my standalone tools into one workflow. The tools catch problems; the pipeline makes catching them automatic.

---

## The problem

String QA usually happens once, right before delivery. Then someone edits one string, nobody re-checks it, and a dropped `{0}` ships to production. Manual QA doesn't scale to continuous content updates and live-ops cadence.

The fix is treating translated strings like code: they enter through pull requests and pass a gate before merge.

---

## Flow

```mermaid
flowchart TD
    A["strings/en.json<br/>source of truth: text + per-key limit"] --> C
    B["PR updates strings/de.json, strings/hr.json, ..."] --> C
    C{"GitHub Actions<br/>on every push / PR"}
    C --> D["unit tests"]
    C --> E["TMX converter tests"]
    C --> F["pseudo-localization<br/>reports/pseudo.json"]
    C --> G["QA gate<br/>every locale vs en.json"]
    G --> H["reports/qa-report.md + .json<br/>build artifact"]
    H --> I["errors: build fails, merge blocked"]
    H --> J["warnings: build passes, report flags them"]
```

The workflow itself is 40 lines: [.github/workflows/qa.yml](.github/workflows/qa.yml).

---

## What the gate checks

Per string, per locale. The rules are the [LQA Checker](https://github.com/zirafinjezik/lqa_checker) module itself, installed at a pinned commit, so the browser tool and this gate run the same code. Each target file is checked with the conventions of its own language, taken from the file name (`de.json` gets the German preset, `hr.json` the Croatian one).

| Check | Severity | Example |
|---|---|---|
| Placeholder/tag parity | Error | `{0}`, `%1$s`, `<b>` present in one side only |
| Character limit | Error | Target exceeds the key's `limit` (counted in code points) |
| Coverage | Error | Key exists in `en.json` but not in the target table |
| Stale keys | Warning | Key exists in a target but not in the source |
| Punctuation | Warning | Ending punctuation, `!`, `?`, ellipsis count mismatches |
| Whitespace | Warning | Leading/trailing whitespace, double spaces introduced by target |
| Numbers | Error | A number's value differs between source and target (`12,500` became `1.250`) |
| Number format | Warning | Value intact, notation wrong for the target language (`1,250.5` in German) |
| Quotes | Warning | Straight quotes or another language's quote style |
| Dashes | Warning | Hyphen doing a dash's job: `1-5` as a range, `-40` as a minus, `word - word` |

Errors fail the build. Warnings pass but land in the report, because a punctuation mismatch is a review item, not a release blocker. Numbers are compared by value, so `1,000` against `1.000` passes and `1.5` against `15` fails.

## A failing run looks like this

```
| Locale    | Key        | Severity | Check       | Detail                          |
|-----------|------------|----------|-------------|---------------------------------|
| de | hud.coins   | error | Placeholder   | Missing in target: {0}                              |
| de | menu.start  | error | Length        | 29/10 chars, overflow by 19                         |
| de | menu.quit   | error | Coverage      | Key missing in target                               |
| de | shop.price  | error | Numbers       | Number missing in target: 12,500                    |
| de | stat.damage | warn  | Number format | 1,250.5 does not follow German (DE/AT)              |
| de | tip.start   | warn  | Quotes        | Found " in target, German (DE/AT) uses „…“          |
| de | tip.levels  | warn  | Dashes        | Hyphen in number range: 1-5, use the en dash        |

QA gate failed: 6 error(s).
```

That output (shortened) comes from `fixtures/`, a deliberately broken German table used by the test suite. `main` stays green. The full generated report is committed at [docs/sample-qa-report.md](docs/sample-qa-report.md).

---

## Pseudo-localization

`npm run pseudo` generates an accented, ~35% longer variant of every source string (`Ĥéļļö` style, wrapped in brackets). Placeholders and tags pass through untouched, so a pseudo build compiles and still clears the placeholder check. Drop it into a build to find truncation and hardcoded strings before any translator touches the file.

```
"hud.coins": "You earned {0} coins!"   ->   "[Ýöü éáŕñéð {0} çöíñš!········]"
```

---

## Components

| Piece | Source |
|---|---|
| Check rules | [lqa_checker](https://github.com/zirafinjezik/lqa_checker), a dependency pinned to a commit in `package.json`. No copy lives in this repo. |
| TMX realignment CLI (`tools/tmx/`) | Vendored from [tmx-language-conversion](https://github.com/zirafinjezik/tmx-language-conversion) |
| Error scoring for human LQA passes | [MQM Error Scorer](https://github.com/zirafinjezik/mqm_checker), outside CI |
| Reviewer training | [LQA Challenge](https://github.com/zirafinjezik/lqa_game) |

**Updating the rules** is a reviewed change like any other: bump the commit hash in `package.json`, run `npm install`, and the pull request shows whether the new rules still pass every string table. Every report names the rules version it ran with (`Rules: lqa_checker@83f66eb`).

The gate automates what a machine can decide. Human LQA still owns meaning, register, and style; the MQM scorer is where those findings get logged and scored.

---

## Run it locally

```bash
npm install
npm test          # pseudo-loc, gate logic, shared-rules checks
npm run qa        # gate on strings/, writes reports/, exit 1 on errors
npm run pseudo    # writes reports/pseudo.json
python3 -m unittest discover -s tools/tmx
```

Requirements: Node 20+, Python 3.x.

---

## Notes

- The string tables are demo content (six game UI strings, EN source, DE and HR targets), small on purpose so the pipeline is readable in one sitting.
- Adding a locale = adding one JSON file to `strings/`. The gate picks it up by filename.
- The per-key `limit` field is where UI constraints live. In a real project that data comes from the design system or the engine's string metadata.

---

## Not built yet

Checks I'd add next, in rough order: ICU MessageFormat validation, plural-rule coverage per locale, RTL and bidi-control checks, and screenshot-based UI overflow verification. TMS webhook triggers (run the gate on export instead of on commit) would make this drop into an existing vendor workflow.

## Author

**Natalija Marić**, Žirafin jezik j.d.o.o. Localization engineer and LQA specialist.

- [zirafinjezik.hr](https://zirafinjezik.hr)
- [LinkedIn](https://www.linkedin.com/in/natalija-maric-zirafinjezik)

## License

MIT
