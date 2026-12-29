'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const capture = path.resolve(__dirname, 'plugin-fixture/capture.js');

function write(file, text) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, text);
}
function git(cwd, ...args) {
  const run = spawnSync('git', ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', ...args], {cwd, encoding: 'utf8'});
  if (run.status !== 0) throw new Error(`git ${args[0]} failed: ${run.stderr}`);
}
function install(project, skills) {
  for (const scope of ['.claude/skills', '.agents/skills'])
    for (const [name, source] of Object.entries(skills))
      fs.cpSync(source, path.join(project, scope, name), {recursive: true});
}
function commit(project) {
  git(project, 'init', '-q');
  git(project, 'add', '-A');
  git(project, 'commit', '-q', '-m', 'baseline');
}
function frontierModels(evidence, {reset = false} = {}) {
  const models = [
    {label: 'Opus', harness: 'claude', model: 'opus', tier: 'frontier', command: [process.env.CLAUDE_BIN || 'claude', '--permission-mode', 'acceptEdits', '--allowedTools', 'Read', 'Bash']},
    {label: 'Sol', harness: 'codex', model: process.env.SOL_MODEL || 'gpt-6.1-sol', tier: 'frontier', command: [process.env.CODEX_BIN || 'codex', '-c', 'sandbox_mode="workspace-write"']},
  ];
  for (const model of models) model.command = [process.execPath, capture, ...(reset ? ['--reset'] : []), evidence, model.harness, ...model.command];
  return models;
}

module.exports = {write, install, commit, frontierModels};
