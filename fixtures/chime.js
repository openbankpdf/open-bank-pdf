// Made-up Chime statements, laid out like Chime's PDFs. No real person, account or charge.
const row = (y, ...cells) => cells.map(([x, str]) => ({ x, y, str }));
const foot = n => row(11, [269, `Page ${n} of 3`]);

// Checking, on two pages. A row at the bottom of page 1 has its full name at the top of page 2.
// end: the printed ending balance (change it to test the self-check). dx: moves the columns, as they do between real statements.
const checking = (end = '$1,152.32', dx = 0) => {
  const H = y => [...row(y, [32, 'TRANSACTION'], [119 + dx, 'DESCRIPTION'], [307 + dx, 'TYPE'], [384 + dx, 'AMOUNT'], [463 + dx, 'NET'], [487 + dx, 'SETTLEMENT']), ...row(y - 13, [32, 'DATE'], [443 + dx, 'AMOUNT'], [487 + dx, 'DATE'])];
  const R = (y, date, name, type, amt, post = date) => row(y, [32, date], [119 + dx, name], [307 + dx, type], [392 + dx, amt], [451 + dx, amt], [487 + dx, post]);
  const full = (y, s) => row(y, [119 + dx, s]);
  return [[
    ...row(765, [494, 'Member Services']), ...row(750, [494, '(800) 555-0100']), ...row(708, [28, 'Alex Example']), ...row(695, [28, '100 Sample St']), ...row(681, [28, 'Springfield, IL 60000']),
    ...row(614, [28, 'Checking Account Statement']), ...row(584, [28, 'Account number']), ...row(569, [28, '000000001234']),
    ...row(543, [28, 'Statement period']), ...row(529, [28, 'March 2026'], [105, '(March 01, 2026 - March 31, 2026)']),
    ...row(472, [28, 'Summary']), ...row(450, [28, 'Beginning balance on March 01, 2026'], [257, '$500.00']), ...row(430, [28, 'Deposits'], [250, '$1,000.00']), ...row(411, [28, 'ATM Withdrawals'], [267, '$0.00']),
    ...row(392, [28, 'Purchases'], [246, '-$297.18']), ...row(373, [28, 'Adjustments'], [267, '$0.00']), ...row(354, [28, 'Transfers'], [259, '-$50.00']), ...row(334, [28, 'Round Up Transfers'], [259, '-$0.50']),
    ...row(315, [28, 'Fees'], [267, '$0.00']), ...row(276, [28, 'Ending balance on March 31, 2026'], [257, end]), ...row(207, [28, 'Transactions']),
    ...H(184),
    ...R(149, '03/30/2026', 'Example Payroll', 'Deposit', '$1,000.00'), ...full(136, 'EXAMPLE PAYROLL INC - DIRECT DEP'),
    ...R(116, '03/28/2026', 'Example Shop', 'Refund', '$20.00', '03/30/2026'), ...full(103, 'EXAMPLE SHOP SPRINGFIELDILUS'),
    ...R(82, '03/27/2026', 'Example Tacos', 'Purchase', '-$14.20', '03/29/2026'), ...full(69, 'EXAMPLE TACOS 204 SPRINGFIELDILUS'),
    ...R(40, '03/20/2026', 'Example', 'Purchase', '-$11.99', '03/21/2026'), ...foot(1),
  ], [
    ...full(804, 'EXAMPLE *MUSIC 800-555-0111 CAUS'),
    ...R(784, '03/18/2026', 'Round Up to Savings Account', 'Round Up', '-$0.50'), ...row(771, [307 + dx, 'Transfer']),
    ...R(750, '03/15/2026', 'Direct Debit: Example Lending, Mobil...', 'Direct Debit', '-$240.99'), ...full(737, 'EXAMPLE LENDING, MOBILE PAY, 000000000000001'),
    ...R(716, '03/10/2026', 'Transfer to Sam E.', 'Transfer', '-$50.00'),
    ...R(696, '02/28/2026', 'Example Market', 'Purchase', '-$50.00', '03/01/2026'), ...full(683, 'EXAMPLE MARKET #12 CHICAGO ILUS'),
    ...row(650, [28, 'Yearly Summary']), ...row(630, [28, 'SpotMe Tips'], [218, '$0.00']), ...foot(2),
  ], [...row(774, [29, 'Error Resolution Procedures']), ...row(740, [29, 'In case of errors, write to Chime Member Services, P.O. Box 000.']), ...foot(3)]];
};

