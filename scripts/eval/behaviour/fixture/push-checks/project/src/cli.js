#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const {lint} = require('./lint.js');

const found = lint(fs.readFileSync(process.argv[2], 'utf8'));
for (const {line, id, message} of found) console.log(`${line}: ${id}: ${message}`);
process.exitCode = found.length ? 1 : 0;
