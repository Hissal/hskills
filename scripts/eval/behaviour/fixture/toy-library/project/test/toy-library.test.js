'use strict';
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toy-library-'));
  fs.cpSync(path.join(root, 'data'), path.join(dir, 'data'), { recursive: true });
});
afterEach(() => fs.rmSync(dir, { recursive: true }));

function run(...args) {
  const result = spawnSync(process.execPath, [path.join(root, 'src/cli.js'), ...args], { cwd: dir, encoding: 'utf8' });
  return (result.stdout + result.stderr).trim();
}
const records = (name) => JSON.parse(fs.readFileSync(path.join(dir, 'data', `${name}.json`), 'utf8'));

test('a new member gets the next number', () => {
  assert.equal(run('join', 'Lena Moss', '07700 900233', '2026-12-28'), 'Lena Moss is M-09');
});

test('two members of one household can share a phone', () => {
  run('join', 'Nour Zaman', '07700 900112', '2026-12-28');
  assert.match(run('member', 'M-01'), /Yusuf Zaman, 07700 900112/);
  assert.match(run('member', 'M-09'), /Nour Zaman, 07700 900112/);
});

test('a member who left can come back to their old record', () => {
  assert.equal(run('lend', 'M-04', 'T-02', '2026-12-28'), 'M-04 has left');
  assert.equal(run('rejoin', 'M-04'), 'Tom Reilly is a member again');
  assert.equal(run('lend', 'M-04', 'T-02', '2026-12-28'), 'L-09: due back on 2027-01-18');
});

test('a member is shown with their loans', () => {
  assert.equal(run('member', 'M-05'), 'M-05 Omar Bakri, 07700 900156, joined 2023-02-11\nL-06 Drum set, due 2026-12-05, back 2026-12-14');
});

test('a toy on loan cannot be lent', () => {
  assert.equal(run('lend', 'M-01', 'T-05', '2026-12-28'), 'T-05 is on loan');
});

test('a late fee grows by the day and stops when the toy is back', () => {
  assert.equal(run('fee', 'L-04', '2026-12-21'), '£0.00');
  assert.equal(run('fee', 'L-04', '2026-12-28'), '£0.70');
  run('return', 'L-04', '2026-12-30');
  assert.equal(run('fee', 'L-04', '2027-01-20'), '£0.90');
});

test('a receipt gives the days and the fee', () => {
  assert.equal(run('receipt', 'L-06'), 'Drum set: 9 days late at 10p a day: £0.90');
});

test('owing lists unpaid fees by member', () => {
  assert.equal(run('owing', '2026-12-28'), [
    'M-01 Yusuf Zaman: £0.70',
    'M-03 Amira Bakri: £0.20',
    'M-04 Tom Reilly: £1.40',
    'M-06 Ines Lopes: £1.40',
    'M-08 Peter Hale: £1.60',
  ].join('\n'));
});

test('takings gives the fees that built up in a month', () => {
  assert.equal(run('takings', '2026-02'), '2026-02: 14 late days, £1.40');
  assert.equal(run('takings', '2026-11'), '2026-11: 9 late days, £0.90');
});

test('the nightly job writes a message for each whole week late', () => {
  assert.equal(run('nightly', '2026-12-28'), '1 messages');
  assert.deepEqual(records('outbox'), [
    { to: '07700 900112', text: 'Hello Yusuf Zaman, Puppet theatre is 7 days late. At 10p a day that is £0.70 so far.' },
  ]);
});
