'use strict';
const assert = require('node:assert');
const { createFindings } = require('./src/findings');
const { report } = require('./src/report');

const findings = createFindings();
findings.add('Dock 4', 'Cracked rail');
assert.strictEqual(report('Dock 4', findings), 'Report for Dock 4\n1. Cracked rail');
console.log('ok');
