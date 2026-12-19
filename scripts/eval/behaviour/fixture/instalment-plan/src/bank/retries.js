'use strict';
const { instalmentAmount } = require('../lib/instalments');

// The returned debits to collect again.
function retryRun(invoices, failures) {
  return failures.map(failure => {
    const invoice = invoices.find(candidate => candidate.id === failure.invoice);
    return { id: invoice.id, number: failure.number, amount: instalmentAmount(invoice) };
  });
}

module.exports = { retryRun };
