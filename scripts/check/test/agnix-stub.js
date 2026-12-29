#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const PIN = require(path.join(__dirname, '..', '..', '..', 'package.json')).devDependencies.agnix;

function reply(args, stubJson) {
  const opt = JSON.parse(stubJson || '{}');
  const config = args[args.indexOf('--config') + 1];
  const refused =
    args.some((a) => /^--(fix|fix-safe|fix-unsafe|dry-run|show-fixes)$/.test(a)) ? 'autofix flag passed: ' + args.join(' ')
      : args[args.indexOf('--format') + 1] !== 'json' ? 'no --format json'
        : !args.includes('--config') || !fs.existsSync(config) ? 'no --config file'
          : null;
  if (refused) return { stdout: 'agnix-stub refused: ' + refused + '\n', status: 2 };
  if (opt.raw !== undefined) return { stdout: opt.raw + '\n', status: 1 };
  const diagnostics = opt.diagnostics || [];
  return {
    stdout: JSON.stringify({ version: opt.version || PIN, files_checked: 0, diagnostics, summary: {} }) + '\n',
    status: diagnostics.some((d) => d.level === 'error') ? 1 : 0,
  };
}

module.exports = { reply };

if (require.main === module) {
  const res = reply(process.argv.slice(2), process.env.AGNIX_STUB);
  process.stdout.write(res.stdout);
  process.exit(res.status);
}
