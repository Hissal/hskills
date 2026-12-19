'use strict';
const { instalmentAmount } = require('../lib/instalments');
const { formatPence } = require('../lib/money');

function statement(invoice) {
  const paid = invoice.paid * instalmentAmount(invoice);
  return { total: invoice.total, paid, owed: invoice.total - paid };
}

function renderStatement(invoice) {
  const { total, paid, owed } = statement(invoice);
  return [
    `Statement for ${invoice.id} (${invoice.family})`,
    `Invoice  ${formatPence(total)}`,
    `Paid     ${formatPence(paid)} (${invoice.paid} of ${invoice.months} instalments)`,
    `Owed     ${formatPence(owed)}`,
  ].join('\n');
}

module.exports = { statement, renderStatement };
