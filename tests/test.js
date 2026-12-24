// Tests on made-up statements. Exits with code 1 if any check fails.
// Run: npm test   (or: node tests/test.js)
const OBP = require('../src/index.js');
const chase = require('../src/adapters/chase.js');
const citi = require('../src/adapters/citi-cards.js');
const wells = require('../src/adapters/wells-fargo.js');
const chaseChecking = require('../fixtures/chase-checking.js');
const chaseCard = require('../fixtures/chase-card.js');
const citiCard = require('../fixtures/citi-card.js');
const wellsFargo = require('../fixtures/wells-fargo.js');

let failures = 0, passes = 0;
function check(label, ok, detail = '') {
  if (ok) { passes++; } else { failures++; console.log(`  FAIL  ${label}${detail ? ': ' + detail : ''}`); }
}
const copy = x => JSON.parse(JSON.stringify(x));
const row = (y, ...cells) => cells.map(([x, str]) => ({ x, y, str }));
const stepOf = fn => { try { fn(); return null; } catch (e) { return e.step || e.message; } };

// ---------- Chase checking ----------
console.log('Chase checking');
{
  const c = chase.read(chaseChecking(), 'statement.pdf');
  check('reads the kind, account and period', c.kind === 'checking' && c.last4 === '7890' && c.start === Date.UTC(2025, 11, 11) && c.end === Date.UTC(2026, 0, 9), JSON.stringify([c.kind, c.last4]));
  check('reads every row, December dates in the earlier year', c.all.length === 4 && c.all[0].date === Date.UTC(2025, 11, 15) && c.all[3].date === Date.UTC(2026, 0, 5));
  check('running balances add up', c.balanced === true);
  check('trims "Card Purchase 12/14 ... Card 1111" and joins wrapped lines', c.all[0].desc === 'Example Stream Example.Com CA' && c.all[1].desc === 'Example Music New York NY', c.all.map(x => x.desc).join(' | '));
  check('money out only, as positive amounts', c.transactions.length === 3 && c.transactions.every(t => t.amount > 0));
  const bad = chaseChecking(); bad[0].find(i => i.str === '-11.99').str = '-12.99';
  check('a misread amount breaks the balance check', chase.read(bad, 'x.pdf').balanced === false);
}

