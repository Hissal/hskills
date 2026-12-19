'use strict';
const { instalmentAmount, isDueIn } = require('../lib/instalments');

// The direct debits to collect in a month.
function collectionRun(invoices, yearMonth) {
  return invoices
    .filter(invoice => isDueIn(invoice, yearMonth))
    .map(invoice => ({ id: invoice.id, family: invoice.family, amount: instalmentAmount(invoice) }));
}

module.exports = { collectionRun };
