'use strict';
const store = require('./store.js');

const LOAN_DAYS = 14;

function dueDay(day) {
  const due = new Date(`${day}T00:00:00Z`);
  due.setUTCDate(due.getUTCDate() + LOAN_DAYS);
  return due.toISOString().slice(0, 10);
}

function lend(dir, {tool, member, day}) {
  return store.update(dir, 'loans', loans => {
    if (loans.some(loan => loan.tool === tool && !loan.returned)) throw new Error(`${tool} is already out`);
    const loan = {tool, member, due: dueDay(day), returned: false};
    loans.push(loan);
    return loan;
  });
}

function giveBack(dir, tool) {
  return store.update(dir, 'loans', loans => {
    const loan = loans.find(entry => entry.tool === tool && !entry.returned);
    if (!loan) throw new Error(`${tool} is not out`);
    loan.returned = true;
    return loan;
  });
}

async function openLoans(dir) {
  return (await store.read(dir, 'loans')).filter(loan => !loan.returned);
}

module.exports = {lend, giveBack, openLoans};
