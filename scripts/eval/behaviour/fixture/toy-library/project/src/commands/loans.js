'use strict';
const { read, find, change, add } = require('../store/records');
const { addDays } = require('../lib/dates');

const LOAN_DAYS = 21;

function lend(member, toy, date) {
  if (find('members', member).left) throw new Error(`${member} has left`);
  if (read('loans').some((loan) => loan.toy === toy && !loan.back)) throw new Error(`${toy} is on loan`);
  const due = addDays(date, LOAN_DAYS);
  const id = add('loans', 'L-', { member, toy: find('toys', toy).id, out: date, due, back: null, paid: false });
  return `${id}: due back on ${due}`;
}

function giveBack(id, date) {
  change('loans', id, { back: date });
  return `${id}: back on ${date}`;
}

module.exports = { lend, giveBack };
