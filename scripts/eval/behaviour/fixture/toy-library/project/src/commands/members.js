'use strict';
const { read, find, change, add } = require('../store/records');

function join(name, phone, date) {
  const id = add('members', 'M-', { name, phone, joined: date, left: null });
  return `${name} is ${id}`;
}

function leave(id, date) {
  change('members', id, { left: date });
  return `${find('members', id).name} left on ${date}`;
}

function rejoin(id) {
  change('members', id, { left: null });
  return `${find('members', id).name} is a member again`;
}

function member(id) {
  const { name, phone, joined, left } = find('members', id);
  const loans = read('loans').filter((loan) => loan.member === id);
  return [
    `${id} ${name}, ${phone}, joined ${joined}${left ? `, left ${left}` : ''}`,
    ...loans.map((loan) => `${loan.id} ${find('toys', loan.toy).name}, due ${loan.due}, ${loan.back ? `back ${loan.back}` : 'not back'}`),
  ].join('\n');
}

module.exports = { join, leave, rejoin, member };
