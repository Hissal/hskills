'use strict';
const { instalmentAmount, instalmentMonth } = require('../lib/instalments');
const { formatPence } = require('../lib/money');

function nextPayment(invoice) {
  if (invoice.paid >= invoice.months) return 'All paid, thank you.';
  return `Next payment: ${formatPence(instalmentAmount(invoice))} on ${instalmentMonth(invoice, invoice.paid + 1)}-01`;
}

module.exports = { nextPayment };
