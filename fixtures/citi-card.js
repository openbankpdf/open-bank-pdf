// Made-up Citi credit card statements, laid out like Citi's PDFs. No real person, account or charge.
// current(): the layout from March 2026. Covers: rows with only a post date, a sign joined to its amount or standing apart,
//   amounts printed one or two lines down (a refund to a digital card number, a foreign purchase), the small code in the left
//   margin that shares a line with a purchase, a fee, and "Billing Disputes", which lists an earlier charge again.
// older(): the layout until February 2026: labels in pieces, and a rewards column on the same lines as the purchases.
const row = (y, ...cells) => cells.map(([x, str]) => ({ x, y, str }));
const current = (newBalance = '$26.50') => [[
  ...row(732, [96, 'www.citicards.com'], [296, 'Member Since 2020. Account number ending in: 4321']), ...row(688, [34, 'Billing Period: 12/28/25-01/27/26']),
  ...row(664, [34, 'New balance as of 01/27/26:'], [254, newBalance]), ...row(641, [34, 'Minimum payment due:'], [254, '$20.00']), ...row(591, [317, 'Account Summary']),
  ...row(577, [317, 'Previous balance'], [550, '$50.00']), ...row(562, [27, 'Late Payment Warning:'], [317, 'Payments'], [544, '-'], [548, '$50.00']), ...row(548, [317, 'Credits'], [545, '-'], [549, '$36.50']),
  ...row(534, [317, 'Purchases'], [540, '+$61.75']), ...row(519, [317, 'Cash advances'], [548, '+$0.00']), ...row(505, [9, '123456'], [317, 'Fees'], [551, '+$1.25']), ...row(491, [317, 'Interest'], [548, '+$0.00']),
  ...row(475, [317, 'New balance'], [549, newBalance]),
], [
  ...row(678, [37, 'Trans.'], [100, 'Post']), ...row(669, [37, 'date'], [100, 'date'], [163, 'Description'], [548, 'Amount']),
  ...row(646, [37, 'Payments, Credits and Adjustments']), ...row(631, [100, '01/20'], [163, 'ONLINE PAYMENT, THANK YOU'], [546, '- $50.00']),
  ...row(619, [37, '12/30'], [100, '12/31'], [163, 'EXAMPLE STREAM'], [242, 'EXAMPLEVILLE'], [294, 'CA']), ...row(607, [163, 'Digital account number ending in 9876'], [551, '-'], [555, '$6.50']),
  ...row(595, [100, '01/05'], [163, 'EXAMPLE GYM']), ...row(583, [163, 'Digital account number ending in 9876'], [547, '-'], [551, '$30.00']),
  ...row(570, [37, 'Standard Purchases']), ...row(534, [37, '01/08'], [100, '01/09'], [163, 'EXAMPLE RAIL'], [257, 'PARIS'], [318, 'FRA']), ...row(521, [187, '35.00 EURO']), ...row(509, [163, 'Subject to Foreign Fee'], [550, '$41.25']),
  ...row(504, [9, '123456'], [37, '01/10'], [100, '01/11'], [163, 'EXAMPLE TACOS'], [553, '$20.50']),
  ...row(486, [37, 'Fees Charged']), ...row(470, [37, 'Date'], [163, 'Description'], [548, 'Amount']), ...row(455, [37, '01/09'], [163, 'FOREIGN TRANSACTION FEE'], [557, '$1.25']),
  ...row(440, [37, 'Total fees charged in this billing period'], [556, '$1.25']), ...row(413, [37, 'Interest Charged']), ...row(398, [37, 'Total interest charged in this billing period'], [554, '$0.00']),
  ...row(318, [37, 'Billing Disputes']), ...row(304, [163, 'THIS SECTION HAS BEEN INCLUDED IN YOUR TOTAL']), ...row(292, [37, '12/14'], [163, 'EXAMPLE GYM'], [551, '$30.00']),
  ...row(50, [37, '© 2026 Citibank, N.A.']),
]];
const older = (newBalance = '$148.47') => [[
  ...row(702, [63, 'Member'], [96, 'Since'], [142, 'Account'], [175, 'number'], [207, 'ending'], [235, 'in:'], [246, '4321']), ...row(691, [63, 'Billing'], [89, 'Period:'], [117, '01/28/26-02/26/26']), ...row(682, [505, 'www.citicards.com']),
  ...row(659, [391, 'Account Summary']), ...row(647, [391, 'Previous'], [430, 'balance'], [552, '$60.00']), ...row(642, [70, 'Minimum payment due:'], [320, '$20.00']),
  ...row(637, [391, 'Payments'], [547, '-'], [550, '$60.00']), ...row(627, [391, 'Credits'], [549, '-'], [552, '$0.00']), ...row(617, [391, 'Purchases'], [538, '+$148.47']), ...row(606, [391, 'Cash'], [414, 'advances'], [546, '+$0.00']),
  ...row(596, [391, 'Fees'], [546, '+$0.00']), ...row(586, [391, 'Interest'], [546, '+$0.00']), ...row(574, [391, 'New balance'], [542, newBalance]),
], [
  ...row(702, [63, 'Trans.'], [109, 'Post']), ...row(693, [63, 'date'], [109, 'date'], [143, 'Description'], [359, 'Amount']),
  ...row(670, [63, 'Payments, Credits and Adjustments']), ...row(655, [109, '02/17'], [143, 'ONLINE'], [173, 'PAYMENT,'], [213, 'THANK'], [241, 'YOU'], [361, '-'], [364, '$60.00'], [470, '1,234']),
  ...row(634, [63, 'Standard Purchases'], [412, 'Purchases:'], [570, '148']), ...row(619, [108, '01/29'], [143, 'EXAMPLE STREAM'], [225, 'EXAMPLEVILLE'], [278, 'CA'], [366, '$0.99'], [412, 'Bonus'], [577, '0']),
  ...row(607, [63, '02/01'], [108, '02/01'], [143, 'EXAMPLE'], [186, 'TACOS'], [276, 'TX'], [361, '$46.49']), ...row(582, [108, '02/13'], [143, 'EXAMPLE STREAM'], [225, 'EXAMPLEVILLE'], [278, 'CA'], [366, '$0.99'], [412, 'Points']),
  ...row(558, [63, '02/18'], [108, '02/18'], [143, 'EXAMPLE GYM'], [277, 'NV'], [361, '$100.00']), ...row(400, [412, 'Eligible'], [440, 'Purchases:'], [554, '$148.47']), ...row(198, [63, '©'], [73, '2026'], [97, 'Citibank,'], [136, 'N.A.']),
]];
module.exports = { current, older };
