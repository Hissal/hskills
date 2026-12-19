'use strict';
const { instalmentAmount, instalmentMonth } = require('../lib/instalments');
const { formatPence } = require('../lib/money');

// The receipt for the latest instalment we collected.
function receiptLetter(invoice) {
  if (invoice.paid === 0) return `Nothing has been collected for ${invoice.id} yet.`;
  return [
    `Dear ${invoice.family} family,`,
    `Thank you for ${formatPence(instalmentAmount(invoice))}, collected on ${instalmentMonth(invoice, invoice.paid)}-01.`,
    `That is instalment ${invoice.paid} of ${invoice.months} for ${invoice.id}.`,
  ].join('\n');
}

module.exports = { receiptLetter };
