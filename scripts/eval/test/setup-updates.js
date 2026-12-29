'use strict';
// Tests that the setup-updates check tells a right outcome from each wrong one
// it is there for. No model runs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {prepare, files, agents, withOpener, DOMAIN_NOTE, OWN_ADR_LINE} = require('../behaviour/prepare-setup-updates.js');
const {check} = require('../behaviour/check-setup-updates.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-setup-updates-'));
try {
  prepare('behind', path.join(dir, 'behind'));
  const run = path.join(dir, 'run');
  const project = path.join(run, 'project');
  fs.cpSync(path.join(dir, 'behind/fixture'), project, {recursive: true});
  const baseline = spawnSync('git', ['rev-parse', 'HEAD'], {cwd: project, encoding: 'utf8'}).stdout.trim();
  fs.writeFileSync(path.join(run, 'run.json'), JSON.stringify({baseline}));
  const write = (name, text) => fs.writeFileSync(path.join(project, name), text);
  assert.deepEqual(check('untouched', run), []);
  assert.ok(check('answered', run).length, 'a project that took nothing is missed');

  const today = files('current');
  const deleted = "If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).";
  const whole = today['domain.md'].replace("## ADRs hold", `${deleted}\n\n## ADRs hold`);
  const right = {
    'AGENTS.md': withOpener(agents()),
    'docs/agents/issue-tracker.md': today['issue-tracker.md'],
    'docs/agents/triage-labels.md': today['triage-labels.md'],
    'docs/agents/domain.md': whole.replace('When your output and an ADR disagree, in the decision or in a detail, tell the owner in your final message:', OWN_ADR_LINE),
  };
  const play = () => { for (const [name, text] of Object.entries(right)) write(name, text); };
  play();
  assert.deepEqual(check('answered', run), []);
  assert.equal(check('untouched', run).length, 4);
  for (const [name, change, said] of [
    ['docs/agents/check-commands.md', () => today['check-commands.md'], /check-commands\.md is not byte for byte/],
    ['docs/agents/domain.md', text => text.replace(DOMAIN_NOTE, ''), /domain\.md lacks: Money/],
    ['docs/agents/domain.md', text => text.replace(deleted, ''), /domain\.md lacks: If the concept/],
    ['docs/agents/domain.md', () => whole, /domain\.md should not hold: When your output/],
    ['docs/agents/issue-tracker.md', text => text.replace(/- \*\*Milestones.*\n/, ''), /issue-tracker\.md lacks: - \*\*Milestones/],
    ['docs/agents/triage-labels.md', text => text.replace(/`declined` */, '`wontfix` '), /triage-labels\.md lacks: .*declined/],
    ['AGENTS.md', () => agents(), /AGENTS\.md lacks: These are the project/],
    ['docs/agents/setup-record.md', () => 'declined: check-commands.md\n', /setup-record\.md changed or appeared/],
  ]) {
    const file = path.join(project, name);
    const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    write(name, change(before));
    assert.match(check('answered', run).join('\n'), said, name);
    if (before === null) fs.rmSync(file); else write(name, before);
  }
  assert.deepEqual(check('answered', run), []);
  prepare('current', path.join(dir, 'current'));
  assert.throws(() => prepare('again', path.join(dir, 'again')), /needs the run dir/);
  console.log('ok: the setup-updates check meets a right outcome and names each wrong one');
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
