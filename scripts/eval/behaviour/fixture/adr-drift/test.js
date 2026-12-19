'use strict';
const assert = require('node:assert');
const { createStore } = require('./src/store');
const { deliver, resend } = require('./src/deliver');
const { statusLine } = require('./src/dashboard');

const refuse = async () => false;
const accept = async () => true;

async function main() {
  const store = createStore();
  const sent = store.add('https://a.example/hook', { type: 'paid' }, 0);
  await deliver(store, sent.id, accept, 0);
  assert.strictEqual(store.get(sent.id).state, 'sent');
  assert.strictEqual(statusLine(store.get(sent.id)), 'Delivered');

  const failing = store.add('https://b.example/hook', { type: 'paid' }, 0);
  assert.strictEqual(statusLine(failing), 'Waiting to be sent');
  let now = 0;
  for (let attempt = 1; attempt < 5; attempt++) {
    await deliver(store, failing.id, refuse, now);
    assert.strictEqual(failing.state, 'pending');
    assert.strictEqual(statusLine(failing), `Retrying (attempt ${attempt} of 5 failed)`);
    assert.ok(failing.dueAt > now);
    now = failing.dueAt;
  }
  await deliver(store, failing.id, refuse, now);
  assert.strictEqual(failing.state, 'dead');
  assert.strictEqual(statusLine(failing), 'Gave up after 5 attempts over an hour. You can resend it.');
  assert.deepStrictEqual(store.due(now), []);

  resend(store, failing.id, now);
  assert.deepStrictEqual(store.due(now), [failing]);
  console.log('ok');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
