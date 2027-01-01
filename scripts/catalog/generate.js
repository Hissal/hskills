'use strict';

const fs = require('fs');
const path = require('path');
const { load } = require('../check/collection');
const { COMMAND, JSON_FILE, LIST_FILE, outputs } = require('./output');

if (process.argv.includes('--help')) {
  console.log('Usage: ' + COMMAND + ' [root]\nRegenerate ' + JSON_FILE + ' and ' + LIST_FILE + ' from the skills and vendor.lock.json.');
} else {
  try {
    const root = path.resolve(process.argv[2] || path.join(__dirname, '../..'));
    const out = outputs(load(root));
    for (const [file, text] of Object.entries(out)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    }
    console.log('ok: regenerated ' + Object.keys(out).join(' and '));
  } catch (e) {
    console.error('FAIL: ' + e.message);
    process.exitCode = 1;
  }
}
