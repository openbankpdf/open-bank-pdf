# Contributing

Thanks for helping. The most useful contribution is support for a new bank.

## The one rule: never share a real statement

Don't attach, paste or commit real statements, screenshots of them, or text copied from them: not in pull requests, issues or tests. That includes "redacted" statements, which often still contain names, merchants, amounts or account numbers.

Instead, build a **made-up statement** that copies your bank's layout (where things sit on the page), with invented merchants, amounts and account numbers.

## Adding a bank

1. **Learn the layout from your own statement, privately.** On your computer, run pdf.js on your statement and look at each piece of text with its `x` and `y` position: the headings, the column positions, the date format, and the totals the bank prints. Don't commit any of this output.
2. **Write a made-up fixture** in `fixtures/<bank>.js` that copies that layout with invented data. Use clearly fake names like "Example Stream" or "Example Gym", account numbers like `0000001234`, and round, made-up amounts. Look at `fixtures/chase-card.js` for the format. A fixture exports a function that returns fresh pages, so tests can change them safely.
3. **Write the adapter** in `src/adapters/<bank>.js`, with `kindOf(text)`, `read(pages, fileName, today)` and, ideally, `diagnose(pages)`. Follow the Chase and Wells Fargo adapters:
   - Find sections by the labels the bank prints, not by fixed positions where you can avoid it.
   - Take column edges from the table's own headings, so small layout shifts still read.
   - Join descriptions that wrap onto a second line.
   - Give dates without a year the right year (a December charge on a January statement belongs to the year before).
   - **Check the totals.** If the statement prints a beginning and ending balance, a running balance or totals, set `balanced` to `true` or `false`. If it prints none, set `null`. Never claim a check you didn't make.
   - Throw errors with `step` set to `'kind'`, `'dates'` or `'rows'`.
   - No network, storage, file access or timers. The privacy test will fail if you add any.
4. **Register it** in `src/index.js` and add its file to the browser script list in the README.
5. **Add tests** in `tests/test.js`: the kind, period and account; every row with the right dates and amounts; money in and out; and at least one test where a changed amount makes `balanced` false.
6. **Run `npm test`** and open a pull request. Say which statement types you've checked against real statements on your own computer (for example "Checking, 2026 layout"), without sharing them.

New banks start as **Community** in the README table and move to **Tested** once a maintainer has checked them.

## Other contributions

- **Bug fixes** to an adapter: include a made-up fixture that shows the problem.
- **More layouts** for an existing bank (business accounts, older layouts): same as above.
- **Documentation**: clearer explanations are always welcome.

For changes to `read()`'s output or other parts of the public interface, please open an issue first so we can agree on the approach.

## Out of scope

This library reads statements. Finding subscriptions, categorizing spending, reports and CSV import belong in the apps that use it.

## Style

Plain JavaScript that runs in browsers and Node.js 18+, no dependencies and no build step. Keep functions pure: pages in, results out. Short comments that explain the bank's quirk, with made-up examples.
