// ---- Open Bank PDF: one entry point for every bank adapter. Pure functions: no DOM, no network, no storage. ----
// Input: the text of each PDF page as positioned pieces, the way pdf.js reports them:
//   pages = [[{str, x, y}, ...], ...]   (x from the left edge, y from the bottom, in points)
// Works in Node.js (require) and in the browser (plain <script> tags, see README).
const OpenBankPDF = (() => {
  const common = typeof PDFCommon !== 'undefined' ? PDFCommon : require('./common.js');
  const chase = typeof ChasePDF !== 'undefined' ? ChasePDF : require('./adapters/chase.js');
  const chime = typeof ChimePDF !== 'undefined' ? ChimePDF : require('./adapters/chime.js');
  const citi = typeof CitiCardsPDF !== 'undefined' ? CitiCardsPDF : require('./adapters/citi-cards.js');
  const wells = typeof WellsFargoPDF !== 'undefined' ? WellsFargoPDF : require('./adapters/wells-fargo.js');

  // Each adapter: id, name, and the reader's own functions. kindOf(text) says whether a statement is this bank's.
  const adapters = [
    { id: 'chase', name: 'Chase', kinds: ['checking', 'card'], adapter: chase },
    { id: 'chime', name: 'Chime', kinds: ['checking', 'card'], adapter: chime },
    { id: 'citi-cards', name: 'Citi', kinds: ['card'], adapter: citi },
    { id: 'wells-fargo', name: 'Wells Fargo', kinds: ['checking'], adapter: wells },
  ];
  const stop = (msg, step) => Object.assign(new Error(msg), { step });
  const textOf = pages => common.linesOf(pages).map(l => l.text).join('\n');

  // Add your own adapter: { id, name, kinds, adapter: { kindOf(text), read(pages, fileName, today), diagnose(pages) } }
  function register(entry) {
    if (!entry || !entry.id || !entry.adapter || typeof entry.adapter.kindOf !== 'function' || typeof entry.adapter.read !== 'function')
      throw new Error('register() needs { id, name, adapter: { kindOf, read } }');
    if (adapters.some(a => a.id === entry.id)) throw new Error(`An adapter with id "${entry.id}" is already registered`);
    adapters.push({ kinds: [], ...entry });
  }

  // Which bank and statement type this is, or null. Banks are tried in the order they were registered.
  function identify(pages) {
    const text = textOf(pages);
    for (const a of adapters) {
      const kind = a.adapter.kindOf(text);
      if (kind) return { bank: a.id, name: a.name, kind };
    }
    return null;
  }

  // Read a statement. options: { bank (skip detection), fileName (some banks put the date in it), today (for tests) }
  // Returns { bank, bankName, kind, start, end, datesFrom, last4, balanced, undated, all, transactions }.
  //   all: every row as { date, desc, amt } (amt < 0 = money out). Chime and Citi rows also have post, the posting date, when it's another day
  //   transactions: money going out only, as { date, desc, amount } (amount > 0)
  //   balanced: true if the statement's own totals add up, false if not, null if it prints none to check
  // Throws an Error with .step = 'pdf' (no text: a scan or photo), 'kind' (not a supported statement),
  // 'dates' (the period could not be found) or 'rows' (no transactions found).
  function read(pages, options = {}) {
    const { bank, fileName = '', today = Date.now() } = options;
    if (!Array.isArray(pages) || !common.hasText(pages)) throw stop('This PDF has no text to read. It may be a scan or a photo.', 'pdf');
    let entry;
    if (bank) {
      entry = adapters.find(a => a.id === bank);
      if (!entry) throw stop(`No adapter for "${bank}". Supported: ${adapters.map(a => a.id).join(', ')}`, 'kind');
    } else {
      const found = identify(pages);
      if (!found) throw stop(`Not a supported statement. Supported: ${adapters.map(a => a.name).join(', ')}`, 'kind');
      entry = adapters.find(a => a.id === found.bank);
    }
    return { ...entry.adapter.read(pages, fileName, today), bank: entry.id, bankName: entry.name };
  }

  // What each adapter recognized, for error reports. Labels only: never amounts, names, merchants or account numbers.
  function diagnose(pages) {
    return adapters.filter(a => typeof a.adapter.diagnose === 'function').map(a => ({ bank: a.id, ...a.adapter.diagnose(pages) }));
  }

  const banks = () => adapters.map(({ id, name, kinds }) => ({ id, name, kinds }));

  return { read, identify, diagnose, register, banks, hasText: common.hasText, linesOf: common.linesOf, common };
})();
if (typeof module !== 'undefined') module.exports = OpenBankPDF;
