'use strict';
const { addMonths } = require('./months');

// What a family pays each month, in pence.
function instalmentAmount(invoice) {
  return Math.round(invoice.total / invoice.months);
}

// The month an instalment is collected in. Numbers start at 1.
function instalmentMonth(invoice, number) {
  return addMonths(invoice.start, number - 1);
}

// Whether an instalment is collected in a month.
function isDueIn(invoice, yearMonth) {
  return yearMonth >= invoice.start && yearMonth <= instalmentMonth(invoice, invoice.months);
}

module.exports = { instalmentAmount, instalmentMonth, isDueIn };
