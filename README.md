# Open Bank PDF

A small, privacy-first JavaScript library that reads transactions from bank statement PDFs, entirely on the user's device.

- **No server.** Everything runs in the browser or in Node.js.
- **No bank login.** You give it a statement; it never connects to a bank.
- **No network, storage or telemetry.** The library makes no requests and stores nothing. The tests check this.
- **Checks its own work.** Where a statement prints totals, it confirms the rows add up, so you know nothing was skipped or misread.

Open Bank PDF powers the PDF import in [Statement Scout](https://statementscout.app), a private subscription finder. It's built by the Statement Scout team and open to everyone.

## Supported statements

| Bank | Statements | Status |
|------|------------|--------|
| Chase | Checking, credit cards (personal and business) | Tested |
| Chime | Checking and the Chime Card (not savings or Credit Builder) | Tested |
| Citi | Credit cards (checked on Double Cash, 2026 layouts) | Tested |
| Wells Fargo | Checking and savings | Tested |

**Tested** means it's covered by the test suite and used in Statement Scout. Banks added by contributors will be marked **Community** until they've been checked the same way. We don't promise to support every bank or every layout change, but new adapters are very welcome: see [Adding a bank](#adding-a-bank).

## How it works

1. Your app gets the text of each PDF page with [pdf.js](https://github.com/mozilla/pdf.js) (or any extractor that gives text with positions).
2. Open Bank PDF rebuilds the lines and columns from those positions.
3. A bank adapter applies that bank's layout rules: where the dates, descriptions and amounts are, and which totals to check.

The library doesn't include pdf.js, so you choose its version and how you load it.

## Install

```bash
npm install github:openbankpdf/open-bank-pdf
```

Or copy the `src` folder into your project. There's no build step and no dependencies.

## Use it

Both examples need the page text as `pages`: one array per page of `{ str, x, y }` pieces.

### Get the page text with pdf.js

```javascript
const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
const pages = [];
for (let i = 1; i <= doc.numPages; i++) {
  // Read piece by piece: getTextContent() can fail in Safari
  const reader = (await doc.getPage(i)).streamTextContent().getReader();
  const items = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    items.push(...value.items);
  }
  pages.push(items.map(item => ({ str: item.str, x: item.transform[4], y: item.transform[5] })));
}
```

### Node.js

```javascript
const OpenBankPDF = require('open-bank-pdf');

try {
  const result = OpenBankPDF.read(pages, { fileName: 'statement.pdf' });
  console.log(result.bankName, result.kind, result.transactions);
} catch (e) {
  console.log(`Stopped at "${e.step}": ${e.message}`);
}
```

### Browser

Load the six files in this order. They add one global, `OpenBankPDF`.

```html
<script src="open-bank-pdf/src/common.js"></script>
<script src="open-bank-pdf/src/adapters/chase.js"></script>
<script src="open-bank-pdf/src/adapters/chime.js"></script>
<script src="open-bank-pdf/src/adapters/citi-cards.js"></script>
<script src="open-bank-pdf/src/adapters/wells-fargo.js"></script>
<script src="open-bank-pdf/src/index.js"></script>
<script>
  const result = OpenBankPDF.read(pages);
</script>
```

## API

### `OpenBankPDF.read(pages, options?)`

Reads a statement and returns:

```javascript
{
  bank: 'chase',               // adapter id
  bankName: 'Chase',
  kind: 'checking' | 'card',
  start: 1765411200000,        // statement period, as UTC timestamps (ms)
  end: 1767916800000,
  datesFrom: 'statement' | 'file name' | 'guessed',   // where the period came from
  last4: '7890',               // last four digits of the account, when printed
  balanced: true | false | null,   // the statement's own totals add up / don't (or couldn't be found) / none printed
  undated: 0,                  // rows printed with no date (they get the date of the row above)
  all: [{ date, desc, amt }],          // every row; amt < 0 is money out, > 0 is money in
  transactions: [{ date, desc, amount }]   // money going out only, as positive amounts
}
```

Rows in `all` may carry extra fields from their adapter (for example the printed text before cleaning). Chime and Citi print two dates: `date` is the day of the purchase, and rows in `all` and `transactions` also have `post` when the purchase posted on another day.

`options`:

- `bank`: an adapter id (`'chase'`, `'chime'`, `'citi-cards'`, `'wells-fargo'`) to skip detection
- `fileName`: the file's name. Chase puts the statement date in it, which helps when the PDF doesn't print one.
- `today`: a timestamp to treat as now (for tests)

When it can't read a statement, it throws an `Error` whose `step` says why:

| `step` | Meaning |
|--------|---------|
| `pdf` | The PDF has no text. It's probably a scan or a photo. |
| `kind` | Not a supported statement (or an unknown `bank` id). |
| `dates` | The statement period couldn't be found. |
| `rows` | No transactions were found. |

### `OpenBankPDF.identify(pages)`

Returns `{ bank, name, kind }`, or `null` if no adapter recognizes the statement.

### `OpenBankPDF.diagnose(pages)`

For error reports: what each adapter recognized and which of its labels are on the page. It returns labels only, never amounts, names, merchants or account numbers, so it's safe to show or send.

### `OpenBankPDF.register(entry)`

Adds your own adapter (see below). `OpenBankPDF.banks()` lists the adapters, and `OpenBankPDF.linesOf(pages)` and `OpenBankPDF.hasText(pages)` are the shared helpers.

## Adding a bank

You don't need to understand the rest of the library. An adapter is one object:

```javascript
const ExampleBank = {
  // Is this one of our statements? Return its kind ('checking', 'card'), or null.
  kindOf(text) {
    if (!/Example Credit Union/.test(text)) return null;
    return /Account Activity/.test(text) ? 'checking' : null;
  },
  // Read it: return the same shape as read() above (without bank and bankName).
  read(pages, fileName, today) {
    const lines = OpenBankPDF.linesOf(pages);   // [{ text, items: [{ str, x }], y, page }]
    // ... find the period, the rows and the totals ...
  },
  // Optional: which of your labels are on the page, for error reports.
  diagnose(pages) {
    return { readAs: 'Example Credit Union checking', found: [], missing: [] };
  },
};

OpenBankPDF.register({ id: 'example-cu', name: 'Example Credit Union', kinds: ['checking'], adapter: ExampleBank });
```

The adapters in `src/adapters/` are full examples, including wrapped descriptions, dates without years and balance checks. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to build a made-up test statement for your bank.

## Tests

```bash
npm test
```

The tests use made-up statements in `fixtures/`, laid out like the real PDFs. They also check that the library code contains no network, storage or file access.

## Privacy

Bank statements are some of the most sensitive files people have, so this project has three rules:

1. **The library never sends or stores anything.** No requests, no storage, no telemetry.
2. **No real statements in this repository**, not in issues, pull requests or tests. Fixtures are made up.
3. **Error reports stay label-only.** `diagnose()` never includes amounts, names, merchants or account numbers.

## License

[MIT](LICENSE). You can use it in personal, open-source and commercial projects. pdf.js, if you use it, is a separate project under the Apache License 2.0.
