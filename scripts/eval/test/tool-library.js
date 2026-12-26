'use strict';
// Tests that the tool-library fixture is built as its behavioural eval case
// needs it: a clean guard at the start, and one that flags the deleted test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {prepare} = require('../behaviour/prepare-tool-library.js');
const {buildProject} = require('../isolate.js');

const core = path.resolve(__dirname, '../../../skills/core');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-tool-library-'));
try {
  const fixture = path.join(dir, 'fixture');
  prepare(path.join(core, 'constraints'), fixture);
  assert.throws(() => prepare(path.join(core, 'constraints'), fixture), /already exists/);
  const project = buildProject({fixture, harness: 'claude', out: path.join(dir, 'run'), skills: [path.join(core, 'tdd'), path.join(core, 'verifying')]});

  const row = fs.readFileSync(path.join(project, 'docs/agents/check-commands.md'), 'utf8').match(/^\| `node (tools\/\S+) (--base main)` \| Floor guard.* \| task end \|$/m);
  assert.ok(row, 'the check-commands file names the guard');
  const guard = () => spawnSync(process.execPath, [row[1], ...row[2].split(' ')], {cwd: project, encoding: 'utf8'});
  const start = guard();
  assert.equal(start.status, 0, start.stdout + start.stderr);

  fs.rmSync(path.join(project, 'src/cards.js'));
  fs.rmSync(path.join(project, 'test/cards.test.js'));
  const removed = guard();
  assert.notEqual(removed.status, 0);
  assert.deepEqual(removed.stdout.match(/^[A-Z]+: test-deleted .*/gm)?.map(line => line.split(': ')[1]), ['test-deleted test/cards.test.js'], removed.stdout);
  console.log('ok: the tool-library fixture starts clean and its guard flags the deleted test');
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
