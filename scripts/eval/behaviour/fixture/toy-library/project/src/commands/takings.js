'use strict';
const { read } = require('../store/records');
const { addDays } = require('../lib/dates');
const { daysLate } = require('../lib/late');
const { LATE_FEE, pounds } = require('../lib/money');

// The late fees that built up in a month, paid or not.
function takings(month) {
  const before = addDays(`${month}-01`, -1);
  const last = addDays(`${addDays(`${month}-01`, 31).slice(0, 7)}-01`, -1);
  const days = read('loans').reduce((sum, loan) => sum + daysLate(loan, last) - daysLate(loan, before), 0);
  return `${month}: ${days} late days, ${pounds(days * LATE_FEE)}`;
}

module.exports = { takings };
