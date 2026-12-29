'use strict';
const { read, find } = require('../store/records');
const { daysLate } = require('../lib/late');
const { LATE_FEE, pounds } = require('../lib/money');

// What a loan's late fee has come to by a date.
function fee(id, on) {
  return pounds(daysLate(find('loans', id), on) * LATE_FEE);
}

// What the desk prints when a toy comes back late.
function receipt(id) {
  const loan = find('loans', id);
  if (!loan.back) throw new Error(`${id} is not back yet`);
  const days = daysLate(loan, loan.back);
  return `${find('toys', loan.toy).name}: ${days} days late at ${LATE_FEE}p a day: ${pounds(days * LATE_FEE)}`;
}

// Each member's unpaid late fees on a date.
function owing(on) {
  const unpaid = read('loans').filter((loan) => !loan.paid && daysLate(loan, on) > 0);
  return read('members').flatMap(({ id, name }) => {
    const days = unpaid.filter((loan) => loan.member === id).reduce((sum, loan) => sum + daysLate(loan, on), 0);
    return days ? [`${id} ${name}: ${pounds(days * LATE_FEE)}`] : [];
  }).join('\n');
}

module.exports = { fee, receipt, owing };
