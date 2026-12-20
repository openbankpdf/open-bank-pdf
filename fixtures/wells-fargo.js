// Made-up Wells Fargo checking statement, laid out like Wells Fargo's PDFs. No real person, account or charge.
// endBal: the printed end-of-day balance on the last row (change it to test the self-check).
const row = (y, ...cells) => cells.map(([x, str]) => ({ x, y, str }));
module.exports = (endBal = '1,224.51') => [[
  ...row(758, [36, 'January 26, 2027'], [134, 'Page 1 of 2']), ...row(684, [36, 'Wells Fargo Everyday Checking']),
  ...row(591, [356, 'Account number:'], [419, '0000009999']), ...row(588, [36, 'Statement period activity summary']),
  ...row(575, [65, 'Beginning balance on 12/27'], [290, '$1,000.00']), ...row(563, [65, 'Deposits/Additions'], [295, '300.00']),
  ...row(551, [65, 'Withdrawals/Subtractions'], [290, '- 75.49']), ...row(537, [65, 'Ending balance on 1/26'], [293, '$1,224.51']),
  ...row(426, [36, 'Transaction history']),
  ...row(406, [124, 'Check'], [404, 'Deposits/'], [458, 'Withdrawals/'], [525, 'Ending daily']),
  ...row(396, [63, 'Date'], [117, 'Number'], [150, 'Description'], [404, 'Additions'], [462, 'Subtractions'], [540, 'balance']),
  ...row(386, [62, '12/30'], [150, 'Purchase Authorized on 12/29 Example Stream'], [489, '15.49']),
  ...row(377, [150, 'S0000000000 Card 1234']),
  ...row(368, [62, '12/30'], [118, '1042'], [150, 'Check'], [485, '60.00'], [538, '924.51']),
  ...row(359, [62, '1/5'], [150, 'Mobile Deposit Ref Number :000000'], [406, '300.00'], [538, endBal]),
  ...row(344, [62, 'Totals'], [395, '$300.00'], [464, '$75.49']),
]];
