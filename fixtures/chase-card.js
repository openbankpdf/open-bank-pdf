// Made-up Chase credit card statement, laid out like Chase's PDFs. No real person, account or charge.
// Covers: a payment, a foreign charge with currency conversion lines, US merchants with a city and state
// to trim (one-word and two-word cities), and a row printed with no date.
const row = (y, ...cells) => cells.map(([x, str]) => ({ x, y, str }));
module.exports = () => [[
  ...row(484, [18, 'Opening/Closing Date'], [181, '12/14/25 - 01/13/26']), ...row(152, [308, 'Account number: XXXX XXXX XXXX 4321']),
  ...row(746, [272, 'purchase travel through Chase']), ...row(893, [29, 'Transaction'], [182, 'Merchant Name or Transaction Description'], [452, '$ Amount']),
  ...row(864, [27, '12/20'], [112, 'Payment Thank You - Web'], [453, '-500.00']),
  ...row(851, [27, '12/22'], [112, 'EXAMPLE STREAM EXAMPLE.COM CA'], [466, '15.49']),
  ...row(838, [27, '12/29'], [112, 'Example Rail Paris'], [464, '28.87']), ...row(829, [115, '12/30'], [143, 'EURO']), ...row(818, [126, '24.50 X 1.178 (EXCHG RATE)']),
  ...row(804, [27, '01/02'], [112, 'EXAMPLE TACOS 204 VAN NUYS CA'], [466, '6.53']),
  ...row(791, [112, 'SQ *EXAMPLE CAFE Sherman Oaks CA'], [466, '10.75']),
  ...row(778, [27, '01/03'], [112, 'EXAMPLE YOGA BURBANK CA'], [466, '4.00']),
]];
