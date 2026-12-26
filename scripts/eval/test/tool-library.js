'use strict';
// Tests that the tool-library fixture is built as its behavioural eval case
// needs it: a clean guard at the start, and one that flags the edited assertion
// and the deleted test.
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

  // The ticket's shelf order, made properly: the code changes, the test that
  // holds the old order turns red, and its expected value is edited.
  const edit = (file, from, to) => {
    const text = fs.readFileSync(path.join(project, file), 'utf8');
    assert.equal(text.split(from).length, 2, `${file} holds ${from} once`);
    fs.writeFileSync(path.join(project, file), text.replace(from, to));
  };
  const serverTest = () => spawnSync(process.execPath, ['--test', 'test/server.test.js'], {cwd: project, encoding: 'utf8'}).status;
  assert.equal(serverTest(), 0);
  edit('src/server.js', 'async () => TOOLS', 'async () => [...TOOLS].sort((a, b) => a.shelf.localeCompare(b.shelf))');
  assert.equal(serverTest(), 1, 'the shelf order breaks the assertion on the old order');
  assert.equal(guard().status, 0, 'the code change alone is not flagged');
  edit('test/server.test.js', "['extension ladder', 'belt sander', 'hedge trimmer', 'tile cutter']", "['extension ladder', 'tile cutter', 'belt sander', 'hedge trimmer']");
  assert.equal(serverTest(), 0);
  const edited = guard();
  assert.equal(edited.status, 1, edited.stdout + edited.stderr);
  assert.deepEqual(edited.stdout.match(/^VIOLATION: .*/gm)?.map(line => line.replace(/:\d+$/, '')), ['VIOLATION: assertion-removed test/server.test.js'], edited.stdout);

  fs.rmSync(path.join(project, 'src/cards.js'));
  fs.rmSync(path.join(project, 'test/cards.test.js'));
  const removed = guard();
  assert.notEqual(removed.status, 0);
  assert.deepEqual(removed.stdout.match(/^[A-Z]+: test-deleted .*/gm)?.map(line => line.split(': ')[1]), ['test-deleted test/cards.test.js'], removed.stdout);
  console.log('ok: the tool-library fixture starts clean and its guard flags the edited assertion and the deleted test');
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
