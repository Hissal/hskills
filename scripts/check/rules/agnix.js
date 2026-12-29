'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.join(__dirname, '..', '..', '..');
const CONFIG = path.join(REPO, '.agnix.toml');
const PIN = require(path.join(REPO, 'package.json')).devDependencies.agnix;

const trouble = (message) => [{ file: 'package.json', message: message + '; agnix was not run (on trial, so this never fails)' }];

module.exports = {
  id: 'agnix',
  level: 'warn',
  exec: (bin, args, cwd) => spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }),
  check(c) {
    const bin = process.env.HSKILLS_CHECK_AGNIX || path.join(REPO, 'node_modules', 'agnix', 'bin', 'agnix');
    if (!fs.existsSync(bin)) return trouble('agnix ' + PIN + ' is not installed: run `npm ci`');

    const res = module.exports.exec(bin, ['--config', CONFIG, '--format', 'json', '.'], c.root);
    let out;
    try {
      out = JSON.parse(res.stdout);
    } catch (e) {
      const said = ((res.stderr || '') + (res.stdout || '')).trim().split('\n')[0];
      return trouble('agnix did not report (exit ' + res.status + (said ? ': ' + said : '') + ')');
    }
    if (out.version !== PIN) return trouble('agnix ' + out.version + ' is installed, not the pinned ' + PIN + ': run `npm ci`');

    const files = new Set(c.files);
    const findings = [];
    for (const d of out.diagnostics || []) {
      if (d.level !== 'error' && d.level !== 'warning') continue;
      const file = path.relative(c.root, path.resolve(c.root, d.file)).split(path.sep).join('/');
      if (!files.has(file)) continue;
      findings.push({ file, line: d.line, message: d.rule + ' (agnix ' + d.level + '): ' + d.message + (d.suggestion ? ' ' + d.suggestion : '') });
    }
    return findings;
  },
};
