// ---- Citi credit card PDF statements. Pure functions: no DOM, no network, no storage. ----
// Only Citi's own layout rules live here; the shared parts are in ../common.js.
// Input and output: the same shape as the Chase adapter.
//
// The layout (Citi Double Cash, from March 2026; before that the table was narrower, with rewards beside it):
//   Page 1: "Billing Period: MM/DD/YY-MM/DD/YY" and an "Account Summary" box: Previous balance, Payments, Credits, Purchases,
//   Cash advances, Fees, Interest, New balance. The sign and the amount are separate pieces ("-" then "$99.99").
//   Page 3: Trans. date (MM/DD, sometimes missing) · Post date (MM/DD) · Description · Amount, under headings such as
//   "Payments, Credits and Adjustments", "Standard Purchases", "Fees Charged" (one date only) and "Interest Charged".
// Two self-checks: the summary box adds up to the rows, and previous balance plus every row is the new balance.
const CitiCardsPDF = (() => {
  const { MMDD, cents, linesOf, dated, hasText } =
    typeof PDFCommon !== 'undefined' ? PDFCommon : require('../common.js');   // shared helpers (src/common.js)
  const stop = (msg, step) => Object.assign(new Error(msg), { step });
  const PERIOD = /Billing\s+Period\s*:?\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*[-–]\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i;
  const CITI = /\bciti\s?(cards|bank)\b|\bciti\s?cards\.com/i;

  // Citi's bank accounts have statements of their own; those are not read here.
  const kindOf = text => CITI.test(text) && /Billing\s+Period\s*:/i.test(text) && /Account\s+Summary/i.test(text) && /Minimum\s+payment\s+due/i.test(text) ? 'card' : null;
  const yr = y => +y < 100 ? 2000 + +y : +y;
  // "$99.99", "+$99.99", "-$99.99" or "- $99.99": the sign may be joined to the amount or stand on its own before it
  const AMOUNT = /^([-–+])?\s*\$\s*((?:\d{1,3}(?:,\d{3})+|\d*)\.\d{2})$/, isMoney = s => AMOUNT.test(s);
  const money = s => { const m = s.match(AMOUNT), n = parseFloat(m[2].replace(/,/g, '')); return m[1] && m[1] !== '+' ? -n : n; };

  // "Payments | - | $99.99": the amount after a label in the summary box, with its sign
  function labelled(lines, re) {
    // Older statements print a label in pieces ("Previous" "balance"), so up to three pieces are read as one
    for (const l of lines) for (let i = 0; i < l.items.length; i++) for (let k = 1; k <= 3 && i + k <= l.items.length; k++) if (re.test(l.items.slice(i, i + k).map(x => x.str).join(' '))) {
      const a = l.items[i + k], b = l.items[i + k + 1];
      if (a && isMoney(a.str)) return money(a.str);
      if (a && b && /^[-–+]$/.test(a.str) && isMoney(b.str)) return a.str === '+' ? money(b.str) : -money(b.str);
    }
    return null;
  }

  function read(pages, fileName = '') {
    const lines = linesOf(pages), all = lines.map(l => l.text).join('\n'), kind = kindOf(all);
    if (!kind) throw stop("This PDF doesn't look like a Citi credit card statement.", 'kind');
    const p = all.match(PERIOD); if (!p) throw stop("Couldn't find the billing period on this Citi statement.", 'dates');
    const start = Date.UTC(yr(p[3]), +p[1] - 1, +p[2]), end = Date.UTC(yr(p[6]), +p[4] - 1, +p[5]);

    const rows = []; let amountX = null, open = null, aside = false;   // amountX: where the Amount column starts, from the table's own heading
    for (const l of lines) {
      // Page 1 to 4 print a small code in the left margin that can share a line with a purchase
      // Until February 2026 a rewards column ran down the right side, on the same lines as the purchases: nothing right of the amounts counts
      const it = l.items.filter(i => i.x >= 30 && (amountX === null || i.x <= amountX + 40)).flatMap(i => { const m = i.str.match(/^(\d{2}\/\d{2}) (\d{2}\/\d{2})$/); return m ? [{ str: m[1], x: i.x }, { str: m[2], x: i.x + 1 }] : [i]; });
      if (!it.length) continue;
      const text = it.map(i => i.str).join(' ');
      // "Billing Disputes": earlier charges listed again, for information. They aren't in this statement's balance.
      if (/^Billing\s+Disputes?\b/i.test(text) || /^THIS\b.*\bIN\s+YOUR\b/i.test(text)) { aside = true; open = null; continue; }
      const head = l.items.find(i => /^Amount$/i.test(i.str)); if (head && l.items.some(i => /^Description$/i.test(i.str))) { amountX = head.x; aside = false; open = null; continue; }
      if (/^(Payments,\s+Credits|Standard\s+Purchases|Fees\s+Charged|Interest\s+Charged|Cash\s+Advances?\b)/i.test(text)) { aside = false; open = null; continue; }
      if (amountX === null || aside) continue;
      const n = it.length, amt = it[n - 1], paid = isMoney(amt.str) && amt.x >= amountX - 60, sign = paid && n > 1 && /^[-–]$/.test(it[n - 2].str) ? -1 : 1;
      if (MMDD.test(it[0].str)) {
        const two = n > 1 && MMDD.test(it[1].str), desc = it.slice(two ? 2 : 1, paid ? (sign < 0 ? n - 2 : n - 1) : n).map(i => i.str).join(' ').replace(/\s+/g, ' ').trim();
        open = null; if (!desc) continue;
        const row = { date: dated(it[0].str, end), post: dated(it[two ? 1 : 0].str, end), desc };
        if (paid) rows.push({ ...row, amt: sign * money(amt.str) }); else open = { row, page: l.page, y: l.y };
      } else if (open && open.page === l.page && open.y - l.y < 18 && it[0].x >= 140) {
        // The amount can come one or two lines later: under "Digital account number ending in 1234", or after a foreign amount
        if (paid) { rows.push({ ...open.row, amt: sign * money(amt.str) }); open = null; } else open.y = l.y;
      } else open = null;
    }
    // Other lines under a purchase (a trip's details) carry no amount of their own and aren't needed.
    const box = re => labelled(lines, re), prev = box(/^Previous balance$/i), next = box(/^New balance$/i);
    if (!rows.length) throw stop('No transactions could be read from this PDF.', 'rows');
    const sum = f => cents(rows.filter(f).reduce((t, r) => t + r.amt, 0));
    const parts = [/^Payments$/i, /^Credits$/i, /^Purchases$/i, /^Cash advances$/i, /^Fees$/i, /^Interest$/i].map(box);
    const checks = [prev === null || next === null ? null : cents(prev) + sum(() => true) === cents(next),
      parts.some(x => x === null) ? null : sum(r => r.amt < 0) === cents(parts[0] + parts[1]) && sum(r => r.amt > 0) === cents(parts[2] + parts[3] + parts[4] + parts[5])].filter(x => x !== null);
    const acct = all.match(/Account\s+number\s+ending\s+in\s*:?\s*(\d{4})\b/i);
    const out = rows.map(r => ({ date: r.date, ...(r.post !== r.date ? { post: r.post } : {}), desc: r.desc, amt: -r.amt, raw: r.desc }));
    return { kind, bank: 'Citi', start, end, datesFrom: 'statement', // Every Citi statement has these balances. If they can't be found the layout is new to us, and lines may be missing too: say so, never stay quiet
      balanced: checks.length > 0 && checks.every(Boolean), last4: acct ? acct[1] : null, undated: 0, all: out,
      // transactions keeps money going out only; all keeps every row.
      transactions: out.filter(x => x.amt < 0).map(x => ({ date: x.date, ...(x.post ? { post: x.post } : {}), desc: x.desc, amount: -x.amt })) };
  }

  // For error reports: labels only, never amounts, names, merchants or account numbers.
  const LABELS = [['Billing Period', /Billing\s+Period\s*:/i], ['Account Summary', /Account\s+Summary/i], ['Previous balance', /Previous\s+balance/i], ['New balance', /New\s+balance/i], ['Minimum payment due', /Minimum\s+payment\s+due/i],
    ['Trans. date', /Trans\./i], ['Post date', /\bPost\b/i], ['Standard Purchases', /Standard\s+Purchases/i], ['Fees Charged', /Fees\s+Charged/i], ['Account number ending in', /Account\s+number\s+ending\s+in/i]];
  function diagnose(pages) {
    const all = linesOf(pages).map(l => l.text).join('\n'), found = [], missing = [];
    for (const [name, re] of LABELS) (re.test(all) ? found : missing).push(name);
    return { readAs: kindOf(all) ? 'Citi credit card' : (CITI.test(all) ? 'Citi, type not recognized' : 'not a Citi statement'), found, missing };
  }
  return { read, diagnose, hasText, kindOf };
})();
if (typeof module !== 'undefined') module.exports = CitiCardsPDF;
