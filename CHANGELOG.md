# Changelog

All notable changes are listed here. Versions follow [Semantic Versioning](https://semver.org/).

## Unreleased

- **Chime**: checking statements, checked by adding every row to the beginning balance, and Chime Card statements, checked against each table's total and the new balance. Reads rows whose full name falls on the next page, headings on two lines, and gives the settlement date as `post`. A Chime Card PDF also holds an activity list and the secured account; those aren't read.
- README: the pdf.js example now works in Safari.

## 0.1.0 (December 24, 2026)

First public version, taken from the PDF import in Statement Scout.

- **Chase**: checking and credit card statements (personal and business). Running-balance and summary-box checks, wrapped descriptions, foreign charges with conversion lines, rows printed without a date, and the statement period from the page, the file name or the rows.
- **Wells Fargo**: checking and savings statements. Summary, totals-row and end-of-day balance checks, wrapped descriptions and check numbers.
- **Citi**: credit card statements, in the layout from March 2026 and the one before it. Checked twice: the summary box against the rows, and the previous balance plus every row against the new balance. If the balances can't be found, `balanced` is `false`, never silent. Reads amounts printed below their row, skips "Billing Disputes", and gives the posting date as `post`.
- `read()`, `identify()`, `diagnose()`, `register()` and `banks()`, for Node.js and the browser.
- Made-up test statements and 68 tests, including a check that the library has no network, storage or file access.
- Fixed before release: `diagnose()` said "Chase, type not recognized" for any statement with the word "purchase" on it.
