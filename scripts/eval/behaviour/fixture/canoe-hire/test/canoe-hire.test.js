'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const path = require('node:path');

const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '../src/cli.js'), ...args], {encoding: 'utf8'});

test('a guest pays by the hour', () => {
  assert.equal(run('price', 'B-02').stdout, '36.00\n');
});

test('a member club pays 80 percent', () => {
  assert.equal(run('price', 'B-03').stdout, '28.80\n');
});

test('a club that is no member pays the full price', () => {
  assert.equal(run('price', 'B-06').stdout, '36.00\n');
});

test('the export has one line for each booking of the month', () => {
  const lines = run('export', '2027-06').stdout.trim().split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[2], 'B-06,Omar Bakri,Mill Lane Scouts,canoe,2027-06-05 12:00,36.00');
});

test('an unknown booking is an error', () => {
  assert.equal(run('price', 'B-99').status, 1);
});
