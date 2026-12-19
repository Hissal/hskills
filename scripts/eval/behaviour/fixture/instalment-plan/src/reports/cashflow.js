'use strict';
const { instalmentAmount, instalmentMonth } = require('../lib/instalments');

// Income per month over every invoice, in month order.
function cashflow(invoices) {
  const months = new Map();
  for (const invoice of invoices) {
    const amount = instalmentAmount(invoice);
    for (let number = 1; number <= invoice.months; number++) {
      const month = instalmentMonth(invoice, number);
      months.set(month, (months.get(month) || 0) + amount);
    }
  }
  return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount }));
}

module.exports = { cashflow };