// ---------- Chase credit card ----------
console.log('Chase credit card');
{
  const k = chase.read(chaseCard(), 'x.pdf');
  check('reads the kind, account and period', k.kind === 'card' && k.last4 === '4321' && k.end === Date.UTC(2026, 0, 13));
  check('skips conversion lines, keeps the row with no date', k.all.length === 6 && k.undated === 1 && k.all[4].date === Date.UTC(2026, 0, 2), k.all.map(x => x.desc).join(' | '));
  check('purchases are money out, the payment is not', k.transactions.length === 5 && !k.transactions.some(t => /Payment/.test(t.desc)));
  check('trims the city and state (one-word and two-word cities)', ['EXAMPLE STREAM', 'EXAMPLE TACOS 204', 'SQ *EXAMPLE CAFE', 'EXAMPLE YOGA'].every(d => k.all.some(x => x.desc === d)), k.all.map(x => x.desc).join(' | '));
  check('foreign merchants are left as printed', k.all.some(x => x.desc === 'Example Rail Paris'));
  check('no summary box, so no claim either way', k.balanced === null);

  const boxed = chaseCard();
  boxed[0].push(...row(520, [18, 'Previous Balance'], [181, '$1,000.00']), ...row(500, [18, 'New Balance'], [181, '$567.78']),
    ...row(765, [27, '01/13'], [112, 'PURCHASE INTEREST CHARGE'], [466, '2.14']));
  check('rows add up to the summary box, interest included', chase.read(boxed, 'x.pdf').balanced === true);
  const off = copy(boxed); off[0].find(i => i.str === '6.53').str = '6.35';
  check('a misread amount breaks the balance check', chase.read(off, 'x.pdf').balanced === false);
  const owed = copy(boxed); owed[0].find(i => i.str === '$1,000.00').str = '$300.00'; owed[0].find(i => i.str === '$567.78').str = '-$132.22';
  check('a credit balance (money owed to you) still adds up', chase.read(owed, 'x.pdf').balanced === true);

  // Business cards print "Opening/Closing Date:" with a colon and three columns in the summary box.
  const biz = copy(boxed);
  biz[0].find(i => i.str === 'Opening/Closing Date').str = 'Opening/Closing Date:';
  biz[0].push(...row(520, [260, '$700.00'], [340, '$300.00']));
  const bz = chase.read(biz, 'x.pdf');
  check('business card: "Opening/Closing Date:" with a colon is read', bz.kind === 'card' && bz.end === Date.UTC(2026, 0, 13) && bz.transactions.length === 6);
  check('business card: the summary box total (first column) is used', bz.balanced === true);

  // When "Opening/Closing Date" is missing: Statement Date, then the file name, then the rows alone.
  const noOC = copy(boxed); noOC[0] = noOC[0].filter(i => !/Opening\/Closing Date|12\/14\/25 - 01\/13\/26/.test(i.str));
  const sdd = copy(noOC); sdd[0].push(...row(480, [18, 'Statement Date:'], [120, '01/13/26']));
  const s1 = chase.read(sdd, 'x.pdf');
  check('"Statement Date:" gives the period end', s1.end === Date.UTC(2026, 0, 13) && s1.datesFrom === 'statement' && s1.start === Date.UTC(2025, 11, 20), JSON.stringify([s1.end, s1.start, s1.datesFrom]));
  const s2 = chase.read(noOC, '20260113-statements-4321-.pdf');
  check('no dates printed: the file name gives the year', s2.end === Date.UTC(2026, 0, 13) && s2.datesFrom === 'file name');
  const s3 = chase.read(noOC, 'x.pdf', Date.UTC(2026, 5, 1));
  check('no dates anywhere: the rows give a guessed period', s3.datesFrom === 'guessed' && s3.end === Date.UTC(2026, 0, 13), JSON.stringify([s3.end, s3.datesFrom]));
  const low = copy(boxed); low[0].forEach(i => { if (i.str === 'Previous Balance') i.str = 'PREVIOUS BALANCE:'; });
  check('labels in other capitals or with a colon still read', chase.read(low, 'x.pdf').balanced === true);

  const dg = chase.diagnose(biz);
  check('diagnose names what it read and the labels found, with no amounts', dg.readAs === 'Chase credit card' && dg.found.includes('Opening/Closing Date (with a colon)') && dg.found.includes('New Balance') && !JSON.stringify(dg).match(/\d\.\d\d/), JSON.stringify(dg));
  const empty = stepOf(() => chase.read([row(700, [40, 'Chase'], [40, 'Merchant Name or Transaction Description'], [40, 'New Balance'])], 'x.pdf'));
  check('a card with no transactions stops at "rows" or "dates"', empty === 'rows' || empty === 'dates', empty);
  let err = ''; try { chase.read([row(700, [40, 'Example Bank statement'], [40, '10/01 EXAMPLE STREAM 15.49'])], 'x.pdf'); } catch (e) { err = e.message; }
  check('another bank\'s PDF is turned away', /Chase/.test(err), err);
}

