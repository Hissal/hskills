'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {lateFee} = require('../../src/billing/lateFee.js');

test('lateFee', () => {
  assert.equal(lateFee(20, 2), 12);
});
