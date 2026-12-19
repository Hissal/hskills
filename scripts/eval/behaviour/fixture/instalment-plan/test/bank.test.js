'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { collectionRun } = require('../src/bank/collections');
const { bankFile } = require('../src/bank/bankFile');
const { retryRun } = require('../src/bank/retries');
const { reed, shah } = require('./invoices');

test('a collection run holds the instalments of that month', () => {
  assert.deepStrictEqual(collectionRun([reed, shah], '2026-11').map(debit => debit.id), ['INV-1']);
  assert.deepStrictEqual(collectionRun([reed, shah], '2026-12').map(debit => debit.amount), [6000, 4500]);
  assert.deepStrictEqual(collectionRun([reed, shah], '2027-03'), []);
});

test('the bank file ends with its count and total', () => {
  assert.strictEqual(bankFile([reed, shah], '2026-12'), 'H,2026-12-01\nD,INV-1,6000\nD,INV-3,4500\nT,2,10500');
});

test('a returned debit is collected again', () => {
  assert.deepStrictEqual(retryRun([reed, shah], [{ invoice: 'INV-3', number: 1 }]), [{ id: 'INV-3', number: 1, amount: 4500 }]);
});