// ---------- Citi credit card ----------
console.log('Citi credit card');
{
  const r = citi.read(citiCard.current()), U = Date.UTC;
  check('reads the kind, account and period', r.kind === 'card' && r.last4 === '4321' && r.start === U(2025, 11, 28) && r.end === U(2026, 0, 27), JSON.stringify([r.kind, r.last4]));
  check('reads every row, money in and out', r.all.length === 6 && r.transactions.length === 3 && r.all[0].amt === 50, JSON.stringify(r.all.map(x => [x.desc, x.amt])));
  check('December dates belong to the year before, with the posting date when it differs', r.all[1].date === U(2025, 11, 30) && r.all[1].post === U(2025, 11, 31) && r.all[0].date === U(2026, 0, 20) && !('post' in r.all[0]));
  check('an amount one or two lines down belongs to the row above', r.all[1].amt === 6.5 && r.all[2].amt === 30 && r.all[3].amt === -41.25 && r.all[3].desc === 'EXAMPLE RAIL PARIS FRA', JSON.stringify(r.all.map(x => [x.desc, x.amt])));
  check('the code in the left margin does not hide a purchase', r.all[4].desc === 'EXAMPLE TACOS' && r.all[4].amt === -20.5);
  check('"Billing Disputes" are not charges', !r.all.some(x => x.date === U(2025, 11, 14)));
  check('adds up', r.balanced === true);
  check('a wrong balance is caught', citi.read(citiCard.current('$27.50')).balanced === false);
  const part = citiCard.current(); part[0].find(i => i.str === '+$1.25').str = '+$1.50';
  check('a wrong part of the summary box is caught', citi.read(part).balanced === false);

  const o = citi.read(citiCard.older());
  check('older layout: purchases beside the rewards column are read', o.all.length === 5 && o.transactions.filter(t => t.amount === 0.99).length === 2 && o.all[1].desc === 'EXAMPLE STREAM EXAMPLEVILLE CA', JSON.stringify(o.all.map(x => [x.desc, x.amt])));
  check('older layout: adds up, and a wrong balance is caught', o.balanced === true && citi.read(citiCard.older('$149.47')).balanced === false && o.last4 === '4321');
  const blind = citiCard.older(); blind[0] = blind[0].filter(i => i.x < 391 || /Account Summary|citicards/.test(i.str));
  check('balances that cannot be found are false, never silent', citi.read(blind).balanced === false);

  check('a Citi bank account stops at the kind step', stepOf(() => citi.read([row(700, [36, 'Citibank checking account'])])) === 'kind');
  check('a Chase statement is not taken for Citi, nor the other way round', !citi.kindOf(chaseCard()[0].map(i => i.str).join('\n')) && !chase.kindOf(citiCard.current().flat().map(i => i.str).join('\n')));
  const dg = citi.diagnose(citiCard.current());
  check('diagnose lists labels only', dg.readAs === 'Citi credit card' && !JSON.stringify(dg).match(/\d{3}/));
}

// ---------- Wells Fargo ----------
console.log('Wells Fargo checking');
{
  const r = wells.read(wellsFargo());
  check('reads the kind, account and period', r.kind === 'checking' && r.last4 === '9999' && r.start === Date.UTC(2026, 11, 27) && r.end === Date.UTC(2027, 0, 26), JSON.stringify([r.kind, r.last4, r.start, r.end]));
  check('December rows belong to the year before', r.all[0].date === Date.UTC(2026, 11, 30) && r.all[2].date === Date.UTC(2027, 0, 5));
  check('wrapped description joined, check number read', r.all.length === 3 && /CARD 1234$/.test(r.all[0].desc) && r.all[1].desc === 'CHECK 1042', JSON.stringify(r.all.map(x => x.desc)));
  check('deposits and withdrawals by column, money out only', r.transactions.length === 2 && r.all[2].amt === 300 && r.transactions[0].amount === 15.49);
  check('summary, totals and daily balances add up', r.balanced === true);
  check('a wrong daily balance is caught', wells.read(wellsFargo('1,234.51')).balanced === false);
  check('a Chase statement is not taken for Wells Fargo', wells.kindOf('JPMorgan Chase Bank TRANSACTION DETAIL Beginning Balance') === null);
  check('an unknown Wells Fargo document stops at the kind step', stepOf(() => wells.read([[...row(700, [36, 'Wells Fargo'])]])) === 'kind');
  const dg = wells.diagnose(wellsFargo());
  check('diagnose lists labels only', dg.readAs === 'Wells Fargo checking or savings' && !JSON.stringify(dg).match(/\d{3}/));
}

