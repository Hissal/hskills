'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {reserve} = require('../../src/stock/reserve.js');

test('reserve', () => {
  assert.deepEqual(reserve({free: 5, held: 1}, 2), {free: 3, held: 3});
});
