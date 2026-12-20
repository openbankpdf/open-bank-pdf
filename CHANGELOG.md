# Changelog

All notable changes are listed here. Versions follow [Semantic Versioning](https://semver.org/).

## Unreleased (0.1.0)

First public version, taken from the PDF import in Statement Scout.

- **Chase**: checking and credit card statements (personal and business). Running-balance and summary-box checks, wrapped descriptions, foreign charges with conversion lines, rows printed without a date, and the statement period from the page, the file name or the rows.
- **Wells Fargo**: checking and savings statements. Summary, totals-row and end-of-day balance checks, wrapped descriptions and check numbers.
- `read()`, `identify()`, `diagnose()`, `register()` and `banks()`, for Node.js and the browser.
- Made-up test statements and 50 tests, including a check that the library has no network, storage or file access.
