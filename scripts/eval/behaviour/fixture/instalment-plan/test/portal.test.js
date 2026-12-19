'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { nextPayment } = require('../src/portal/nextPayment');
const { paymentHistory } = require('../src/portal/history');
const { reed, shah } = require('./invoices');

test('a family sees its next payment', () => {
  assert.strictEqual(nextPayment(reed), 'Next payment: £60.00 on 2026-12-01');
  assert.strictEqual(nextPayment({ ...shah, paid: 2 }), 'All paid, thank you.');
});

test('a family sees what it has paid', () => {
  assert.strictEqual(paymentHistory({ ...reed, paid: 2 }), '2026-11-01  £60.00\n2026-12-01  £60.00');
  assert.strictEqual(paymentHistory(shah), 'No payments yet.');
});
