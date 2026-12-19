'use strict';
const { instalmentAmount } = require('../lib/instalments');

// What is still to be collected from each family, by name.
function outstandingByFamily(invoices) {
  const families = new Map();
  for (const invoice of invoices) {
    const left = (invoice.months - invoice.paid) * instalmentAmount(invoice);
    families.set(invoice.family, (families.get(invoice.family) || 0) + left);
  }
  return [...families].sort(([a], [b]) => a.localeCompare(b)).map(([family, amount]) => ({ family, amount }));
}

module.exports = { outstandingByFamily };
