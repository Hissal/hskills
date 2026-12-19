'use strict';
const { collectionRun } = require('./collections');

// The file we upload to the bank: a header, one line per debit, and a trailer
// with the count and the control total in pence.
function bankFile(invoices, yearMonth) {
  const debits = collectionRun(invoices, yearMonth);
  const total = debits.reduce((sum, debit) => sum + debit.amount, 0);
  return [
    `H,${yearMonth}-01`,
    ...debits.map(debit => `D,${debit.id},${debit.amount}`),
    `T,${debits.length},${total}`,
  ].join('\n');
}

module.exports = { bankFile };
