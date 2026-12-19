'use strict';
const { nextAttemptAt } = require('./schedule');

// Sends one due delivery and records the outcome. `send` resolves to true
// when the endpoint accepted the event.
async function deliver(store, id, send, now) {
  const { endpoint, event, attempts } = store.get(id);
  if (await send(endpoint, event)) return store.update(id, { state: 'sent', attempts: attempts + 1, dueAt: null });
  const dueAt = nextAttemptAt(attempts + 1, now);
  return store.update(id, { state: dueAt === null ? 'dead' : 'pending', attempts: attempts + 1, dueAt });
}

// Puts a dead delivery back in line, from the dashboard's resend button.
function resend(store, id, now) {
  if (store.get(id).state !== 'dead') throw new Error('Only a dead delivery can be resent.');
  return store.update(id, { state: 'pending', attempts: 0, dueAt: now });
}

module.exports = { deliver, resend };
