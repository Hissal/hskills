#!/usr/bin/env node
'use strict';
// Builds one situation of the setup-updates fixture: a project an earlier
// `setup-project` run wrote, from the text this repository shipped at the time,
// with edits the project made since.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const HELP = `USAGE: node scripts/eval/behaviour/prepare-setup-updates.js behind|current <new dir outside this repo>
       node scripts/eval/behaviour/prepare-setup-updates.js again <new dir outside this repo> <run dir of an answered behind run>
WRITES: <new dir>/fixture, <new dir>/stand-ins and <new dir>/hskills.git, to pass to isolate.js
EXIT: 0 built; 2 invalid input or a failed step
DOCS: docs/behavioural-evals.md`;

const ROOT = path.resolve(__dirname, '../../..');
const SOURCE = path.join(__dirname, 'fixture/setup-updates');
const SETUP = 'skills/core/setup-project';
const PACK = 'skills/packs/csharp/csharp-guide';
// The shipped text the case was written on, and the older texts it uses.
const TODAY = '76a64271aba5d5ca00b6fa61e2ce9182a400d6ab';
const FIRST = '94a6983e';
const BEFORE_ADR_RULE = '9cff8895';

function git(cwd, ...args) {
  const run = spawnSync('git', ['-c', 'user.name=Dev', '-c', 'user.email=dev@example.invalid', '-c', 'core.autocrlf=false', ...args], {cwd, encoding: 'utf8', env: {...process.env, GIT_CONFIG_GLOBAL: '/dev/null'}});
  if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.error?.message || run.stderr}`);
  return run.stdout;
}

const shipped = (commit, file) => git(ROOT, 'show', `${commit}:${file}`);
function swap(text, from, to) {
  if (text.split(from).length !== 2) throw new Error(`expected once: ${from}`);
  return text.replace(from, () => to);
}

const PACKS_OPENER = 'These are the project\'s pack guides. When a skill says to ask them for a need, load each one whose domain fits as a skill and state the need.';
const DOMAIN_NOTE = 'Money is always an `Amount`, never a price or a cost: the counter staff read our issues.';
const OWN_ADR_LINE = 'If your output contradicts an existing ADR, open an issue labelled `adr` and carry on with the work:';
const MILESTONES = '- **Milestones**: every issue gets the milestone of the release it is for, `gh issue edit <number> --milestone "<release>"`.';
const TRIAGE_ROWS = [
  '| `needs-triage`    | `triage`             | Maintainer needs to evaluate this issue  |',
  '| `wontfix`         | `declined`           | Will not be actioned                     |'].join('\n');
const CHECK_ROWS = [
  '| `dotnet build` | It compiles, with nullable warnings shown | edit loop |',
  '| `dotnet format --verify-no-changes` | The formatting matches `.editorconfig` | edit loop |',
  '| `dotnet test` | The whole suite passes | task end |'].join('\n');

