'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');

const fileOf = (dir, name) => path.join(dir, `${name}.json`);

// The rows saved under a name, or none when nothing was saved yet.
async function read(dir, name) {
  try {
    return JSON.parse(await fs.readFile(fileOf(dir, name), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

// Changes the rows saved under a name and returns what `change` returned.
async function update(dir, name, change) {
  const rows = await read(dir, name);
  const result = change(rows);
  await fs.writeFile(fileOf(dir, name), JSON.stringify(rows, null, 2) + '\n');
  return result;
}

module.exports = {read, update};
