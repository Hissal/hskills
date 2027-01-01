'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {parcels} = require('../../src/shipping/parcels.js');

test('parcels', () => {
  assert.ok(parcels(11, 5));
});
