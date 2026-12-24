// ---- Chase PDF statements: checking and credit cards. Pure functions: no DOM, no network, no storage. ----
// Only Chase's own layout rules live here; the shared parts are in ../common.js.
// Input: the text of each page as positioned pieces, the way pdf.js reports them:
//   pages = [[{str, x, y}, ...], ...]   (x from the left edge, y from the bottom, in points)
// Output: {date, desc, amount} transactions (amount > 0 = money out), plus what was checked,
// so the caller can say how sure it is.
const ChasePDF = (() => {
  const { MONTHS, MMDD, MONEY, money, cents, linesOf, dated, STATES, hasText } =
    typeof PDFCommon !== 'undefined' ? PDFCommon : require('../common.js');   // shared helpers (src/common.js)

  // Which kind of Chase statement this is, from words printed on it.
  function kindOf(text) {
    if (!/chase/i.test(text)) return null;
    if (/Merchant\s+Name\s+or\s+Transaction\s+Description/i.test(text) && /Opening\s*\/\s*Closing\s+Date|ACCOUNT\s+ACTIVITY|New\s+Balance/i.test(text)) return 'card';
    if (/TRANSACTION\s+DETAIL/i.test(text) && /Beginning\s+Balance/i.test(text) && /(CHECKING|SAVINGS)\s+SUMMARY|\bthrough\b/i.test(text)) return 'checking';
    return null;
  }

  // Chase checking prints "Card Purchase 09/17 Example Studio Studio City CA Card 1234";
  // Chase's CSV for the same charge says "Example Studio Studio City CA 09/17". Keep the merchant part.
  function cleanChecking(desc) {
    return desc
      .replace(/^(Recurring )?Card Purchase( With Pin| Return)?\s+\d{2}\/\d{2}\s+/i, '')
      .replace(/^\d{2}\/\d{2}\s+/, '')
      .replace(/\s+Card \d{4}$/i, '')
      .replace(/\s+/g, ' ').trim();
  }

  // Card statements print the merchant's city (cut to 13 letters), phone or website and state after
  // its name: "EXAMPLE TACOS 204 VAN NUYS CA". Chase's CSV has just "EXAMPLE TACOS 204". Trim that tail for US
  // merchants (they end in a state code). Foreign ones end in a city alone; those are left as printed.
  const CITY_FIRST = new Set('NORTH SOUTH EAST WEST N S E W NEW LOS LAS SAN SANTA ST SAINT FORT FT PALM VAN STUDIO SHERMAN WOODLAND CULVER LONG BEVERLY MOUNTAIN SALT KANSAS BATON CORPUS EL DEL MORENO RANCHO NEWPORT HUNTINGTON GRAND COLORADO JERSEY OVERLAND'.split(' '));
  const CITY_LAST = new Set('CITY BEACH HILLS HILL OAKS VILLAGE VILLAG SPRINGS HEIGHTS VALLEY LAKE ISLAND FALLS GROVE GARDENS NUYS ANGELES VEGAS FRANCISCO DIEGO JOSE YORK ORLEANS MONICA BARBARA CLARITA ROCK PARK'.split(' '));
  function cleanCard(desc) {
    const w = desc.replace(/\s+/g, ' ').trim().split(' ');
    if (w.length < 3 || !STATES.has(w.at(-1))) return w.join(' ');
    w.pop();
    const last = w.at(-1), prev = w.at(-2), up = s => s.toUpperCase();
    if (w.length > 1 && last.length <= 13) {
      // Two words only when they read as one city ("STUDIO CITY", "NORTH HOLLYWO", "SHERMAN OAKS").
      const two = w.length > 2 && !/\d/.test(prev) && !/^(INC|LLC|CO|CORP|LTD)[.,]?$/i.test(prev) && !/\d|\.[a-z]|\//i.test(last) &&
        (CITY_FIRST.has(up(prev)) || CITY_LAST.has(up(last)));
      w.splice(two ? -2 : -1);
    }
    return w.join(' ');
  }

  function last4Of(text, fileName) {
    const m = text.match(/Account Number:?\s*([X\d][X\d ]{3,})/i);
    const d = m ? m[1].replace(/\D/g, '') : '';
    if (d.length >= 4) return d.slice(-4);
    const f = String(fileName || '').match(/statements-(\d{4})-/i);   // Chase's own file name
    return f ? f[1] : null;
  }

  // Chase names its downloads by the statement date: "20261009-statements-1234-.pdf".
  function fileDate(name) {
    const m = String(name || '').match(/(?<!\d)(20\d\d)-?(\d\d)(\d\d)(?!\d)/);
    return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
  }
  const NO_DATES = "Couldn't find the statement dates on this Chase statement.";
  // Errors say which step stopped: 'kind', 'dates' or 'rows', so callers can show a specific message.
  const stop = (msg, step) => Object.assign(new Error(msg), { step });
  const yr = y => +y < 100 ? 2000 + +y : +y;
  // No year anywhere: the most recent year that keeps every date in the past.
  function guessEnd(lines, today) {
    const md = lines.filter(l => MMDD.test(l.items[0].str) && l.items[0].x < 70).map(l => l.items[0].str.match(MMDD)).map(m => [+m[1], +m[2]]);
    if (!md.length) return null;
    const wrap = md.some(x => x[0] >= 11) && md.some(x => x[0] <= 2);   // December into January: January is later
    const key = x => (wrap && x[0] <= 6 ? x[0] + 12 : x[0]) * 40 + x[1];
    const [m, d] = md.reduce((a, b) => (key(b) > key(a) ? b : a));
    const now = new Date(today);
    let end = Date.UTC(now.getUTCFullYear(), m - 1, d);
    if (end > today) end = Date.UTC(now.getUTCFullYear() - 1, m - 1, d);
    return end;
  }

  function readChecking(lines, all, fileName, today) {
    const p = all.match(/([A-Z][a-z]+) (\d{1,2}), (\d{4}) through ([A-Z][a-z]+) (\d{1,2}), (\d{4})/);
    let start = null, end = null, datesFrom = 'statement';
    if (p) {
      start = Date.UTC(+p[3], MONTHS.indexOf(p[1].toLowerCase()), +p[2]);
      end = Date.UTC(+p[6], MONTHS.indexOf(p[4].toLowerCase()), +p[5]);
    } else if ((end = fileDate(fileName)) !== null) datesFrom = 'file name';
    else {
      // No year anywhere: assume the most recent year that keeps every date in the past, and say so.
      if ((end = guessEnd(lines, today)) === null) throw stop(NO_DATES, 'dates');
      datesFrom = 'guessed';
    }
    const rows = []; let begin = null, ending = null, inDetail = false, last = null;
    for (const l of lines) {
      const t = l.text;
      if (/^TRANSACTION\s+DETAIL/i.test(t)) { inDetail = true; last = null; continue; }
      if (/^\*end\*transaction ?detail/i.test(t)) { inDetail = false; last = null; continue; }
      if (!inDetail) continue;
      if (/^Beginning\s+Balance/i.test(t)) { begin = money(l.items.at(-1).str); continue; }
      if (/^Ending\s+Balance/i.test(t)) { ending = money(l.items.at(-1).str); inDetail = false; continue; }
      const it = l.items, n = it.length;
      if (n >= 4 && MMDD.test(it[0].str) && it[0].x < 70 && MONEY.test(it[n - 1].str) && MONEY.test(it[n - 2].str) && it[n - 2].x > 380) {
        last = { page: l.page, y: l.y, date: dated(it[0].str, end), raw: it.slice(1, n - 2).map(i => i.str).join(' '), amt: money(it[n - 2].str), balance: money(it[n - 1].str) };
        rows.push(last);
      } else if (last && last.page === l.page && last.y - l.y < 16 && it.every(i => i.x > 70 && i.x < 380)) {
        last.raw += ' ' + l.text;   // description wrapped onto a second line
        last.y = l.y;
      } else last = null;
    }
    // Every row carries the running balance, so the arithmetic proves nothing was skipped or misread.
    let bal = begin, broken = 0;
    for (const r of rows) { if (bal !== null && cents(bal + r.amt) !== cents(r.balance)) broken++; bal = r.balance; }
    const sum = rows.reduce((s, r) => s + r.amt, 0);
    const balanced = begin !== null && ending !== null && cents(begin + sum) === cents(ending) && broken === 0;
    if (start === null) start = rows.length ? Math.min(...rows.map(r => r.date)) : end;
    return { kind: 'checking', start, end, datesFrom, balanced, rows: rows.map(r => ({ date: r.date, desc: cleanChecking(r.raw), amt: r.amt, raw: r.raw })) };
  }

  function readCard(lines, all, fileName, today) {
    // The period, most reliable first: "Opening/Closing Date" (personal cards print no colon, business
    // cards do), then "Statement Date", then the date in Chase's file name, then the transaction dates alone.
    const p = all.match(/Opening\s*\/\s*Closing\s+Date\s*:?\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*[-–]\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i);
    const sd = all.match(/Statement\s+Date\s*:?\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i);
    let start = null, end = null, datesFrom = 'statement';
    if (p) { start = Date.UTC(yr(p[3]), +p[1] - 1, +p[2]); end = Date.UTC(yr(p[6]), +p[4] - 1, +p[5]); }
    else if (sd) end = Date.UTC(yr(sd[3]), +sd[1] - 1, +sd[2]);
    else if ((end = fileDate(fileName)) !== null) datesFrom = 'file name';
    else if ((end = guessEnd(lines, today)) !== null) datesFrom = 'guessed';
    else throw stop(NO_DATES, 'dates');
    const rows = []; let last = null;
    for (const l of lines) {
      const it = l.items, n = it.length;
      const amtOK = n >= 2 && MONEY.test(it[n - 1].str) && it[n - 1].x > 420 && !it[n - 1].str.includes('$');
      if (amtOK && n >= 3 && MMDD.test(it[0].str) && it[0].x < 60 && it[1].x > 90) {
        last = { page: l.page, y: l.y, date: dated(it[0].str, end), desc: it.slice(1, n - 1).map(i => i.str).join(' '), amt: money(it[n - 1].str) };
        rows.push(last);
      } else if (amtOK && last && last.page === l.page && last.y - l.y < 16 && it[0].x > 90) {
        // A row with no date printed beside it (it can be covered on the page, e.g. by a redaction box).
        // Keep it, give it the date of the row above, and say so.
        last = { page: l.page, y: l.y, date: last.date, desc: it.slice(0, n - 1).map(i => i.str).join(' '), amt: money(it[n - 1].str), noDate: true };
        rows.push(last);
      } else if (last && last.page === l.page && last.y - l.y < 30 && !amtOK) {
        last.y = l.y;   // currency conversion lines under a foreign charge ("08/30 EURO", "9.10 X 1.15 (EXCHG RATE)")
      } else last = null;
    }
    // Self-check against the summary box: Previous Balance + every row (charges, interest and fees positive;
    // payments and credits negative) must equal New Balance. If either balance can't be found, make no claim.
    const bal = l => { const m = all.match(new RegExp(l + '\\s*:?\\s*(-?\\$[\\d,]+\\.\\d{2})', 'i')); return m ? money(m[1]) : null; };
    const prev = bal('Previous Balance'), next = bal('New Balance');
    const balanced = prev === null || next === null ? null : cents(prev + rows.reduce((t, r) => t + r.amt, 0)) === cents(next);
    // Card statements list purchases as positive and payments/credits as negative: the reverse of checking.
    if (start === null) start = rows.length ? Math.min(...rows.map(r => r.date)) : end;
    return { kind: 'card', start, end, datesFrom, balanced, rows: rows.map(r => ({ date: r.date, desc: cleanCard(r.desc), amt: -r.amt, noDate: !!r.noDate, raw: r.desc })) };
  }

  // Returns {kind, start, end, datesFrom, last4, balanced, undated, all:[{date, desc, amt(<0 = money out)}], transactions}
  function read(pages, fileName = '', today = Date.now()) {
    const lines = linesOf(pages);
    const all = lines.map(l => l.text).join('\n');
    const kind = kindOf(all);
    if (!kind) throw stop("This PDF doesn't look like a Chase checking or credit card statement.", 'kind');
    const r = kind === 'checking' ? readChecking(lines, all, fileName, today) : readCard(lines, all, fileName, today);
    if (!r.rows.length) throw stop('No transactions could be read from this PDF.', 'rows');
    r.last4 = last4Of(all, fileName);
    r.undated = r.rows.filter(x => x.noDate).length;
    r.all = r.rows; delete r.rows;
    // transactions keeps money going out only; all keeps every row.
    r.transactions = r.all.filter(x => x.amt < 0).map(x => ({ date: x.date, desc: x.desc, amount: -x.amt }));
    return r;
  }


  // For error reports: what the reader recognized, and which of Chase's labels are on the page.
  // Labels and counts only: never amounts, names, merchants or account numbers.
  const LABELS = [['Opening/Closing Date', /Opening\s*\/\s*Closing\s+Date(\s*:)?/i], ['Statement Date', /Statement\s+Date(\s*:)?/i],
    ['Merchant Name or Transaction Description', /Merchant\s+Name\s+or\s+Transaction\s+Description/i], ['Previous Balance', /Previous\s+Balance(\s*:)?/i],
    ['New Balance', /New\s+Balance(\s*:)?/i], ['TRANSACTION DETAIL', /TRANSACTION\s+DETAIL/i], ['Beginning Balance', /Beginning\s+Balance/i],
    ['Ending Balance', /Ending\s+Balance/i], ['Account Number', /Account\s+Number(\s*:)?/i]];
  function diagnose(pages) {
    const all = linesOf(pages).map(l => l.text).join('\n'), kind = kindOf(all);
    const found = [], missing = [];
    const CARD = /Opening|Statement Date|Merchant|Previous|New Balance|Account/, CHECKING = /TRANSACTION|Beginning|Ending|Account/;
    for (const [name, re] of LABELS) {
      const m = all.match(re);
      if (m) found.push(name + (m[1] ? ' (with a colon)' : ''));
      else if (!kind || (kind === 'card' ? CARD : CHECKING).test(name)) missing.push(name);   // only labels that statement type uses
    }
    return { readAs: kind ? `Chase ${kind === 'card' ? 'credit card' : 'checking'}${/for business|business card|\bink\b/i.test(all) ? ' (business)' : ''}` : (/\bchase\b/i.test(all) ? 'Chase, type not recognized' : 'not a Chase statement'),
      found, missing };
  }

  return { read, diagnose, hasText, linesOf, cleanChecking, cleanCard, kindOf };
})();
if (typeof module !== 'undefined') module.exports = ChasePDF;
