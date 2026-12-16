# String QA report

Locales checked: de. Errors: 6. Warnings: 4.

Rules: lqa_checker@83f66eb. Language presets: de → German (DE/AT).

| Locale | Key | Severity | Check | Detail |
|---|---|---|---|---|
| de | hud.coins | error | Placeholder | Missing in target: {0} |
| de | hud.coins | error | Numbers | Number missing in target: 0 |
| de | menu.start | error | Length | 29/10 chars, overflow by 19 |
| de | menu.quit | error | Coverage | Key missing in target |
| de | shop.price | error | Numbers | Number missing in target: 12,500 |
| de | shop.price | error | Numbers | Number not in source: 1.250 |
| de | stat.damage | warn | Number format | 1,250.5 does not follow German (DE/AT): decimal comma, period for thousands |
| de | tip.start | warn | Quotes | Found " in target, German (DE/AT) uses „…“ |
| de | tip.levels | warn | Dashes | Hyphen in number range: 1-5, use the en dash (10–20) |
| de | menu.extra | warn | Coverage | Key not in source, stale or misspelled |
