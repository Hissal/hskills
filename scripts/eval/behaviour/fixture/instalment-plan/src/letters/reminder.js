'use strict';
const { instalmentAmount, instalmentMonth } = require('../lib/instalments');
const { formatPence } = require('../lib/money');

function reminderLetter(invoice) {
  if (invoice.paid >= invoice.months) return `${invoice.id} is fully paid. No reminder to send.`;
  const number = invoice.paid + 1;
  return [
    `Dear ${invoice.family} family,`,
    `Instalment ${number} of ${invoice.months} for ${invoice.id} is ${formatPence(instalmentAmount(invoice))}.`,
    `We will collect it on ${instalmentMonth(invoice, number)}-01.`,
  ].join('\n');
}

module.exports = { reminderLetter };
