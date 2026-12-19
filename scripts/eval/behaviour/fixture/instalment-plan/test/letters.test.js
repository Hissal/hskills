'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { paymentPlan, planLetter } = require('../src/letters/plan');
const { reminderLetter } = require('../src/letters/reminder');
const { receiptLetter } = require('../src/letters/receipt');
const { settlementAmount } = require('../src/letters/settlement');
const { reed, shah } = require('./invoices');

test('a plan lists one payment a month', () => {
  assert.deepStrictEqual(paymentPlan(reed).map(payment => payment.month), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.match(planLetter(reed), /^Payment plan for INV-1 \(Reed\), £240\.00\n1\. 2026-11-01 {2}£60\.00\n/);
});

test('the payments on a plan add up to the invoice', () => {
  const invoice = { id: 'INV-2', family: 'Okafor', total: 10000, months: 3, start: '2026-01', paid: 0 };
  assert.deepStrictEqual(paymentPlan(invoice).map(payment => payment.amount), [3333, 3333, 3334]);
});

test('a reminder names the next instalment', () => {
  assert.match(reminderLetter(reed), /Instalment 2 of 4 for INV-1 is £60\.00\.\nWe will collect it on 2026-12-01\./);
  assert.match(reminderLetter({ ...reed, paid: 4 }), /fully paid/);
});

test('a receipt names the latest instalment', () => {
  assert.match(receiptLetter(reed), /Thank you for £60\.00, collected on 2026-11-01\./);
  assert.match(receiptLetter(shah), /Nothing has been collected/);
});

test('a settlement clears the rest of the invoice', () => {
  assert.strictEqual(settlementAmount(reed), 18000);
});