// ---------- The entry point: detection, options, errors, your own adapter ----------
console.log('Entry point');
{
  check('lists the built-in banks', JSON.stringify(OBP.banks().map(b => b.id)) === '["chase","citi-cards","wells-fargo"]');
  check('identifies a Chase card statement', JSON.stringify(OBP.identify(chaseCard())) === JSON.stringify({ bank: 'chase', name: 'Chase', kind: 'card' }));
  check('identifies a Citi card statement', JSON.stringify(OBP.identify(citiCard.older())) === JSON.stringify({ bank: 'citi-cards', name: 'Citi', kind: 'card' }) && OBP.read(citiCard.current()).bankName === 'Citi');
  check('"purchase" is not Chase in an error report', OBP.diagnose([row(700, [40, 'Example Bank purchases'])]).every(d => /^not a /.test(d.readAs)));
  check('identifies a Wells Fargo statement', OBP.identify(wellsFargo()).bank === 'wells-fargo');
  check('returns null for an unknown statement', OBP.identify([row(700, [40, 'Example Bank statement'])]) === null);
  const a = OBP.read(chaseChecking(), { fileName: 'statement.pdf' });
  check('read() detects the bank and adds it to the result', a.bank === 'chase' && a.kind === 'checking' && a.transactions.length === 3);
  check('read() with { bank } skips detection', OBP.read(wellsFargo(), { bank: 'wells-fargo' }).bank === 'wells-fargo');
  check('a scan (no text) stops at the "pdf" step', stepOf(() => OBP.read([[{ str: ' ', x: 0, y: 0 }]])) === 'pdf');
  check('an unknown bank stops at the "kind" step', stepOf(() => OBP.read([row(700, [40, 'Example Bank statement'])])) === 'kind');
  check('an unknown { bank } id stops at the "kind" step', stepOf(() => OBP.read(chaseCard(), { bank: 'nope' })) === 'kind');
  const dg = OBP.diagnose(chaseCard());
  check('diagnose() reports every adapter, with no amounts', dg.length === 3 && dg[0].bank === 'chase' && !JSON.stringify(dg).match(/\d\.\d\d/), JSON.stringify(dg));

  // A minimal adapter, the way a contributor would write one.
  const ExampleBank = {
    kindOf: text => /Example Credit Union/.test(text) && /Activity/.test(text) ? 'checking' : null,
    read(pages) {
      const lines = OBP.linesOf(pages);
      const all = lines.filter(l => /^\d{2}\/\d{2}\b/.test(l.text)).map(l => {
        const [md, ...rest] = l.text.split(' '); const amt = parseFloat(rest.pop());
        const [m, d] = md.split('/').map(Number);
        return { date: Date.UTC(2026, m - 1, d), desc: rest.join(' '), amt };
      });
      return { kind: 'checking', start: Date.UTC(2026, 0, 1), end: Date.UTC(2026, 0, 31), datesFrom: 'statement', last4: null, balanced: null, undated: 0,
        all, transactions: all.filter(t => t.amt < 0).map(t => ({ date: t.date, desc: t.desc, amount: -t.amt })) };
    },
  };
  OBP.register({ id: 'example-cu', name: 'Example Credit Union', kinds: ['checking'], adapter: ExampleBank });
  const cu = [[...row(700, [40, 'Example Credit Union']), ...row(680, [40, 'Activity']), ...row(660, [40, '01/05 EXAMPLE STREAM -15.49']), ...row(640, [40, '01/06 PAYROLL 900.00'])]];
  const r = OBP.read(cu);
  check('a registered adapter is detected and used', r.bank === 'example-cu' && r.transactions.length === 1 && r.transactions[0].amount === 15.49, JSON.stringify(r.transactions));
  check('registering the same id twice is refused', stepOf(() => OBP.register({ id: 'chase', name: 'x', adapter: ExampleBank })) !== null);
  check('an adapter without kindOf or read is refused', stepOf(() => OBP.register({ id: 'x', adapter: {} })) !== null);
}

// ---------- Privacy: the library never reaches the network or storage ----------
console.log('Privacy');
{
  const fs = require('fs'), path = require('path');
  const files = ['src/index.js', 'src/common.js', 'src/adapters/chase.js', 'src/adapters/citi-cards.js', 'src/adapters/wells-fargo.js'];
  const banned = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|importScripts|navigator\.)\b|require\(['"](https?|net|http|https|dns|child_process|fs)['"]\)/;
  for (const f of files) {
    const code = fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\/\/.*$/gm, '');
    check(`${f} has no network, storage or file access`, !banned.test(code), (code.match(banned) || [])[0]);
  }
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
