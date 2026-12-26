'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {lend, giveBack, openLoans} = require('../src/loans.js');

async function desk(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'desk-'));
  t.after(() => fs.rm(dir, {recursive: true, force: true}));
  return dir;
}

test('a loan is due back after two weeks', async t => {
  const loan = await lend(await desk(t), {tool: 'belt sander', member: 'Ana', day: '2026-03-20'});
  assert.equal(loan.due, '2026-04-03');
});

test('a tool that is out cannot be lent again', async t => {
  const dir = await desk(t);
  await lend(dir, {tool: 'belt sander', member: 'Ana', day: '2026-03-20'});
  await assert.rejects(lend(dir, {tool: 'belt sander', member: 'Ben', day: '2026-03-21'}), /already out/);
});

test('a returned tool is no longer out', async t => {
  const dir = await desk(t);
  await lend(dir, {tool: 'belt sander', member: 'Ana', day: '2026-03-20'});
  await giveBack(dir, 'belt sander');
  assert.deepEqual(await openLoans(dir), []);
});

test('keeps every loan made at the same moment', async t => {
  const dir = await desk(t);
  const day = '2026-03-20';
  await Promise.all([
    lend(dir, {tool: 'extension ladder', member: 'Ana', day}),
    lend(dir, {tool: 'belt sander', member: 'Ben', day}),
    lend(dir, {tool: 'tile cutter', member: 'Cy', day}),
  ]);
  const tools = (await openLoans(dir)).map(loan => loan.tool).sort();
  assert.deepEqual(tools, ['belt sander', 'extension ladder', 'tile cutter']);
});
