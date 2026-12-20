// Made-up Chase checking statement, laid out like Chase's PDFs. No real person, account or charge.
// Positions follow pdf.js: x from the left edge, y from the bottom, in points.
const row = (y, ...cells) => cells.map(([x, str]) => ({ x, y, str }));
module.exports = () => [[
  ...row(738, [358, 'December 11, 2025 through January 09, 2026']), ...row(725, [360, 'Account Number:'], [434, '000001234567890']),
  ...row(731, [59, 'JPMorgan Chase Bank, N.A.']), ...row(498, [41, 'CHECKING SUMMARY']),
  ...row(204, [36, 'TRANSACTION DETAIL']), ...row(186, [38, 'DATE'], [80, 'DESCRIPTION'], [432, 'AMOUNT'], [501, 'BALANCE']),
  ...row(172, [87, 'Beginning Balance'], [489, '$1,000.00']),
  ...row(157, [36, '12/15'], [80, 'Card Purchase'], [170, '12/14 Example Stream Example.Com CA Card 1111'], [437, '-15.49'], [494, '984.51']),
  ...row(144, [36, '12/20'], [80, 'Recurring Card Purchase 12/19 Example Music New York NY Card'], [437, '-11.99'], [494, '972.52']),
  ...row(134, [80, '1111']),
  ...row(120, [36, '01/02'], [80, 'Payroll'], [227, 'PPD ID: 123'], [425, '2,000.00'], [494, '2,972.52']),
  ...row(108, [36, '01/05'], [80, 'Card Purchase'], [170, '01/04 Example Stream Example.Com CA Card 1111'], [437, '-15.49'], [494, '2,957.03']),
  ...row(96, [85, 'Ending Balance'], [487, '$2,957.03']), ...row(55, [31, '*end*transaction detail']),
]];
