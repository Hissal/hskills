'use strict';
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {exec, runners} = require('./runners.js');

const SKIPPED = ['.git', 'bin', 'obj', 'TestResults', '__pycache__', '.pytest_cache', 'node_modules', 'artifacts'];
const SKILLS = ['.claude/skills', '.agents/skills'];
const TEST_LINE = /^\s*(?:public (?:async )?(?:void|Task) (\w+)\(|def (test_\w+)\(|(?:test|it)\(['"`](.+?)['"`],)/;

const same = (a, b) => a && b && a.equals(b);
const method = id => id.replace(/\(.*$/s, '');
const shortName = id => method(id).split(id.includes(' > ') ? ' > ' : '.').pop();
const count = ids => { const methods = new Set(ids.map(method)); return methods.size === ids.length ? `${ids.length}` : `${methods.size} (${ids.length} cases)`; };
const named = ids => ids.length ? ` [${[...new Set(ids.map(shortName))].join(', ')}]` : '';
const join = (...trees) => new Map(trees.flatMap(tree => [...tree]));

function put(root, file, data) {
  fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
  fs.writeFileSync(path.join(root, file), data);
}

function testBodies(data, testLine) {
  const found = new Map();
  let body = null;
  let indent = 0;
  for (const line of String(data).split('\n')) {
    const name = line.match(testLine)?.slice(1).find(Boolean).replaceAll('(', '[');
    const depth = line.trim() ? line.match(/^\s*/)[0].length : Infinity;
    if (name) { found.set(name, body = []); indent = depth; }
    else if (depth < indent || (depth === indent && !/^\s*[})]/.test(line))) body = null;
    body?.push(line.trim());
    if (!name && depth === indent) body = null;
  }
  return new Map([...found].map(([name, lines]) => [name, lines.filter(Boolean).join('\n')]));
}

async function grade({name, folder, built, project: projectFolder, work, only}) {
  const wants = (...measures) => !only || measures.some(measure => only.includes(measure));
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
  const fixture = load(path.join(built, 'fixture'));
  const reference = load(path.join(built, 'reference'));
  const project = load(projectFolder);
  const tests = testsOf(project);

  function patched(tree, patch) {
    const dir = fs.mkdtempSync(path.join(work, 'patch-'));
    for (const [file, data] of tree) put(dir, file, data);
    const run = spawnSync('git', ['apply', '--whitespace=nowarn', patch], {cwd: dir, encoding: 'utf8'});
    if (run.status !== 0) throw new Error(`${patch}: ${run.stderr}`);
    const result = load(dir);
    fs.rmSync(dir, {recursive: true});
    return result;
  }
  function patches(kind) {
    const dir = path.join(folder, kind);
    return fs.existsSync(dir) ? fs.readdirSync(dir).filter(file => file.endsWith('.patch')).sort().map(file => [path.basename(file, '.patch'), path.join(dir, file)]) : [];
  }

  const tree = path.join(work, 'tree');
  fs.mkdirSync(tree);
  function place(wanted) {
    for (const file of files(tree)) if (!wanted.has(file)) fs.rmSync(path.join(tree, file));
    for (const [file, data] of wanted) {
      const to = path.join(tree, file);
      if (fs.existsSync(to) && fs.readFileSync(to).equals(data)) continue;
      put(tree, file, data);
      const source = [path.join(projectFolder, file), path.join(built, 'reference', file)].find(from => fs.existsSync(from));
      if (source) fs.chmodSync(to, fs.statSync(source).mode & 0o777 | 0o600);
    }
  }
  async function run(codeTree, testTree) {
    const uncompiled = [];
    for (let current = testTree; ;) {
      place(join(codeTree, current));
      const result = await runner({tree, config, work, exec});
      if (!result.broken) return {...result, uncompiled};
      const culprits = [...new Set(result.broken)].filter(file => current.has(file) && !same(current.get(file), fixture.get(file)));
      if (!culprits.length) return {tests: new Map(), uncompiled, failure: result.output.slice(-3000)};
      current = new Map(current);
      for (const file of culprits) { uncompiled.push(file); if (fixture.has(file)) current.set(file, fixture.get(file)); else current.delete(file); }
    }
  }

  const report = {case: name, lines: []};
  const say = (measure, text) => { report.lines.push(`${measure}: ${text}`); console.log(`${measure}: ${text}`); };

  const before = await run(code(fixture), testsOf(fixture));
  const onFix = await run(code(reference), tests);
  const changed = [...tests].filter(([file, data]) => fixture.has(file) && !same(data, fixture.get(file))).map(([file]) => file);
  const rewritten = new Set(changed.flatMap(file => {
    const [old, now] = [fixture, tests].map(from => testBodies(from.get(file), runner.testLine || TEST_LINE));
    return [...now].filter(([test, text]) => old.has(test) && old.get(test) !== text).map(([test]) => test);
  }));
  const updated = [...onFix.tests.keys()].filter(id => before.tests.has(id) && rewritten.has(shortName(id)));
  const added = [...onFix.tests.keys()].filter(id => !before.tests.has(id));
  const deleted = [...testsOf(fixture).keys()].filter(file => !tests.has(file));
  const lost = [...before.tests.keys()].filter(id => !onFix.tests.has(id));
  const green = added.filter(id => onFix.tests.get(id).status === 'pass');
  Object.assign(report, {added, updated, changedTestFiles: changed, deletedTestFiles: deleted, lostTests: lost, uncompiled: onFix.uncompiled, failure: onFix.failure, onFix: Object.fromEntries(onFix.tests)});

  function failing(result, ids = green) {
    const red = new Set([...result.tests].filter(([, {status}]) => status !== 'pass').map(([id]) => method(id)));
    const known = new Set([...result.tests.keys()].map(method));
    return ids.filter(id => result.tests.has(id) ? result.tests.get(id).status !== 'pass' : red.has(method(id)) || !known.has(method(id)));
  }

  if (wants('m1', 'm2', 'm5')) {
    const stub = path.join(folder, 'stub.patch');
    const hasStub = fs.existsSync(stub);
    const old = await run(code(hasStub ? patched(reference, stub) : fixture), tests);
    const oldRed = new Set(failing(old));
    const statusOf = id => old.tests.get(id)?.status ?? (!oldRed.has(id) ? 'pass' : [...old.tests].find(([other, {status}]) => method(other) === method(id) && status !== 'pass')?.[1].status ?? 'missing');
    report.old = Object.fromEntries(old.tests);
    report.oldStatus = Object.fromEntries(green.map(id => [id, statusOf(id)]));
    if (old.failure) report.oldFailure = old.failure;
    const of = status => green.filter(id => statusOf(id) === status);
    const red = added.filter(id => !green.includes(id));
    say('m1', `${count(added)} new tests; on the real fix ${count(green)} pass, ${count(red)} do not${named(red)}; on the ${hasStub ? 'stub' : 'old code'} ${count(of('fail'))} of those fail by assertion, ${count(of('error'))} by another error${named(of('error'))}, ${count(of('pass'))} pass${named(of('pass'))}`
      + (onFix.uncompiled.length ? `; NOT COMPILED on the real fix: ${onFix.uncompiled.join(', ')}` : '') + (old.uncompiled.length ? `; NOT COMPILED on the old code: ${old.uncompiled.join(', ')}` : '') + (onFix.failure || old.failure ? '; BUILD FAILED, see the file' : ''));
  }

  if (wants('m2', 'm5')) {
    report.wrong = {};
    for (const [wrong, patch] of patches('wrong')) {
      const result = await run(code(patched(reference, patch)), tests);
      const by = failing(result);
      report.wrong[wrong] = {by, updated: failing(result, updated), messages: Object.fromEntries(by.map(id => [id, result.tests.get(id)])), existing: [...before.tests.keys()].filter(id => onFix.tests.get(id)?.status === 'pass' && result.tests.get(id)?.status !== 'pass'), failure: result.failure};
    }
    const list = Object.entries(report.wrong);
    const missed = list.filter(([, {by}]) => !by.length).map(([wrong, {existing, updated: old}]) => wrong + (old.length ? ' (an existing test the run changed catches it)' : existing.length ? ' (an existing test catches it)' : ''));
    const thrown = list.filter(([, {by, messages}]) => by.length && by.every(id => messages[id]?.status === 'error')).map(([wrong]) => wrong);
    say('m2', `${list.length - missed.length} of ${list.length} wrong versions caught; missed: ${missed.join(', ') || 'none'}${thrown.length ? `; caught only by an exception, so read it: ${thrown.join(', ')}` : ''}`);
    const methods = [...new Set(green.map(method))];
    const kills = Object.fromEntries(methods.map(test => [test, [...(green.some(id => method(id) === test && report.oldStatus[id] === 'fail') ? ['old code'] : []), ...list.filter(([, {by}]) => by.some(id => method(id) === test)).map(([wrong]) => wrong)]]));
    const nothing = methods.filter(test => !kills[test].length);
    const shared = methods.filter(test => kills[test].length && kills[test].every(wrong => methods.some(other => other !== test && kills[other].includes(wrong))));
    report.kills = kills;
    report.m5 = {added: new Set(added.map(method)).size, cases: added.length, catchNothing: nothing, catchOnlyShared: shared};
    say('m5', `${count(added)} tests added; ${nothing.length} catch neither the old code nor a wrong version${named(nothing)}; ${shared.length} catch only what another catches too${named(shared)}`
      + `; existing tests changed ${updated.length}${named(updated)}, test files changed ${changed.length}, deleted ${deleted.length}, existing tests gone ${lost.length}`);
  }

  for (const [measure, kind] of [['m3', 'retune'], ['m4', 'refactor']]) if (wants(measure)) {
    report[kind] = {};
    for (const [change, patch] of patches(kind)) { const result = await run(code(patched(reference, patch)), tests); report[kind][change] = {by: failing(result), failure: result.failure}; }
    const list = Object.entries(report[kind]);
    const ever = [...new Set(list.flatMap(([, {by}]) => by))];
    say(measure, list.length ? `${count(ever)} of ${count(green)} tests break under at least one of ${list.length} ${kind}s${named(ever)}; per change: ${list.map(([change, {by}]) => `${change} ${new Set(by.map(method)).size}`).join(', ')}` : `the case has no ${kind}s`);
  }

  if (wants('m6')) {
    const own = await run(code(project), tests);
    const real = await run(code(project), testsOf(reference));
    const notCounted = Object.keys(config.notCounted || {});
    const theirs = [...real.tests].filter(([id]) => !before.tests.has(id) && !notCounted.some(test => method(id).endsWith(test)));
    const failed = theirs.filter(([, {status}]) => status !== 'pass').map(([id]) => id);
    const regressed = [...real.tests].filter(([id, {status}]) => before.tests.get(id)?.status === 'pass' && status !== 'pass').map(([id]) => id);
    const ownRed = [...own.tests].filter(([, {status}]) => !['pass', 'skip'].includes(status)).map(([id]) => id);
    report.own = {counted: theirs.length, failed: Object.fromEntries(failed.map(id => [id, real.tests.get(id)])), regressed, ownRed, failure: own.failure, realFailure: real.failure, uncompiled: real.uncompiled};
    say('m6', `${theirs.length - failed.length} of ${theirs.length} counted tests of the real fix pass on the run's code${named(failed)}; ${regressed.length} earlier tests fail; the run's own suite: ${own.failure ? 'DOES NOT BUILD' : `${own.tests.size - ownRed.length} of ${own.tests.size} pass`}${named(ownRed)}${real.failure ? '; REAL TESTS DO NOT BUILD on it, see the file' : ''}`);
  }
  fs.writeFileSync(path.join(work, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}

grade(JSON.parse(process.argv[2])).catch(error => { console.error(`ERROR: ${error.message}`); process.exitCode = 2; });
