'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {refundable} = require('../../src/returns/refundable.js');

test('refundable', () => {
  assert.equal(refundable({delivered: 10}, 40), true);
});
