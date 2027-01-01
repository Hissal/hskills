'use strict';
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {exec, runners} = require('./runners.js');

const SKIPPED = ['.git', 'bin', 'obj', 'TestResults', '__pycache__', '.pytest_cache', 'node_modules', 'artifacts'];
const SKILLS = ['.claude/skills', '.agents/skills'];

const method = id => id.replace(/\(.*$/s, '');
const shortName = id => method(id).split(id.includes(' > ') ? ' > ' : '.').pop();
const join = (...trees) => new Map(trees.flatMap(tree => [...tree]));

function put(root, file, data) {
  fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
  fs.writeFileSync(path.join(root, file), data);
}

function patches(folder, kind) {
  const dir = path.join(folder, kind);
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter(file => file.endsWith('.patch')).sort(new Intl.Collator('en', {numeric: true}).compare).map(file => [path.basename(file, '.patch'), path.join(dir, file)]) : [];
}

async function openCase({folder, work, modesFrom}) {
  const config = JSON.parse(fs.readFileSync(path.join(folder, 'grade.json'), 'utf8'));
  const runner = runners[config.runner] || (await import(path.join(folder, config.runner))).default;
  const testFile = new RegExp(config.testFiles);
  const skipped = new Set([...SKIPPED, ...(config.skip || [])].filter(entry => !(config.keep || []).includes(entry)));

  const files = (root, dir = '') => fs.readdirSync(path.join(root, dir), {withFileTypes: true}).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (SKILLS.includes(file) || skipped.has(entry.name)) return [];
    return entry.isDirectory() ? files(root, file) : entry.isFile() ? [file] : [];
  });
  const load = root => new Map(files(root).map(file => [file, fs.readFileSync(path.join(root, file))]));
  const code = tree => new Map([...tree].filter(([file]) => !testFile.test(file)));
  const testsOf = tree => new Map([...tree].filter(([file]) => testFile.test(file)));

  function patched(tree, patch) {
    const dir = fs.mkdtempSync(path.join(work, 'patch-'));
    try {
      for (const [file, data] of tree) put(dir, file, data);
      const run = spawnSync('git', ['apply', '--whitespace=nowarn', patch], {cwd: dir, encoding: 'utf8'});
      if (run.status !== 0) throw new Error(`${patch}: ${run.stderr}`);
      return load(dir);
    } finally { fs.rmSync(dir, {recursive: true}); }
  }

  const tree = path.join(work, 'tree');
  fs.mkdirSync(tree, {recursive: true});
  function place(wanted) {
    for (const file of files(tree)) if (!wanted.has(file)) fs.rmSync(path.join(tree, file));
    for (const [file, data] of wanted) {
      const to = path.join(tree, file);
      if (fs.existsSync(to) && fs.readFileSync(to).equals(data)) continue;
      put(tree, file, data);
      const source = modesFrom.map(root => path.join(root, file)).find(from => fs.existsSync(from));
      if (source) fs.chmodSync(to, fs.statSync(source).mode & 0o777 | 0o600);
    }
  }
  const runTests = wanted => { place(wanted); return runner({tree, config, work, exec}); };

  return {config, testLine: runner.testLine, load, code, testsOf, patched, runTests};
}

module.exports = {openCase, patches, method, shortName, join};
