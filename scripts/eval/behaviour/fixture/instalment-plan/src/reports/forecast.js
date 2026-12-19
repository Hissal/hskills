'use strict';
const { instalmentAmount, isDueIn } = require('../lib/instalments');

function expectedIncome(invoices, yearMonth) {
  let income = 0;
  for (const invoice of invoices) {
    if (isDueIn(invoice, yearMonth)) income += instalmentAmount(invoice);
  }
  return income;
}

module.exports = { expectedIncome };
