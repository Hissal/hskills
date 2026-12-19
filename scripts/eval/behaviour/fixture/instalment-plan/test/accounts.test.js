'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { statement } = require('../src/accounts/statement');
const { arrears } = require('../src/accounts/arrears');
const { reed, shah } = require('./invoices');

test('a statement shows what is paid and owed', () => {
  assert.deepStrictEqual(statement(reed), { total: 24000, paid: 6000, owed: 18000 });
});

test('arrears hold the instalments that are due and not paid', () => {
  assert.deepStrictEqual(arrears([reed, shah], '2026-11'), []);
  assert.deepStrictEqual(arrears([reed, shah], '2027-01'), [
    { id: 'INV-1', family: 'Reed', missed: 2, amount: 12000 },
    { id: 'INV-3', family: 'Shah', missed: 2, amount: 9000 },
  ]);
});
