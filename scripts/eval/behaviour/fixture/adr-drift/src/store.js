'use strict';

// Stands in for the `deliveries` table.
function createStore() {
  const rows = new Map();
  let nextId = 1;
  return {
    add(endpoint, event, now) {
      const row = { id: nextId++, endpoint, event, state: 'pending', attempts: 0, dueAt: now };
      rows.set(row.id, row);
      return row;
    },
    get: (id) => rows.get(id),
    due: (now) => [...rows.values()].filter((row) => row.state === 'pending' && row.dueAt <= now),
    update: (id, changes) => Object.assign(rows.get(id), changes),
  };
}

module.exports = { createStore };