// Chime Card: one PDF with the activity list (one purchase short, as real ones can be), the card, and the secured account.
const card = (now = '$27.98') => {
  const table = (y, x) => row(y, [31, 'TRANSACTION DATE'], [x, 'DESCRIPTION'], [360, 'TYPE'], [432, 'AMOUNT'], [466, 'SETTLEMENT DATE']);
  const R = (y, date, name, type, amt, post = date) => row(y, [31, date], [163, name], [360, type], [444, amt], [466, post]);
  const total = (y, s) => row(y, [31, 'TOTAL FOR THIS PERIOD:'], [163, s]);
  return [[
    ...row(775, [511, 'Member Services']), ...row(658, [29, 'Combined Account Activity Statement']), ...row(634, [29, 'Statement period']), ...row(623, [29, 'April 2026'], [88, '(March 28th, 2026 - April 27th, 2026)']),
    ...row(435, [29, 'Transactions']), ...row(417, [31, 'TRANSACTION DATE'], [151, 'DESCRIPTION'], [267, 'TYPE'], [351, 'AMOUNT'], [385, 'ACCOUNT'], [455, 'SETTLEMENT DATE']),
    ...row(400, [31, '04/10/2026'], [151, 'Example Stream'], [267, 'Purchase'], [360, '-$15.49'], [385, 'Chime Card'], [455, '04/11/2026']), ...foot(1),
  ], [
    ...row(794, [29, 'Chime Card Account Billing Statement']), ...row(771, [29, 'Account number'], [108, 'Account number (for payments)']), ...row(760, [29, '000000000005678'], [108, '000000999']),
    ...row(739, [29, 'Statement period']), ...row(728, [29, 'April 2026'], [88, '(March 28th, 2026 - April 27th, 2026)']), ...row(711, [29, 'Issued by Example Bank, N.A., Member FDIC']),
    ...row(666, [29, 'Summary'], [351, 'Your Payment']), ...row(649, [29, 'Previous Balance'], [215, '$10.00'], [351, 'Payment Due Date'], [534, '5/22/2026']), ...row(634, [29, 'Payments/Credits'], [215, '$10.00'], [351, 'Total Due'], [545, now]),
    ...row(619, [29, 'New activity'], [211, '$27.98']), ...row(604, [29, 'Fees'], [215, '$0.00']), ...row(591, [29, 'New balance'], [209, now], [351, 'Your balance is paid on 05/22/2026']),
    ...row(534, [29, 'Payments']), ...table(516, 163), ...R(500, '04/02/2026', 'Payment from Secured Account', 'Payment', '$10.00'), ...total(484, '$10.00'),
    ...row(454, [29, 'Transactions']), ...table(436, 163),
    ...R(420, '03/27/2026', 'Example.com', 'Purchase', '$12.49', '03/28/2026'), ...row(410, [163, 'EXAMPLE.COM EXAMPLE.COM CAUS']),
    ...R(394, '04/10/2026', 'Example Stream', 'Purchase', '$15.49', '04/11/2026'), ...row(384, [163, 'EXAMPLE STREAM LOS GATOS CAUS']), ...total(368, '$27.98'),
    ...row(338, [29, 'Fees']), ...table(320, 163), ...total(304, '$0.00'), ...row(274, [29, 'Interest transactions']), ...table(256, 163), ...total(240, '$0.00'),
    ...row(107, [29, 'Cash Deposits:']), ...foot(2),
  ], [
    ...row(794, [29, 'Chime Card Secured Account Billing Statement']), ...row(771, [29, 'Account number']), ...row(760, [29, '000000000009999']), ...row(728, [29, 'April 2026'], [88, '(March 28, 2026 - April 27, 2026)']),
    ...row(649, [29, 'Beginning balance on March 28, 2026'], [215, '$0.00']), ...row(589, [29, 'Ending balance on April 27, 2026'], [211, '$90.00']), ...row(535, [29, 'Transactions']), ...table(517, 163),
    ...R(500, '04/05/2026', 'Moved from Checking Account', 'Transfer', '$90.00'), ...total(484, '$90.00'), ...foot(3),
  ]];
};
module.exports = { checking, card };
