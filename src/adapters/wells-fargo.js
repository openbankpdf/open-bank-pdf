// ---- Wells Fargo PDF statements: checking and savings. Pure functions: no DOM, no network, no storage. ----
// Only Wells Fargo's own layout rules live here; the shared parts are in ../common.js.
// Input: the text of each page as positioned pieces, the way pdf.js reports them:
//   pages = [[{str, x, y}, ...], ...]   (x from the left edge, y from the bottom, in points)
// Output: the same shape as the Chase adapter: {kind, start, end, datesFrom, balanced, last4, all, transactions}.
//
// The layout (Wells Fargo Everyday Checking, as of late 2026):
//   "Statement period activity summary": Beginning balance on M/D, Deposits/Additions, Withdrawals/Subtractions,
//   Ending balance on M/D. Then "Transaction history": Date (M/D, not zero-padded) · Check Number · Description
//   (wraps onto a second line) · Deposits/Additions · Withdrawals/Subtractions · Ending daily balance (only on a
//   day's last row), and a "Totals" row. The statement date ("January 26, 2027") is at the top of each page.
// Three self-checks: the summary (beginning + deposits - withdrawals = ending), the Totals row, and every
// printed end-of-day balance. If any fails, balanced is false: the file may be incomplete or misread.
const WellsFargoPDF = (() => {
  const { MONTHS, MONEY, money, cents, linesOf, hasText } =
    typeof PDFCommon !== 'undefined' ? PDFCommon : require('../common.js');   // shared helpers (src/common.js)

  const MD = /^(\d{1,2})\/(\d{1,2})$/;
  const stop = (msg, step) => Object.assign(new Error(msg), { step });

  // Is this a Wells Fargo account statement we know?
  function kindOf(text) {
    if (!/Wells\s*Fargo/i.test(text)) return null;
    if (/Transaction\s+history/i.test(text) && /Beginning\s+balance\s+on/i.test(text) && /Ending\s+balance\s+on/i.test(text)) return 'checking';
    return null;
  }
  const isMine = text => kindOf(text) !== null;

  // "11/2" with no year: the statement's year, or the year before when that lands after the statement date.
  function dated(md, end) {
    const [, m, d] = md.match(MD);
    const y = new Date(end).getUTCFullYear();
    let t = Date.UTC(y, +m - 1, +d);
    if (t > end + 7 * 864e5) t = Date.UTC(y - 1, +m - 1, +d);
    return t;
  }

  // Descriptions as printed are Title Case ("Purchase Authorized on 08/30 Example Pharmacy FL S0000000000 Card 1234").
  // Upper-case them like Wells Fargo's CSV ("PURCHASE AUTHORIZED ON 08/30 EXAMPLE PHARMACY ...") so names match it.
  const clean = desc => desc.replace(/\s+/g, ' ').trim().toUpperCase();

  function read(pages, fileName = '', today = Date.now()) {
    const lines = linesOf(pages);
    const all = lines.map(l => l.text).join('\n');
    const kind = kindOf(all);
    if (!kind) throw stop("This PDF doesn't look like a Wells Fargo checking or savings statement.", 'kind');

    // The statement date at the top of the page, then the period from the summary.
    const sd = all.match(/\b([A-Z][a-z]+) (\d{1,2}), (\d{4})\b/);
    let end = null, start = null, datesFrom = 'statement';
    if (sd && MONTHS.includes(sd[1].toLowerCase())) end = Date.UTC(+sd[3], MONTHS.indexOf(sd[1].toLowerCase()), +sd[2]);
    if (end === null) throw stop("Couldn't find the statement date on this Wells Fargo statement.", 'dates');
    const bOn = all.match(/Beginning\s+balance\s+on\s+(\d{1,2}\/\d{1,2})/i), eOn = all.match(/Ending\s+balance\s+on\s+(\d{1,2}\/\d{1,2})/i);
    if (eOn) end = dated(eOn[1], end + 7 * 864e5);
    if (bOn) start = dated(bOn[1], end);

    // Summary amounts (the withdrawals line prints a minus and a space: "- 1,234.56").
    const amtAfter = re => { const l = lines.find(x => re.test(x.text)); if (!l) return null; const m = l.items.map(i => i.str.replace(/^-\s*/, '')).filter(s => MONEY.test(s)); return m.length ? money(m[0]) : null; };
    const begin = amtAfter(/^Beginning\s+balance\s+on/i), ending = amtAfter(/^Ending\s+balance\s+on/i);
    const sumIn = amtAfter(/^Deposits\s*\/\s*Additions/i), sumOut = amtAfter(/^Withdrawals\s*\/\s*Subtractions/i);

    // Column edges from the table's own headings, so a slightly different page still reads right.
    let depX = null, wdX = null, balX = null;
    const rows = []; let inTable = false, last = null, totals = null;
    for (const l of lines) {
      const it = l.items, n = it.length;
      const hd = s => it.find(i => i.str.replace(/\s+/g, ' ').trim().startsWith(s));
      if (hd('Deposits/') && hd('Withdrawals/')) { depX = hd('Deposits/').x; wdX = hd('Withdrawals/').x; balX = (hd('Ending daily') || {}).x ?? wdX + 65; inTable = true; last = null; continue; }
      if (!inTable || depX === null) continue;
      if (/^Totals\b/i.test(l.text)) { const m = it.filter(i => MONEY.test(i.str.replace(/\$/g, ''))).map(i => money(i.str)); totals = m.length >= 2 ? { in: m[0], out: m[1] } : null; inTable = false; last = null; continue; }
      const amts = it.filter(i => MONEY.test(i.str) && i.x > depX - 40);
      if (MD.test(it[0].str) && it[0].x < depX / 4 && amts.length) {
        const mid = (depX + wdX) / 2, balLine = balX - 8;
        let dep = 0, wd = 0, bal = null;
        for (const a of amts) { if (a.x >= balLine) bal = money(a.str); else if (a.x < mid) dep += money(a.str); else wd += money(a.str); }
        if (!dep && !wd) { last = null; continue; }
        const words = it.slice(1).filter(i => !amts.includes(i));
        const check = words.length && /^\d{3,6}$/.test(words[0].str) && words[0].x < 140 ? words.shift().str : '';
        last = { page: l.page, y: l.y, date: dated(it[0].str, end), raw: words.map(i => i.str).join(' ') || (check ? 'CHECK' : ''), check, amt: cents(dep - wd) / 100, bal };
        rows.push(last);
      } else if (last && last.page === l.page && last.y - l.y < 13 && !amts.length && it[0].x > 100) {
        last.raw += ' ' + l.text;   // description wrapped onto a second line
        last.y = l.y;
      } else last = null;
    }
    if (!rows.length) throw stop('No transactions could be read from this PDF.', 'rows');

    // Self-checks: the running balance against every printed end-of-day balance, the Totals row, and the summary.
    let run = begin, brokenDays = 0;
    for (const r of rows) { if (run !== null) run = cents(run + r.amt) / 100; if (r.bal !== null && run !== null && cents(run) !== cents(r.bal)) brokenDays++; }
    const inSum = rows.filter(r => r.amt > 0).reduce((t, r) => t + r.amt, 0), outSum = rows.filter(r => r.amt < 0).reduce((t, r) => t - r.amt, 0);
    const checks = [
      begin !== null && ending !== null ? cents(begin + inSum - outSum) === cents(ending) : null,
      totals ? cents(totals.in) === cents(inSum) && cents(totals.out) === cents(outSum) : null,
      sumIn !== null && sumOut !== null ? cents(sumIn) === cents(inSum) && cents(sumOut) === cents(outSum) : null,
      begin !== null ? brokenDays === 0 : null,
    ].filter(c => c !== null);
    const balanced = checks.length ? checks.every(Boolean) : null;
    if (start === null) start = Math.min(...rows.map(r => r.date));

    const acct = all.match(/Account\s+number:?\s*([\dX*]{4,})/i);
    const outRows = rows.map(r => ({ date: r.date, desc: r.check ? `CHECK ${r.check}` : clean(r.raw), amt: r.amt, raw: r.raw }));
    return {
      kind, bank: 'Wells Fargo', start, end, datesFrom, balanced, last4: acct ? acct[1].slice(-4) : null, undated: 0,
      all: outRows,
      // transactions keeps money going out only; all keeps every row.
      transactions: outRows.filter(x => x.amt < 0).map(x => ({ date: x.date, desc: x.desc, amount: -x.amt })),
    };
  }

  // For error reports: labels and counts only, never amounts, names, merchants or account numbers.
  const LABELS = [['Transaction history', /Transaction\s+history/i], ['Statement period activity summary', /Statement\s+period\s+activity\s+summary/i],
    ['Beginning balance on', /Beginning\s+balance\s+on/i], ['Ending balance on', /Ending\s+balance\s+on/i], ['Deposits/Additions', /Deposits\s*\/\s*Additions/i],
    ['Withdrawals/Subtractions', /Withdrawals\s*\/\s*Subtractions/i], ['Ending daily balance', /Ending\s+daily\s+balance/i], ['Totals', /^\s*Totals\b/im], ['Account number', /Account\s+number/i]];
  function diagnose(pages) {
    const all = linesOf(pages).map(l => l.text).join('\n'), kind = kindOf(all), found = [], missing = [];
    for (const [name, re] of LABELS) (re.test(all) ? found : missing).push(name);
    return { readAs: kind ? 'Wells Fargo checking or savings' : (/Wells\s*Fargo/i.test(all) ? 'Wells Fargo, type not recognized' : 'not a Wells Fargo statement'), found, missing };
  }

  return { read, diagnose, hasText, isMine, kindOf };
})();
if (typeof module !== 'undefined') module.exports = WellsFargoPDF;
