'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const evalModels = require('../models.json');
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
function capturedModels(evidence, {reset = false} = {}) {
  const commands = {
    claude: [process.env.CLAUDE_BIN || 'claude', '--permission-mode', 'acceptEdits', '--allowedTools', 'Read', 'Bash'],
    codex: [process.env.CODEX_BIN || 'codex', '-c', 'sandbox_mode="workspace-write"'],
  };
  return evalModels.map(model => ({...model, command: [process.execPath, capture, ...(reset ? ['--reset'] : []), evidence, model.harness, ...commands[model.harness]]}));
}

module.exports = {write, install, commit, capturedModels};
