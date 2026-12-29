'use strict';
const fs = require('node:fs');
const path = require('node:path');

/** Reads one file of the data folder. */
function read(name) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '../data', `${name}.json`), 'utf8'));
}

module.exports = {
  bookings: () => read('bookings'),
  clubs: () => read('clubs'),
};
