#!/usr/bin/env node
'use strict';
const {spawn, spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {parse, need, caseFolder, readJson, main} = require('./case-library.js');
const {patches} = require('./grading/open-case.js');

const HELP = `USAGE: node scripts/eval/prove-grader.js <case> --cases <case library> --built <dir of build-case.js> --out <new dir> [--packages <dir>] [--at-once <n>]
Grades the real fix with its own tests, then each suite in the case's bad-tests/ on the real fix's code. Compare what it prints with the bar:
a bad suite that passes the measure it was written to fail means the grader is broken
A case with clean-ups/ is graded as a clean-up instead: its untouched fixture, then the fixture with each patch in clean-ups/
WRITES: <new dir>/<suite>.json, as grade-tests.js does, and the project of each bad suite or clean-up. fixture.json is the --before of a clean-up
EXIT: 0 every suite graded; 2 invalid input or a failed step
DOCS: docs/behavioural-evals.md`;

function apply(patch, project) {
  const applied = spawnSync('git', ['apply', '--whitespace=nowarn', patch], {cwd: project, encoding: 'utf8', env: {...process.env, GIT_CEILING_DIRECTORIES: path.dirname(project)}});
  if (applied.status !== 0) throw new Error(`${patch}: ${applied.stderr}`);
  return project;
}

function badProject({patch, fixture, reference, project, testFiles}) {
  const tests = root => fs.readdirSync(root, {recursive: true}).filter(file => testFiles.test(file) && fs.statSync(path.join(root, file)).isFile());
  fs.cpSync(reference, project, {recursive: true});
  for (const test of tests(project)) fs.rmSync(path.join(project, test));
  for (const test of tests(fixture)) fs.cpSync(path.join(fixture, test), path.join(project, test), {recursive: true});
  return apply(patch, project);
}

function cleanedProject({patch, fixture, project}) {
  fs.cpSync(fixture, project, {recursive: true});
  return apply(patch, project);
}

async function prove(args) {
  const {options, rest: [name]} = parse(args, {single: ['cases', 'built', 'out', 'packages', 'at-once']});
  need(options, 'cases', 'built', 'out');
  const folder = caseFolder(options.cases, name);
  const out = path.resolve(options.out);
  if (fs.existsSync(out)) throw new Error(`${out} already exists`);
  const [fixture, reference] = ['fixture', 'reference'].map(kind => path.resolve(options.built, name, kind));
  const testFiles = new RegExp(readJson(folder, 'grade.json').testFiles);
  const cleanUps = patches(folder, 'clean-ups');
  fs.mkdirSync(out, {recursive: true});
  const projects = (list, make) => list.map(([label, patch]) => ({label, project: make({patch, fixture, reference, testFiles, project: path.join(out, `${label}-project`)})}));
  const suites = cleanUps.length ? [{label: 'fixture', project: fixture}, ...projects(cleanUps, cleanedProject)] : [{label: 'real-fix', project: reference}, ...projects(patches(folder, 'bad-tests'), badProject)];
  const before = path.join(out, 'fixture.json');
  const grade = (suite, ...more) => new Promise(resolve => {
    suite.output = '';
    const child = spawn(process.execPath, [path.join(__dirname, 'grade-tests.js'), name, '--cases', options.cases, '--built', options.built, '--project', suite.project, '--out', path.join(out, `${suite.label}.json`), ...(options.packages ? ['--packages', options.packages] : []), ...more]);
    for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { suite.output += data; });
    child.on('close', status => { if (status !== 0) process.exitCode = 2; resolve(); });
  });
  const queue = [...suites];
  const width = options['at-once'] || '2';
  if (cleanUps.length) {
    await grade(queue.shift(), '--clean-up', '--at-once', width);
    for (const suite of queue) await grade(suite, '--clean-up', '--at-once', width, '--before', before);
  } else await Promise.all(Array.from({length: Number(width)}, async () => { for (let suite; (suite = queue.shift());) await grade(suite); }));
  for (const {label, output} of suites) console.log(`== ${name} ${label}\n${output}`);
}

main(HELP, prove);
