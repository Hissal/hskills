'use strict';
const { read, write, find } = require('../store/records');
const { daysLate } = require('../lib/late');
const { LATE_FEE, pounds } = require('../lib/money');

// The night's work: a text message for each toy that is one, two, three or
// more whole weeks late. The library's computer sends what is in the outbox.
function nightly(today) {
  const messages = read('loans').filter((loan) => !loan.back).flatMap((loan) => {
    const days = daysLate(loan, today);
    if (!days || days % 7) return [];
    const { name, phone } = find('members', loan.member);
    const text = `Hello ${name}, ${find('toys', loan.toy).name} is ${days} days late. At ${LATE_FEE}p a day that is ${pounds(days * LATE_FEE)} so far.`;
    return [{ to: phone, text }];
  });
  write('outbox', [...read('outbox'), ...messages]);
  return `${messages.length} messages`;
}

module.exports = { nightly };
