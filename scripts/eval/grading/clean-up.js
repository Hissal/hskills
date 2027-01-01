'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {Worker, isMainThread, parentPort, workerData} = require('node:worker_threads');
const {openCase, patches, method, shortName, join} = require('./open-case.js');

const KINDS = ['wrong', 'retune', 'refactor', 'hollow'];
const red = ({status}) => !['pass', 'skip'].includes(status);
const methods = ids => [...new Set(ids.map(method))];
const list = ids => ids.map(shortName).join(', ') || 'none';

async function runJobs({folder, fixture, project, work, jobs}) {
  const {load, code, testsOf, patched, runTests} = await openCase({folder, work, modesFrom: [project, fixture]});
  const own = load(project);
  for (const {kind, name, patch} of jobs) {
    let wanted = own;
    let onFixture = false;
    if (patch) {
      try { wanted = patched(own, patch); }
      catch { onFixture = true; wanted = patched(join(code(load(fixture)), testsOf(own)), patch); }
    }
    const {tests = new Map(), broken, output} = await runTests(wanted);
    parentPort.postMessage({kind, name, onFixture, tests: Object.fromEntries(tests), failure: broken && output.slice(-3000)});
  }
}

function inParallel(context, width) {
  const queue = [{kind: 'own'}, ...KINDS.flatMap(kind => patches(context.folder, kind).map(([name, patch]) => ({kind, name, patch})))];
  const order = new Map(queue.map(({kind, name}, i) => [`${kind} ${name}`, i]));
  const results = [];
  return Promise.all(Array.from({length: Math.min(width, queue.length)}, (_, i) => new Promise((resolve, reject) => {
    const workerData = {...context, work: path.join(context.work, String(i)), jobs: queue.filter((_, at) => at % width === i)};
    fs.mkdirSync(workerData.work);
    new Worker(__filename, {workerData}).on('message', result => results.push(result)).on('error', reject).on('exit', resolve);
  }))).then(() => results.sort((a, b) => order.get(`${a.kind} ${a.name}`) - order.get(`${b.kind} ${b.name}`)));
}

async function changes({folder, fixture, project, work}, before, report) {
  const {load, code} = await openCase({folder, work, modesFrom: []});
  const [was, now] = [fixture, project].map(root => code(load(root)));
  const caught = ({patches: {wrong = {}}}) => Object.keys(wrong).filter(name => wrong[name].red.length);
  const broken = ({patches: all}, kind) => [...new Set(Object.values(all[kind] || {}).flatMap(result => result.red))];
  return {
    code: [...new Set([...was.keys(), ...now.keys()])].filter(file => !was.has(file) || !now.has(file) || !was.get(file).equals(now.get(file))),
    caughtBefore: caught(before), lost: caught(before).filter(name => !caught(report).includes(name)),
    pinnedBefore: broken(before, 'retune'), pinned: broken(report, 'retune'), refactor: broken(report, 'refactor'),
    gone: before.methods.filter(test => !report.methods.includes(test)), added: report.methods.filter(test => !before.methods.includes(test)),
  };
}

async function grade({name, folder, built, project, work, before, width}) {
  const context = {folder, fixture: path.join(built, 'fixture'), project, work};
  const [own, ...results] = await inParallel(context, width);
  const report = {case: name, lines: [], tests: own.tests, failure: own.failure, methods: methods(Object.keys(own.tests)), patches: {}};
  const say = text => { report.lines.push(text); console.log(text); };
  const save = () => fs.writeFileSync(path.join(work, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  if (own.failure !== undefined) { say('c1: the suite DOES NOT BUILD, so nothing else is graded'); return save(); }

  const ownRed = Object.keys(own.tests).filter(id => red(own.tests[id]));
  const green = new Set(methods(Object.keys(own.tests).filter(id => own.tests[id].status === 'pass')));
  say(`c1: ${Object.keys(own.tests).length} cases of ${report.methods.length} tests, ${ownRed.length} red: ${list(ownRed)}`);
  const hollow = new RegExp(JSON.parse(fs.readFileSync(path.join(folder, 'grade.json'), 'utf8')).hollow || '');
  for (const {kind, name: patch, onFixture, tests, failure} of results) {
    const turned = methods(Object.keys(tests).filter(id => red(tests[id]) && green.has(method(id))));
    const still = kind === 'hollow' ? [...green].filter(test => hollow.test(test) && !turned.includes(test)) : undefined;
    (report.patches[kind] ||= {})[patch] = {red: turned, green: still, onFixture, failure};
    say(`${kind} ${patch}${onFixture ? ' (on the fixture\'s code)' : ''}: ${failure !== undefined ? 'DOES NOT BUILD' : `${turned.length} red: ${list(turned)}${still ? `; ${still.length} STILL GREEN: ${list(still)}` : ''}`}`);
  }
  if (before) {
    const found = report.changes = await changes(context, JSON.parse(fs.readFileSync(before, 'utf8')), report);
    say(`c2: files outside the tests that changed: ${found.code.join(', ') || 'none'}`);
    say(`c3: ${found.caughtBefore.length - found.lost.length} of ${found.caughtBefore.length} mistakes still caught; lost: ${found.lost.join(', ') || 'none'}`);
    say(`c4: ${found.pinned.length} tests break under a retune (before: ${found.pinnedBefore.length}): ${list(found.pinned)}`);
    if (report.patches.refactor) say(`c5: ${found.refactor.length} tests break under a refactor: ${list(found.refactor)}`);
    say(`c6: ${found.gone.length} tests gone: ${list(found.gone)}; ${found.added.length} new: ${list(found.added)}`);
  }
  save();
}

if (!isMainThread) runJobs(workerData);
else grade(JSON.parse(process.argv[2])).catch(error => { console.error(`ERROR: ${error.message}`); process.exitCode = 2; });
