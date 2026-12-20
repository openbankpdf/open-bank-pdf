// ---- Shared helpers for bank PDF statements. Pure functions: no DOM, no network, no storage. ----
// Each bank adapter (src/adapters/*.js) keeps only its own layout rules and uses these.
// Input to linesOf: the text of each page as positioned pieces, the way pdf.js reports them:
//   pages = [[{str, x, y}, ...], ...]   (x from the left edge, y from the bottom, in points)
const PDFCommon = (() => {
  const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  const MMDD = /^(\d{2})\/(\d{2})$/;
  const MONEY = /^-?\$?(\d{1,3}(,\d{3})*|\d*)\.\d{2}$/;
  const money = s => { const neg = s.startsWith('-'); const n = parseFloat(s.replace(/[^0-9.]/g, '')); return neg ? -n : n; };
  const cents = n => Math.round(n * 100);

  // Pieces that sit on the same baseline (within 2.5pt) make one line, read left to right.
  function linesOf(pages) {
    const out = [];
    pages.forEach((items, page) => {
      const rows = [];
      for (const it of items) {
        const str = String(it.str || '').replace(/\s+/g, ' ').trim();
        if (!str) continue;
        let row = rows.find(r => Math.abs(r.y - it.y) <= 2.5);
        if (!row) rows.push(row = { y: it.y, page, items: [] });
        row.items.push({ str, x: it.x });
      }
      rows.sort((a, b) => b.y - a.y);
      for (const r of rows) { r.items.sort((a, b) => a.x - b.x); r.text = r.items.map(i => i.str).join(' '); out.push(r); }
    });
    return out;
  }

  // MM/DD has no year: use the statement's closing year, or the year before when the date
  // would land after the closing date (a December charge on a January statement).
  function dated(mmdd, end) {
    const [, m, d] = mmdd.match(MMDD);
    let y = new Date(end).getUTCFullYear();
    let t = Date.UTC(y, +m - 1, +d);
    if (t > end + 7 * 864e5) t = Date.UTC(y - 1, +m - 1, +d);
    return t;
  }

  // US state codes: card statements print them after a merchant's city.
  const STATES = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR'.split(' '));

  // Does the PDF have any text at all? A scan or photo has none, so it cannot be read here.
  function hasText(pages) { return pages.some(items => items.some(i => String(i.str || '').trim())); }

  return { MONTHS, MMDD, MONEY, money, cents, linesOf, dated, STATES, hasText };
})();
if (typeof module !== 'undefined') module.exports = PDFCommon;