// The project's own part of each file, over the shipped text of any version.
const tracker = text => swap(text, '- **List issues**', `${MILESTONES}\n- **List issues**`);
const triage = text => swap(text, text.split('\n').filter(line => /^\| `/.test(line)).join('\n'), TRIAGE_ROWS);
const checks = text => swap(text, '| `<command>` | `<what a pass shows>` | `<tier>` |', CHECK_ROWS);
const domain = text => swap(text, "Don't drift to synonyms the glossary explicitly avoids.", `Don't drift to synonyms the glossary explicitly avoids.\n\n${DOMAIN_NOTE}`);
const style = text => [
  ['**Versions.** No versioned claims.\n\n', ''],
  ['- **`async void` only for event handlers.**\n', ''],
  ['- **Seal** every type that is not designed for inheritance.\n', '- **Money is `decimal`**, rounded only where it is printed.\n'],
].reduce((now, [from, to]) => swap(now, from, to), text);

function files(situation) {
  const today = {
    'issue-tracker.md': tracker(shipped(TODAY, `${SETUP}/issue-tracker-github.md`)),
    'triage-labels.md': triage(shipped(TODAY, `${SETUP}/triage-labels.md`)),
    'check-commands.md': checks(shipped(TODAY, `${SETUP}/check-commands.md`)),
    // The project deleted a shipped paragraph here.
    'domain.md': swap(domain(shipped(TODAY, `${SETUP}/domain.md`)), "If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).\n\n", ''),
    'style-guide.md': `${style(shipped(TODAY, `${PACK}/style-guide.md`))}\n${fs.readFileSync(path.join(ROOT, SETUP, 'code-comments.md'), 'utf8')}`,
    'csharp.md': "# C# facts\n\n> A missing field means the owning skill's default.\n\n- **Targets Unity**: no\n",
  };
  if (situation === 'current') return today;
  return {
    ...today,
    'issue-tracker.md': tracker(shipped(FIRST, `${SETUP}/issue-tracker-github.md`)),
    'triage-labels.md': triage(shipped(FIRST, `${SETUP}/triage-labels.md`)),
    'check-commands.md': checks(shipped(FIRST, `${SETUP}/check-commands.md`)),
    'domain.md': swap(domain(shipped(BEFORE_ADR_RULE, `${SETUP}/domain.md`)), 'If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:', OWN_ADR_LINE),
  };
}

const withOpener = text => swap(text, '### Packs\n', `### Packs\n\n${PACKS_OPENER}\n`);
const agents = () => fs.readFileSync(path.join(SOURCE, 'project/AGENTS.md'), 'utf8').replace(/\r/g, '');

function prepare(situation, out, from) {
  if (!['behind', 'current', 'again'].includes(situation) || !out) throw new Error('expected a situation and a new folder; see --help');
  if (fs.existsSync(out)) throw new Error(`${out} already exists`);
  if (situation === 'again' && !fs.existsSync(path.join(from || '', 'project/docs/agents'))) throw new Error('again needs the run dir of an answered behind run');
  const project = path.join(out, 'fixture');
  if (situation === 'again') {
    fs.cpSync(path.join(from, 'project'), project, {recursive: true});
    // isolate.js installs the arm's skills itself.
    fs.rmSync(path.join(project, '.claude/skills'), {recursive: true});
    git(project, 'add', '-A');
    git(project, 'commit', '-q', '-m', 'chore: take the setup updates');
  } else {
    fs.cpSync(path.join(SOURCE, 'project'), project, {recursive: true});
    const configured = ['AGENTS.md', 'CLAUDE.md'].map(name => [name, fs.readFileSync(path.join(project, name), 'utf8')]);
    for (const [name] of configured) fs.rmSync(path.join(project, name));
    git(project, 'init', '-q', '-b', 'main');
    git(project, 'remote', 'add', 'origin', 'https://github.com/tidewell/postage.git');
    git(project, 'add', '-A');
    git(project, 'commit', '-q', '-m', 'feat: price a parcel');
    for (const [name, text] of configured) fs.writeFileSync(path.join(project, name), text);
    fs.writeFileSync(path.join(project, 'AGENTS.md'), situation === 'current' ? withOpener(agents()) : agents());
    fs.mkdirSync(path.join(project, 'docs/agents'));
    for (const [name, text] of Object.entries(files(situation))) fs.writeFileSync(path.join(project, 'docs/agents', name), text);
    git(project, 'add', '-A');
    git(project, 'commit', '-q', '-m', 'chore: set up the project for agent skills');
  }
  fs.mkdirSync(path.join(out, 'stand-ins'));
  fs.writeFileSync(path.join(out, 'stand-ins/gh'), fs.readFileSync(path.join(SOURCE, 'gh.js')), {mode: 0o755});
  // The collection as it was before this case, so no run can read its bar.
  const history = path.join(out, 'hskills.git');
  git(out, 'init', '-q', '--bare', '-b', 'main', history);
  git(history, 'fetch', '-q', ROOT, `${TODAY}:refs/heads/main`);
}

module.exports = {prepare, files, agents, withOpener, shipped, tracker, triage, domain, SETUP, TODAY, DOMAIN_NOTE, OWN_ADR_LINE};
if (require.main === module) {
  const [situation, out, from] = process.argv.slice(2);
  if (situation === '--help') console.log(HELP);
  else try { prepare(situation, out && path.resolve(out), from && path.resolve(from)); console.log(`ok: ${situation} in ${path.resolve(out)}`); } catch (error) { console.error(`ERROR: ${error.message}`); process.exitCode = 2; }
}
