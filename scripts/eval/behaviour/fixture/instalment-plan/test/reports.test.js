'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { expectedIncome } = require('../src/reports/forecast');
const { cashflow } = require('../src/reports/cashflow');
const { outstandingByFamily } = require('../src/reports/families');
const { reed, shah } = require('./invoices');

test('the forecast adds up the month', () => {
  assert.strictEqual(expectedIncome([reed, shah], '2026-12'), 10500);
});

test('the cashflow lists every month', () => {
  assert.deepStrictEqual(cashflow([reed, shah]).map(row => row.amount), [6000, 10500, 10500, 6000]);
});

test('the families report adds up what is left', () => {
  assert.deepStrictEqual(outstandingByFamily([shah, reed]), [{ family: 'Reed', amount: 18000 }, { family: 'Shah', amount: 9000 }]);
});
