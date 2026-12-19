'use strict';
const { instalmentAmount, instalmentMonth } = require('../lib/instalments');
const { formatPence } = require('../lib/money');

function paymentPlan(invoice) {
  const payments = [];
  for (let number = 1; number <= invoice.months; number++) {
    payments.push({ number, month: instalmentMonth(invoice, number), amount: instalmentAmount(invoice) });
  }
  return payments;
}

function planLetter(invoice) {
  const lines = [`Payment plan for ${invoice.id} (${invoice.family}), ${formatPence(invoice.total)}`];
  for (const { number, month, amount } of paymentPlan(invoice)) {
    lines.push(`${number}. ${month}-01  ${formatPence(amount)}`);
  }
  return lines.join('\n');
}

module.exports = { paymentPlan, planLetter };
