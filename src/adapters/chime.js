// ---- Chime PDF statements: checking and the Chime Card. Pure functions: no DOM, no network, no storage. ----
// Only Chime's own layout rules live here; the shared parts are in ../common.js.
// Input and output: the same shape as the Chase adapter.
//
// The layout (late 2024 to 2026):
//   Checking: "Checking Account Statement", "Account number", "Statement period", a "Summary" (Beginning balance on ...,
//   Deposits, Purchases, Transfers, ..., Ending balance on ...), then "Transactions": TRANSACTION DATE · DESCRIPTION · TYPE ·
//   AMOUNT · NET AMOUNT · SETTLEMENT DATE. Money out has a minus.
//   Chime Card: one PDF with several statements in it. First a list of activity from every account, which has no totals and can
//   leave purchases out, so it isn't read. Then "Chime Card Account Billing Statement": a summary with Previous Balance and New balance,
//   and one table each for Payments, Transactions, Fees and interest, ending in "TOTAL FOR THIS PERIOD:". Purchases have no minus here.
//   Last the secured account behind the card: only money moved between the person's own accounts, so it isn't read either.
//   A second line under a row repeats the name in full. It can fall on the next page, and the headings can wrap onto two lines.
//   The columns sit in different places from one statement to the next: they are always taken from the headings.
// Self-checks. Checking: beginning balance plus every row is the ending balance. Card: each table adds up to its own total, and
// previous balance plus every row is the new balance.
const ChimePDF = (() => {
  const { MONTHS, MONEY, money, cents, linesOf, STATES, hasText } =
    typeof PDFCommon !== 'undefined' ? PDFCommon : require('../common.js');   // shared helpers (src/common.js)
  const stop = (msg, step) => Object.assign(new Error(msg), { step });

  const DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
  const TITLE = /^(?:[A-Za-z]+ ){0,4}Account (?:Activity |Billing )?Statement$/;   // every statement inside the PDF starts with one
  const CHECKING = /^Checking Account Statement$/i, CARD = /^Chime Card Account Billing Statement$/i;
  const mine = text => /\bChime\b|\bStride Bank\b|\bThe Bancorp Bank\b/i.test(text) && /TRANSACTION/.test(text) && /SETTLEMENT/.test(text);

  // Is this a Chime statement we know? Savings and Credit Builder statements aren't read yet.
  function kindOf(text) {
    if (!mine(text)) return null;
    if (/^Chime Card Account Billing Statement$/im.test(text) && /Previous Balance/i.test(text)) return 'card';
    if (/^Checking Account Statement$/im.test(text) && /Beginning balance on/i.test(text)) return 'checking';
    return null;
  }
  const isMine = text => kindOf(text) !== null;
  const utc = s => { const m = s.match(DATE); return Date.UTC(+m[3], +m[1] - 1, +m[2]); };

  // "(December 01, 2026 - December 31, 2026)" or "(November 28th, 2026 - December 27th, 2026)"
  const PERIOD = /\(([A-Z][a-z]+) (\d{1,2})(?:st|nd|rd|th)?, (\d{4})\s*[-–]\s*([A-Z][a-z]+) (\d{1,2})(?:st|nd|rd|th)?, (\d{4})\)/;
  function period(text) {
    const m = text.match(PERIOD); if (!m) return null;
    const a = MONTHS.indexOf(m[1].toLowerCase()), b = MONTHS.indexOf(m[4].toLowerCase());
    return a < 0 || b < 0 ? null : [Date.UTC(+m[3], a, +m[2]), Date.UTC(+m[6], b, +m[5])];
  }

  // The full line ends in city, state and country with no space between: "EXAMPLE TACOS 204 SPRINGFIELDILUS" -> "... SPRINGFIELD IL".
  const place = s => s.replace(/([A-Z]{2})US$/, (m, st) => STATES.has(st) ? ' ' + st : m).replace(/\s+/g, ' ').trim();
  // The short name is the clean one ("Example Tacos"). The full line says more when the short one is cut off ("Direct Debit: Example
  // Lend..."), or when it holds a payment code that names the service ("EXAMPLE *MUSIC").
  function nameOf(short, full) {
    const s = short.replace(/\s+/g, ' ').trim(), f = place(full.replace(/\s+/g, ' ').trim());
    if (!f) return s.toUpperCase();
    if (/(\.\.\.|…)$/.test(s)) return f.replace(/\s*,\s*/g, ' ').replace(/(?:\s+[A-Z]*\d[A-Z\d]*)+$/i, '').trim().toUpperCase() || s.toUpperCase();
    return (/[*]/.test(f) && !/[*]/.test(s) ? f : s).toUpperCase();
  }

  // Every statement in the PDF, by its title
  function parts(lines) {
    const out = []; let cur = null;
    for (const l of lines) { if (TITLE.test(l.text)) out.push(cur = { title: l.text, lines: [] }); else if (cur) cur.lines.push(l); }
    return out;
  }

  // An amount and the date after it can come as one piece of text, with or without a space, when the columns are close
  const apart = i => { const m = i.str.match(/^(-?\$[\d,]*\.\d{2}) *(\d{1,2}\/\d{1,2}\/\d{4})$/); return m ? [{ str: m[1], x: i.x }, { str: m[2], x: i.x + 1 }] : [i]; };

  // The rows of one statement. Each table: { name, rows, total }
  function tables(lines) {
    const out = []; let cols = null, table = null, open = null, name = '';
    for (let n = 0; n < lines.length; n++) {
      const l = lines[n], it = l.items.flatMap(apart), at = re => it.find(i => re.test(i.str)), first = it[0];
      if (/^Page \d+ of \d+$/i.test(l.text)) continue;
      const d = at(/^DESCRIPTION$/), ty = at(/^TYPE$/), am = at(/^AMOUNT\b/);
      if (d && ty && am && /^TRANSACTION\b/.test(first.str)) {   // the headings: where each column starts
        cols = { date: first.x, desc: d.x, type: ty.x, amt: am.x }; out.push(table = { name, rows: [], total: null }); open = null;
        if (lines[n + 1] && /^DATE\b/.test(lines[n + 1].text)) n++;   // headings on two lines
        continue;
      }
      if (table && DATE.test(first.str) && Math.abs(first.x - cols.date) < 12) {
        const paid = it.filter(i => i.x > cols.type && MONEY.test(i.str)), dates = it.filter(i => DATE.test(i.str));
        open = null; if (!paid.length) { table.bad = true; continue; }
        const part = (a, b) => it.filter(i => i !== first && i.x >= a - 4 && i.x < b - 4).map(i => i.str).join(' ');
        const row = { date: utc(first.str), post: dates.length > 1 ? utc(dates[dates.length - 1].str) : null, name: part(cols.desc, cols.type), more: '', type: part(cols.type, paid[0].x + 4), value: money(paid[0].str), page: l.page, y: l.y };
        table.rows.push(open = row); continue;
      }
      if (table && /^TOTAL FOR THIS PERIOD/i.test(l.text)) { const m = it.find(i => MONEY.test(i.str)); table.total = m ? money(m.str) : null; table = open = null; continue; }
      // The rest of the row above: its full name, and the rest of its type ("Round Up" / "Transfer"). It may be at the top of the next page.
      if (table && first.x >= cols.desc - 4) {
        if (!open || it.some(i => MONEY.test(i.str))) continue;
        for (const i of it) { if (i.x < cols.type - 4) open.more += ' ' + i.str; else if (i.x < cols.amt - 4) open.type += ' ' + i.str; }
        continue;
      }
      table = open = null; name = l.text;   // a line at the left edge ends a table, and names the next one
    }
    return out;
  }

  function read(pages, fileName = '') {
    const lines = linesOf(pages), all = lines.map(l => l.text).join('\n'), kind = kindOf(all);
    if (!kind) throw stop("This PDF doesn't look like a Chime checking or Chime Card statement.", 'kind');
    const card = kind === 'card', mineToo = parts(lines).filter(p => (card ? CARD : CHECKING).test(p.title));
    const body = mineToo.flatMap(p => p.lines), text = body.map(l => l.text).join('\n');
    const when = period(text); if (!when) throw stop("Couldn't find the statement period on this Chime statement.", 'dates');

    // "Previous Balance $9.99": the first amount after a label in the summary
    const labelled = re => { for (const l of body) { const i = l.items.findIndex(x => re.test(x.str)); if (i >= 0) { const m = l.items.slice(i + 1).find(x => MONEY.test(x.str)) || null; if (m) return money(m.str); const t = l.items[i].str.match(/(-?\$[\d,]*\.\d{2})$/); if (t) return money(t[1]); } } return null; };
    const begin = labelled(card ? /^Previous Balance/i : /^Beginning balance on/i), ending = labelled(card ? /^New balance/i : /^Ending balance on/i);

    const T = tables(body), rows = [];
    for (const t of T) for (const r of t.rows) {
      // On the card a purchase, fee or interest is printed without a minus; a payment or refund is money back
      const back = /^Payments?\b/i.test(t.name) || /refund|credit|payment|reversal/i.test(r.type);
      r.amt = !card ? r.value : back ? Math.abs(r.value) : -r.value; rows.push(r);
    }
    // A month with nothing in it is common on the card: the totals say so. empty tells it apart from a statement that couldn't be read.
    if (!rows.length) throw Object.assign(stop('No transactions could be read from this PDF.', 'rows'), { empty: T.length > 0 && begin !== null && begin === ending && T.every(t => !t.bad && (!card || t.total === 0)) });

    const sum = L => L.reduce((t, r) => t + cents(r.amt), 0);
    const checks = [begin === null || ending === null ? false : card ? cents(begin) - sum(rows) === cents(ending) : cents(begin) + sum(rows) === cents(ending),
      !T.some(t => t.bad)];
    if (card) checks.push(T.every(t => t.total !== null && Math.abs(cents(t.total)) === Math.abs(sum(t.rows))));

    // "Account number" has the number under it. On the card, the number used for payments is beside it.
    const a = body.findIndex(l => /^Account number\b/i.test(l.text)), num = a >= 0 && body[a + 1] ? body[a + 1].items[0].str.replace(/\s/g, '') : '';
    const out = rows.map(r => { const type = r.type.replace(/\s+/g, ' ').trim();
      return { date: r.date, ...(r.post && r.post !== r.date ? { post: r.post } : {}), desc: nameOf(r.name, r.more), amt: r.amt, type, raw: [r.name, r.more.trim()].filter(Boolean).join(' | ') }; });
    return {
      kind, bank: 'Chime', start: when[0], end: when[1], datesFrom: 'statement', balanced: checks.every(Boolean),
      last4: /^\d{8,}$/.test(num) ? num.slice(-4) : null, undated: 0, all: out,
      // transactions keeps money going out only; all keeps every row.
      transactions: out.filter(x => x.amt < 0).map(x => ({ date: x.date, ...(x.post ? { post: x.post } : {}), desc: x.desc, amount: -x.amt })),
    };
  }

  // For error reports: labels and counts only, never amounts, names, merchants or account numbers.
  const LABELS = [['Checking Account Statement', /^Checking Account Statement$/im], ['Chime Card Account Billing Statement', /^Chime Card Account Billing Statement$/im],
    ['Statement period', /Statement period/i], ['Beginning balance on', /Beginning balance on/i], ['Ending balance on', /Ending balance on/i],
    ['Previous Balance', /Previous Balance/i], ['New balance', /New balance/i], ['TRANSACTION DATE', /TRANSACTION/], ['SETTLEMENT DATE', /SETTLEMENT/], ['TOTAL FOR THIS PERIOD', /TOTAL FOR THIS PERIOD/]];
  function diagnose(pages) {
    const all = linesOf(pages).map(l => l.text).join('\n'), kind = kindOf(all), found = [], missing = [];
    for (const [name, re] of LABELS) (re.test(all) ? found : missing).push(name);
    return { readAs: kind === 'card' ? 'Chime Card' : kind ? 'Chime checking' : mine(all) ? 'Chime, type not recognized' : 'not a Chime statement', found, missing };
  }

  return { read, diagnose, hasText, isMine, kindOf };
})();
if (typeof module !== 'undefined') module.exports = ChimePDF;
