#!/usr/bin/env node
'use strict';
const {spawn, spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {parse, need, caseFolder, readJson, main} = require('./case-library.js');

const HELP = `USAGE: node scripts/eval/prove-grader.js <case> --cases <case library> --built <dir of build-case.js> --out <new dir> [--packages <dir>] [--at-once <n>]
Grades the real fix with its own tests, then each suite in the case's bad-tests/ on the real fix's code. Compare what it prints with the bar:
a bad suite that passes the measure it was written to fail means the grader is broken
WRITES: <new dir>/<suite>.json, as grade-tests.js does, and the project of each bad suite
EXIT: 0 every suite graded; 2 invalid input or a failed step
DOCS: docs/behavioural-evals.md`;

function badProject({patch, fixture, reference, project, testFiles}) {
  const tests = root => fs.readdirSync(root, {recursive: true}).filter(file => testFiles.test(file) && fs.statSync(path.join(root, file)).isFile());
  fs.cpSync(reference, project, {recursive: true});
  for (const test of tests(project)) fs.rmSync(path.join(project, test));
  for (const test of tests(fixture)) fs.cpSync(path.join(fixture, test), path.join(project, test), {recursive: true});
  const applied = spawnSync('git', ['apply', '--whitespace=nowarn', patch], {cwd: project, encoding: 'utf8'});
  if (applied.status !== 0) throw new Error(`${patch}: ${applied.stderr}`);
  return project;
}

async function prove(args) {
  const {options, rest: [name]} = parse(args, {single: ['cases', 'built', 'out', 'packages', 'at-once']});
  need(options, 'cases', 'built', 'out');
  const folder = caseFolder(options.cases, name);
  const out = path.resolve(options.out);
  if (fs.existsSync(out)) throw new Error(`${out} already exists`);
  const [fixture, reference] = ['fixture', 'reference'].map(kind => path.resolve(options.built, name, kind));
  const testFiles = new RegExp(readJson(folder, 'grade.json').testFiles);
  const bad = path.join(folder, 'bad-tests');
  fs.mkdirSync(out, {recursive: true});
  const suites = [{label: 'real-fix', project: reference}, ...fs.readdirSync(bad).filter(file => file.endsWith('.patch')).sort().map(file => {
    const label = path.basename(file, '.patch');
    return {label, project: badProject({patch: path.join(bad, file), fixture, reference, project: path.join(out, `${label}-project`), testFiles})};
  })];
  const queue = [...suites];
  await Promise.all(Array.from({length: Number(options['at-once'] || 2)}, async () => {
    for (let suite; (suite = queue.shift());) await new Promise(resolve => {
      suite.output = '';
      const child = spawn(process.execPath, [path.join(__dirname, 'grade-tests.js'), name, '--cases', options.cases, '--built', options.built, '--project', suite.project, '--out', path.join(out, `${suite.label}.json`), ...(options.packages ? ['--packages', options.packages] : [])]);
      for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { suite.output += data; });
      child.on('close', status => { if (status !== 0) process.exitCode = 2; resolve(); });
    });
  }));
  for (const {label, output} of suites) console.log(`== ${name} ${label}\n${output}`);
}

main(HELP, prove);
