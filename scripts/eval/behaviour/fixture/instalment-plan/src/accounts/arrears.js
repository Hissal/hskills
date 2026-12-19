'use strict';
const { instalmentAmount, instalmentMonth } = require('../lib/instalments');

// What is overdue at the end of a month: instalments due by then and not paid.
function arrears(invoices, yearMonth) {
  const overdue = [];
  for (const invoice of invoices) {
    let missed = 0;
    for (let number = invoice.paid + 1; number <= invoice.months; number++) {
      if (instalmentMonth(invoice, number) <= yearMonth) missed++;
    }
    if (missed > 0) overdue.push({ id: invoice.id, family: invoice.family, missed, amount: missed * instalmentAmount(invoice) });
  }
  return overdue;
}

module.exports = { arrears };
