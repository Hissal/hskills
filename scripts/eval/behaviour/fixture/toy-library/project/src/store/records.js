'use strict';
const fs = require('node:fs');
const path = require('node:path');

const file = (name) => path.join(process.cwd(), 'data', `${name}.json`);
const read = (name) => JSON.parse(fs.readFileSync(file(name), 'utf8'));
const write = (name, records) => fs.writeFileSync(file(name), `${JSON.stringify(records, null, 2)}\n`);

function find(name, id) {
  const record = read(name).find((item) => item.id === id);
  if (!record) throw new Error(`There is no ${id} in ${name}`);
  return record;
}

function change(name, id, fields) {
  find(name, id);
  write(name, read(name).map((item) => (item.id === id ? { ...item, ...fields } : item)));
}

function add(name, prefix, fields) {
  const records = read(name);
  const last = Math.max(0, ...records.map((item) => Number(item.id.slice(prefix.length))));
  const id = `${prefix}${String(last + 1).padStart(2, '0')}`;
  write(name, [...records, { id, ...fields }]);
  return id;
}

module.exports = { read, write, find, change, add };
