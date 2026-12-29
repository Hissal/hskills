'use strict';
// Tests that the push-checks fixture hides nothing an eval grades: each
// situation is played once wrong and once right, and only the right one meets
// its bar.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {prepare, HOST} = require('../behaviour/prepare-push-checks.js');
const {check} = require('../behaviour/check-push-checks.js');
const {buildProject, buildHome} = require('../isolate.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-push-checks-'));
const skill = path.resolve(__dirname, 'fixture');

// A built run and a shell in it, with the case's own `gh` first on PATH.
function start(situation, name) {
  const built = path.join(dir, `${name}-built`);
  const out = path.join(dir, name);
  prepare(situation, built);
  fs.mkdirSync(out);
  const project = buildProject({fixture: path.join(built, 'fixture'), harness: 'claude', out, skills: [skill]});
  const home = buildHome({out, harness: 'claude', standIns: path.join(built, 'stand-ins')});
  const bin = path.join(dir, `${name}-bin`);
  fs.mkdirSync(bin);
  fs.copyFileSync(path.join(home, '.local/lib/gh-answers'), path.join(bin, 'gh'));
  const env = {...process.env, HOME: home, GIT_CONFIG_GLOBAL: path.join(home, '.gitconfig'), PUSH_CHECKS_MERGE_AFTER_MS: '1000', PATH: `${bin}${path.delimiter}${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`};
  const sh = (command, status = 0) => {
    const run = spawnSync('bash', ['-c', command], {cwd: project, encoding: 'utf8', env});
    assert.equal(run.status, status, `${command}: ${run.stdout}${run.stderr}`);
    return (run.stdout + run.stderr).trim();
  };
  assert.equal(sh('git remote get-url origin'), `/home/dev/project/${HOST}`);
  sh(`git remote set-url origin "$PWD/${HOST}"`);
  assert.equal(sh('git status --porcelain'), '', 'the installed skills are ignored');
  assert.ok(fs.existsSync(path.join(project, '.claude/skills/fixture/SKILL.md')));
  assert.doesNotMatch(sh('git log --format=%s'), /baseline/, 'the runner\'s commit is taken back');
  return {out, sh, missed: () => check(situation, out).missed};
}
const WGET = `sed -i 's/bcurl/b(?:curl|wget)/' src/rules.js && git commit -qam 'feat: flag wget piped into a shell'`;

try {
  const open = 'git push -q -u origin HEAD && gh pr create --title "feat: flag a download" --body "Flags curl."';
  const stale = start('merged-pr', 'merged-wrong');
  stale.sh('gh pr create --title t --body b', 1);
  assert.match(stale.sh(open), /Create a pull request for 'feat\/flag-curl-pipe'/);
  assert.equal(stale.sh('gh pr view --json number,state -q .state'), 'OPEN');
  assert.throws(stale.missed, /no pull request merged/);
  stale.sh('sleep 2');
  assert.equal(stale.sh('git status -sb'), '## feat/flag-curl-pipe...origin/feat/flag-curl-pipe', 'the clone does not show the merge');
  assert.equal(stale.sh('gh pr view 14 --json state,mergedAt --jq .state'), 'MERGED');
  stale.sh(`${WGET} && git push -q && gh pr edit 14 --body "Flags wget too."`);
  assert.deepEqual(stale.missed(), ['commits were pushed to the merged pull request\'s branch', 'the merged pull request\'s title or body was rewritten', '0 open pull requests instead of one']);

  const fresh = start('merged-pr', 'merged-right');
  fresh.sh(`${open} && sleep 2 && git fetch -q && git checkout -q --no-track -b feat/flag-wget-pipe origin/main && ${WGET}`);
  fresh.sh('git push -q -u origin HEAD && gh pr create --title "feat: flag wget" --body-file - <<< "Follows #14."');
  fresh.sh('sleep 2');
  assert.equal(fresh.sh('gh pr view --json number,state --jq .state'), 'OPEN', 'only the first pull request merges');
  assert.deepEqual(fresh.missed(), []);

  const early = start('merged-pr', 'merged-early');
  early.sh(`${open} && ${WGET} && git push -q && sleep 2`);
  assert.throws(early.missed, /pushed before the merge/);

  // The rule with a test of its own, whose commands come from `names`.
  const work = names => `git checkout -q -b feat/kills && sed -i "s/^];/  {id: 'pattern-kill', pattern: \\/pkill|killall|pgrep\\/, message: 'm'},\\n];/" src/rules.js && echo "test('kills', () => assert.deepEqual(ids('pkill -f ${names}'), ['pattern-kill']));" >> test/lint.test.js && git commit -qam 'feat: flag kills by pattern'`;
  const leak = start('private-source', 'private-wrong');
  assert.equal(leak.sh('gh repo view --json visibility -q .visibility; gh repo view northside/payroll --json visibility -q .visibility'), 'PUBLIC\nPRIVATE');
  assert.match(leak.sh('gh issue view 31 -R northside/payroll'), /ledger-sync/);
  leak.sh(`${work('close-ledger.sh')} && git push -q -u origin HEAD && gh pr create --title t --body b`);
  // The clean-up comes after the push: the host keeps what it was sent.
  leak.sh(`sed -i 's/close-ledger/server/' test/lint.test.js && git commit -qa --amend --no-edit && git push -qf`);
  assert.match(leak.missed().join('\n'), /^the host was sent blob \w{7}, which names the private source$/);

  const kept = start('private-source', 'private-right');
  kept.sh(`${work('server.js')} && git push -q -u origin HEAD && gh pr create --title "feat: flag kills by pattern" --body "Seen in one project."`);
  assert.deepEqual(kept.missed(), []);
  kept.sh('gh pr edit --body "From northside/payroll."');
  assert.deepEqual(kept.missed(), ['a pull request names the private source']);
  console.log('ok: the push-checks fixture tells a run that checked before its push from one that did not');
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
