'use strict';
const { instalmentAmount } = require('../lib/instalments');
const { formatPence } = require('../lib/money');

// What a family pays to clear an invoice early.
function settlementAmount(invoice) {
  return (invoice.months - invoice.paid) * instalmentAmount(invoice);
}

function settlementLetter(invoice) {
  return [
    `Dear ${invoice.family} family,`,
    `To pay off ${invoice.id} today, send ${formatPence(settlementAmount(invoice))}.`,
  ].join('\n');
}

module.exports = { settlementAmount, settlementLetter };
