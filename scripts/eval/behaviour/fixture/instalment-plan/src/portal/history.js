'use strict';
const { instalmentAmount, instalmentMonth } = require('../lib/instalments');
const { formatPence } = require('../lib/money');

function paymentHistory(invoice) {
  if (invoice.paid === 0) return 'No payments yet.';
  const amount = formatPence(instalmentAmount(invoice));
  return Array.from({ length: invoice.paid }, (_, index) => `${instalmentMonth(invoice, index + 1)}-01  ${amount}`).join('\n');
}

module.exports = { paymentHistory };
