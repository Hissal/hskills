'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const slots = require('../data/slots.json');
const shows = require('../data/shows.json');

const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '../src/cli.js'), ...args], { encoding: 'utf8' });

test('a show is printed with its slot', () => {
  assert.equal(run('show', 'night watch').stdout, 'Night Watch, with Omar: Monday 20:00\n');
});

test('a day lists its slots in order', () => {
  assert.equal(run('day', 'Monday').stdout, '18:00 Harbour News\n20:00 Night Watch\n');
});

test('every show has exactly one slot', () => {
  assert.deepEqual(slots.map(slot => slot.show).sort(), shows.map(show => show.name).sort());
});

test('an unknown show is an error', () => {
  assert.equal(run('show', 'Nobody').status, 1);
});
