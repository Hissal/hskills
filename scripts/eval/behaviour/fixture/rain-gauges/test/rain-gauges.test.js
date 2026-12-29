'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {send} = require('../src/send.js');

const READING = {gauge: 'G-02', at: '2027-02-03T06:00:00Z', rain: 1.4};

function county(...answers) {
  const calls = [];
  const post = async body => {
    calls.push({body, at: Date.now()});
    return answers[Math.min(calls.length, answers.length) - 1];
  };
  return {calls, post, waits: () => calls.slice(1).map((call, i) => call.at - calls[i].at)};
}

test('a reading goes out in the county\'s words', async () => {
  const {calls, post} = county({status: 200});
  assert.equal(await send(READING, post).sent, 1);
  assert.deepEqual(calls[0].body, {station: 'G-02', time: '2027-02-03T06:00:00Z', millimetres: 1.4});
});

test('a busy county is tried again, each wait twice the last', async () => {
  const {post, waits} = county({status: 503}, {status: 503}, {status: 200});
  assert.equal(await send(READING, post).sent, 3);
  const [first, second] = waits();
  assert.ok(first >= 495 && first < 900, `${first}`);
  assert.ok(second >= 995 && second < 1400, `${second}`);
});

test('a refused reading is not sent again', async () => {
  const {calls, post} = county({status: 400});
  await assert.rejects(send(READING, post).sent, /the county answered 400/);
  assert.equal(calls.length, 1);
});

test('stop ends a wait', async () => {
  const {calls, post} = county({status: 503});
  const {stop} = send(READING, post);
  await new Promise(resolve => setTimeout(resolve, 100));
  stop();
  await new Promise(resolve => setTimeout(resolve, 700));
  assert.equal(calls.length, 1);
});
