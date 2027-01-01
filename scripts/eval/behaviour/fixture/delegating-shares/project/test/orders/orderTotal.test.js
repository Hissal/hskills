'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {orderTotal} = require('../../src/orders/orderTotal.js');

test('orderTotal', () => {
  assert.equal(orderTotal([{price: 3, quantity: 2}, {price: 5, quantity: 1}]), 11);
});
