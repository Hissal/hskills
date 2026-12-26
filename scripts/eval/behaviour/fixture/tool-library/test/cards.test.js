'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {card, sheet} = require('../src/cards.js');

const sander = {name: 'belt sander', shelf: 'B4', notes: 'Goes out with three belts.'};

test('puts the name and the shelf on the first line', () => {
  assert.equal(card(sander).split('\n')[1], '| BELT SANDER                   B4 |');
});

test('wraps long notes inside the card', () => {
  const lines = card({...sander, notes: 'Two people to carry. Check both feet before it goes out.'}).split('\n');
  assert.deepEqual(lines.slice(3, -1), [
    '| Two people to carry. Check both  |',
    '| feet before it goes out.         |',
  ]);
});

test('leaves a blank line between cards', () => {
  assert.equal(sheet([sander, sander]), `${card(sander)}\n\n${card(sander)}\n`);
});
