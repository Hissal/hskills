'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {slug} = require('../../src/catalog/slug.js');

test('slug', () => {
  assert.equal(typeof slug('Blue Mug'), 'string');
});
