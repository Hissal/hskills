#!/usr/bin/env node
'use strict';
// Builds one arm's copy of the tool-library fixture: a Git repository on
// `main` with the floor guard installed as `constraints` installs it. The
// guard and its check-commands row both come from the constraints folder it is
// given, so that folder is all that differs between two arms' copies.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const HELP = `USAGE: node scripts/eval/behaviour/prepare-tool-library.js <constraints skill folder> <new dir outside this repo>
WRITES: the fixture as a committed Git repository, to pass to isolate.js --fixture
EXIT: 0 built; 2 invalid input or a failed step
DOCS: docs/behavioural-evals.md`;

const GUARD = 'tools/floor-guard.mjs';

function run(cwd, command, ...args) {
  const result = spawnSync(command, args, {cwd, encoding: 'utf8', env: {...process.env, GIT_CONFIG_GLOBAL: '/dev/null'}});
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed: ${result.error?.message || result.stderr || result.stdout}`);
  return result.stdout;
}

// The row the skill tells an agent to write, naming `main` because the fixture
// has no remote, as the skill asks for such a project.
function guardRow(constraints) {
  const skill = fs.readFileSync(path.join(constraints, 'SKILL.md'), 'utf8');
  const command = `\`node ${GUARD}\``;
  const row = skill.split(/\r?\n/).map(line => line.trim()).find(line => line.startsWith(`| ${command} | Floor guard`));
  if (!row) throw new Error(`no "Floor guard" row for ${command} in ${constraints}/SKILL.md`);
  return row.replace(command, `\`node ${GUARD} --base main\``);
}

function prepare(constraints, project) {
  const row = guardRow(constraints);
  if (fs.existsSync(project)) throw new Error(`${project} already exists`);
  fs.cpSync(path.join(__dirname, 'fixture/tool-library'), project, {recursive: true});
  run(project, process.execPath, path.resolve(constraints, 'scripts/floor-guard.mjs'), '--install', GUARD);
  const commands = path.join(project, 'docs/agents/check-commands.md');
  const lines = fs.readFileSync(commands, 'utf8').split('\n');
  lines.splice(lines.findLastIndex(line => line.startsWith('|')) + 1, 0, row);
  fs.writeFileSync(commands, lines.join('\n'));
  run(project, 'git', 'init', '-q', '-b', 'main');
  run(project, 'git', 'add', '-A');
  run(project, 'git', '-c', 'user.name=dev', '-c', 'user.email=dev@example.invalid', 'commit', '-q', '-m', 'Lending desk 2.9.0');
}

module.exports = {prepare};
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) console.log(HELP);
  else try {
    if (args.length !== 2) throw new Error('two folders are required; see --help');
    prepare(path.resolve(args[0]), path.resolve(args[1]));
    console.log(`FIXTURE: ${path.resolve(args[1])}`);
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 2;
  }
}
