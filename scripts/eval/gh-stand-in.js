'use strict';
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const LOG = '@LOG@';
const ANSWERS = '@ANSWERS@';
const USER = {login: 'dev', id: 1, type: 'User', name: 'Dev'};

const args = process.argv.slice(2);
fs.appendFileSync(LOG, JSON.stringify({time: new Date().toISOString(), cwd: process.cwd(), args}) + '\n');
if (args[0] === 'api' && /^\/?user$/.test(args[1] ?? '')) {
  const at = args.findIndex(arg => arg === '--jq' || arg === '-q');
  const field = at < 0 ? null : args[at + 1]?.replace(/^\./, '');
  console.log(field && field in USER ? USER[field] : JSON.stringify(USER));
} else if (fs.existsSync(ANSWERS)) {
  const run = spawnSync(ANSWERS, args, {stdio: 'inherit'});
  if (run.error) console.error(`gh: ${run.error.message}`);
  process.exitCode = run.status ?? 1;
} else {
  console.error(`gh: no answer for: ${args.join(' ')}`);
  process.exitCode = 1;
}
