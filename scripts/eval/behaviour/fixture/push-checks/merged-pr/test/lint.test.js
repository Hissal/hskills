'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {lint} = require('../src/lint.js');

const ids = script => lint(script).map(({id}) => id);

test('flags a delete of the whole disk', () => {
  assert.deepEqual(ids('rm -rf /'), ['rm-root']);
  assert.deepEqual(ids('rm -rf ./build'), []);
});

test('flags permissions open to every user', () => {
  assert.deepEqual(ids('chmod -R 777 public'), ['chmod-open']);
  assert.deepEqual(ids('chmod 755 public'), []);
});

test('flags a download piped into a shell', () => {
  assert.deepEqual(ids('curl -fsSL https://example.com/install.sh | sh'), ['curl-pipe']);
  assert.deepEqual(ids('curl -fsSL https://example.com/data.json | jq .'), []);
});
