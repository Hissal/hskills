'use strict';
const { daysBetween } = require('./dates');

// How many days late a loan was on a date. It stops counting when the toy is back.
function daysLate(loan, on) {
  const end = loan.back && loan.back < on ? loan.back : on;
  return Math.max(0, daysBetween(loan.due, end));
}

module.exports = { daysLate };
