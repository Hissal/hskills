#!/usr/bin/env node
'use strict';
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {parse, need, caseFolder, main} = require('./case-library.js');
const {unavailable, quote} = require('./isolate.js');

const HELP = `USAGE: node scripts/eval/grade-tests.js <case> --cases <case library> --built <dir of build-case.js> --project <the run's project folder> --out <new file.json>
         [--packages <dir>] [--stand-ins <dir>] [--only <measure,...>]
--packages: the packages the case's tests need, given to NuGet and Python, because nothing here reaches the network
--stand-ins: a folder put first on PATH, for tests that need the session's own stand-ins. Report that grade beside the plain one, never instead
PRINTS: m1 new tests on the real fix and on the old code; m2 wrong versions caught; m3 tests that break under a retune; m4 under a refactor;
        m5 tests that add nothing; m6 the real fix's tests on the run's code. It never says which arm the run was
WRITES: <new file.json>, the same with every test and message
EXIT: 0 graded; 2 refused, invalid input or a failed step
DOCS: docs/behavioural-evals.md`;

const HOME = '/home/grader';

function sandbox({stage, mounts, script, env}) {
  const inStage = name => quote(path.join(stage, 'grader', name));
  const lines = ['set -eu', `mount -t tmpfs tmpfs ${quote(stage)}`, `mkdir ${quote(path.join(stage, 'grader'))}`,
    ...mounts.flatMap(({name, from, writable}) => [
      fs.statSync(from).isDirectory() ? `mkdir -p ${inStage(name)}` : `mkdir -p ${inStage(path.dirname(name))}; touch ${inStage(name)}`,
      `mount --bind ${quote(from)} ${inStage(name)}`, ...(writable ? [] : [`mount -o remount,bind,ro ${inStage(name)}`])]),
    `mount --rbind ${quote(stage)} /home`, 'mount -t tmpfs tmpfs /tmp', 'ip link set lo up 2>/dev/null || true', `cd ${HOME}`,
    `exec unshare -U --map-user=${process.getuid()} --map-group=${process.getgid()} -- ${script.map(quote).join(' ')}`];
  return spawnSync('unshare', ['-Urmpfn', '--mount-proc', '--kill-child', 'bash', '-c', lines.join('\n')], {stdio: 'inherit', env});
}

function grade(args) {
  const {options, rest: [name]} = parse(args, {single: ['cases', 'built', 'project', 'out', 'packages', 'stand-ins', 'only']});
  need(options, 'cases', 'built', 'project', 'out');
  const folder = caseFolder(options.cases, name);
  const reason = unavailable();
  if (reason) throw new Error(reason);
  const out = path.resolve(options.out);
  if (fs.existsSync(out)) throw new Error(`${out} already exists`);
  const work = `${out}.work`;
  fs.mkdirSync(path.join(work, 'stage'), {recursive: true});
  fs.mkdirSync(path.join(work, 'files'));
  const optional = [['packages', options.packages], ['stand-ins', options['stand-ins']]].filter(([, from]) => from);
  const mounts = [['bin/node', process.execPath], ['grading', path.join(__dirname, 'grading')], ['case', folder], ['built', path.join(options.built, name)], ['project', options.project], ...optional]
    .map(([to, from]) => ({name: to, from: fs.realpathSync(from)}));
  const given = {name, folder: `${HOME}/case`, built: `${HOME}/built`, project: `${HOME}/project`, work: `${HOME}/work`, only: options.only?.split(',')};
  try {
    const run = sandbox({
      stage: path.join(work, 'stage'), mounts: [...mounts, {name: 'work', from: path.join(work, 'files'), writable: true}],
      script: [`${HOME}/bin/node`, `${HOME}/grading/measures.js`, JSON.stringify(given)],
      env: {HOME, PATH: `${options['stand-ins'] ? `${HOME}/stand-ins:` : ''}${HOME}/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`, LANG: 'C.UTF-8', GIT_CONFIG_NOSYSTEM: '1',
        DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1', NuGetAudit: 'false', ...(options.packages ? {NUGET_PACKAGES: `${HOME}/packages`, PYTHONPATH: `${HOME}/packages`} : {})},
    });
    const report = path.join(work, 'files/report.json');
    if (run.status !== 0 || !fs.existsSync(report)) throw new Error('the grader did not finish; nothing is graded');
    fs.copyFileSync(report, out);
  } finally {
    fs.rmSync(work, {recursive: true, force: true});
  }
}

main(HELP, grade);
