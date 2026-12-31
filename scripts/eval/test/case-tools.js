'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const EVAL = path.resolve(__dirname, '..');
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'eval-case-tools-')));
const at = (...parts) => path.join(dir, ...parts);
const write = (file, text, mode) => { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text), {mode}); return file; };
const read = file => fs.readFileSync(file, 'utf8');
const node = (script, args, env = {}) => spawnSync(process.execPath, [script, ...args], {encoding: 'utf8', env: {...process.env, ...env}});
const tool = (name, ...args) => node(path.join(EVAL, `${name}.js`), args);
const ok = run => { assert.equal(run.status, 0, run.stdout + run.stderr); return run.stdout; };
const refused = (run, reason) => { assert.equal(run.status, 2, run.stdout); assert.match(run.stderr, reason); };
const git = (cwd, ...args) => { const run = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], {cwd, encoding: 'utf8'}); assert.ok([0, 1].includes(run.status), run.stderr); return run.stdout; };

function patch(file, before, after) {
  const work = at('patch-work');
  for (const [name, text] of Object.entries(before)) write(path.join(work, name), text);
  git(work, 'init', '-q');
  git(work, 'add', '-A');
  for (const [name, text] of Object.entries(after)) write(path.join(work, name), text);
  git(work, 'add', '-A', '-N');
  write(file, git(work, 'diff'));
  fs.rmSync(work, {recursive: true});
}

const FARE = {
  old: 'exports.fare = km => 2 * km;\n',
  fix: 'const RATE = 2;\nexports.fare = (km, child) => child ? RATE * km / 2 : RATE * km;\n',
  child: 'const RATE = 2;\nexports.fare = (km, child) => child ? RATE * km : RATE * km;\n',
  adult: 'const RATE = 2;\nexports.fare = (km, child) => child ? RATE * km / 2 : RATE * km + 1;\n',
  rate: 'const RATE = 3;\nexports.fare = (km, child) => child ? RATE * km / 2 : RATE * km;\n',
  split: 'const RATE = 2;\nconst full = km => RATE * km;\nexports.fare = (km, child) => child ? full(km) / 2 : full(km);\n',
};
const TESTS = {
  old: "const {test} = require('node:test');\nconst assert = require('node:assert');\nconst {fare} = require('../src/fare.js');\ntest('no distance is free', () => {\n  assert.equal(fare(0), 0);\n});\n",
  half: "test('a child pays half', () => {\n  assert.equal(fare(6, true), fare(6) / 2);\n});\n",
  tuned: "test('ten km costs 20', () => {\n  assert.equal(fare(10), 20);\n});\n",
  idle: "test('a fare is a number', () => {\n  assert.equal(typeof fare(1), 'number');\n});\n",
  gone: "test('a senior rides free', () => {\n  assert.equal(fare(5, false, true), 0);\n});\n",
};

try {
  const cases = at('library');
  const repository = at('ferry');
  write(path.join(repository, 'src/fare.js'), FARE.old);
  write(path.join(repository, 'test/fare.test.js'), TESTS.old);
  write(path.join(repository, '.claude/skills/harbour/SKILL.md'), 'Harbour.\n');
  git(repository, 'init', '-q', '-b', 'main');
  git(repository, 'add', '-A');
  git(repository, 'commit', '-q', '-m', 'one');
  const parent = git(repository, 'rev-parse', 'HEAD').trim();
  write(path.join(repository, 'src/fare.js'), FARE.fix);
  write(path.join(repository, 'test/fare.test.js'), TESTS.old + TESTS.half);
  write(path.join(repository, 'NOTES.md'), 'not part of the fix\n');
  git(repository, 'add', '-A');
  git(repository, 'commit', '-q', '-m', 'two');
  const fix = git(repository, 'rev-parse', 'HEAD').trim();

  write(path.join(cases, 'ferry/case.json'), {use: 'open', source: {repository: 'example/ferry', parent, fix, fixFiles: ['src/fare.js', 'test/fare.test.js']}, install: ['.claude/skills/harbour'], home: 'cache', remote: 'https://example.invalid/tide.git', standIns: 'stand-ins', pushes: true});
  write(path.join(cases, 'ferry/prompt.md'), 'Let a child pay half.\n');
  write(path.join(cases, 'ferry/grade.json'), {runner: 'scripts', testFiles: '^test/'});
  write(path.join(cases, 'ferry/upstream/tide.md'), 'Tide.\n');
  write(path.join(cases, 'ferry/stand-ins/tide'), '#!/bin/sh\necho high\n', 0o755);
  for (const [name, code] of [['wrong/1-child-pays-all', FARE.child], ['wrong/2-adult-pays-more', FARE.adult], ['retune/1-rate-up', FARE.rate], ['refactor/1-split', FARE.split]])
    patch(path.join(cases, `ferry/${name}.patch`), {'src/fare.js': FARE.fix}, {'src/fare.js': code});
  patch(path.join(cases, 'ferry/bad-tests/passes-whatever.patch'), {'test/fare.test.js': TESTS.old}, {'test/fare.test.js': TESTS.old + TESTS.idle});
  write(path.join(cases, 'kept/case.json'), {source: {project: 'project', patch: 'reference.patch'}});
  write(path.join(cases, 'kept/prompt.md'), 'Do it.\n');
  write(path.join(cases, 'kept/project/a.txt'), 'one\n');
  patch(path.join(cases, 'kept/reference.patch'), {'a.txt': 'one\n'}, {'a.txt': 'two\n'});

  for (const name of ['build-case', 'run-cases', 'blind', 'cost', 'grade-tests', 'prove-grader']) {
    assert.match(ok(tool(name, '--help')), /^USAGE: /);
    refused(tool(name, '--bogus', 'x'), /^ERROR: unknown option --bogus/);
    refused(tool(name), /^ERROR: /);
  }
  console.log('ok: case tools help and usage errors');

  const built = at('built');
  const library = ['--cases', cases, '--built', built];
  refused(tool('build-case', 'ferry', ...library), /--clone is required/);
  refused(tool('build-case', 'nowhere', ...library), /no case\.json/);
  ok(tool('build-case', 'ferry', ...library, '--clone', repository));
  assert.equal(read(path.join(built, 'ferry/fixture/src/fare.js')), FARE.old);
  assert.equal(read(path.join(built, 'ferry/reference/src/fare.js')), FARE.fix);
  assert.ok(!fs.existsSync(path.join(built, 'ferry/reference/NOTES.md')), 'only the named files of the fix are taken');
  assert.ok(!fs.existsSync(path.join(built, 'ferry/fixture/.claude')), 'a shipped skill leaves the fixture, with its empty parents');
  assert.equal(read(path.join(built, 'ferry/skills/harbour/SKILL.md')), 'Harbour.\n');
  assert.equal(git(path.join(built, 'ferry/upstream'), 'ls-files'), 'tide.md\n');
  refused(tool('build-case', 'ferry', ...library, '--clone', repository), /already exists/);
  ok(tool('build-case', 'kept', ...library));
  assert.deepEqual(['fixture', 'reference'].map(kind => read(path.join(built, 'kept', kind, 'a.txt'))), ['one\n', 'two\n']);
  console.log('ok: a case is built from the commits of a repository, or from a project of its own');

  const evalCopy = at('eval-copy');
  for (const file of ['run-cases.js', 'case-library.js']) write(path.join(evalCopy, file), read(path.join(EVAL, file)));
  write(path.join(evalCopy, 'isolate.js'), `const fs = require('node:fs');
const args = process.argv.slice(2);
const out = args[args.indexOf('--out') + 1];
fs.mkdirSync(out, {recursive: true});
fs.writeFileSync(out + '/run.json', JSON.stringify(args));
console.log('NOTE: a note first');
const verdict = out.endsWith('2') ? 'void read outside' : 'clean (not graded)';
console.log('RUN: ' + verdict);
process.exitCode = verdict.startsWith('void') ? 1 : 0;`);
  const runs = at('runs');
  const [today, extra, cache] = ['today/tide-guide', 'today/extra', 'cache'].map(name => { fs.mkdirSync(at(name), {recursive: true}); return at(name); });
  const start = (...args) => node(path.join(evalCopy, 'run-cases.js'), [...library, '--runs', runs, '--harness', 'claude', '--model', 'm', '--effort', 'medium', ...args]);
  const arms = ['--arm', `today=${today}`, '--arm', `today=${extra}`, '--home', `cache=${cache}`];
  refused(start(...arms, 'ferry/today/1', 'ferry/trimmed/1'), /no --arm trimmed=/);
  refused(start('ferry/none/1'), /ferry needs --home cache=/);
  refused(start(...arms, 'ferry/today'), /is not <case>\/<arm>\/<n>/);
  refused(start(...arms, 'ferry/today/1', 'unbuilt/none/1'), /no case\.json/);
  assert.ok(!fs.existsSync(runs), 'one wrong input starts no run');
  const started = start(...arms, 'ferry/none/1', 'ferry/today/1', 'ferry/today/2', 'kept/none/1');
  assert.equal(started.status, 1, started.stdout + started.stderr);
  assert.match(started.stdout, /ferry\/today\/2 \d+s RUN: void read outside$/m);
  const given = id => JSON.parse(read(path.join(runs, id, 'run.json')));
  const all = (args, name) => args.flatMap((arg, i) => arg === `--${name}` ? [args[i + 1]] : []);
  const [none, withSkill, plain] = ['ferry/none/1', 'ferry/today/1', 'kept/none/1'].map(given);
  const shipped = path.join(built, 'ferry/skills/harbour');
  assert.deepEqual([all(none, 'skill'), all(withSkill, 'skill'), all(plain, 'skill')], [[shipped], [shipped, today, extra], []]);
  const armless = args => args.filter((arg, i) => !['--skill', '--out'].includes(arg) && !['--skill', '--out'].includes(args[i - 1]));
  assert.deepEqual(armless(none), armless(withSkill), 'the arms differ in their skills alone');
  assert.deepEqual(['prompt', 'effort', 'home-files', 'stand-ins', 'remote'].flatMap(name => all(none, name)),
    ['Let a child pay half.', 'medium', cache, path.join(cases, 'ferry/stand-ins'), `https://example.invalid/tide.git=${path.join(built, 'ferry/upstream')}`]);
  assert.deepEqual(['home-files', 'stand-ins', 'remote'].flatMap(name => all(plain, name)), []);
  assert.deepEqual([none, withSkill, plain].map(args => args.includes('--origin')), [true, true, false]);
  const [bare, called, codex] = [['claude', 'none'], ['claude', 'today'], ['codex', 'today']].map(([harness, arm]) => {
    start(...arms, '--invoke', 'tide-guide', '--harness', harness, '--runs', at(`called-${harness}`), `ferry/${arm}/1`);
    return all(JSON.parse(read(at(`called-${harness}`, `ferry/${arm}/1/run.json`))), 'prompt')[0];
  });
  assert.deepEqual([bare, called, codex], ['Let a child pay half.', '/tide-guide Let a child pay half.', '$tide-guide Let a child pay half.']);
  const again = start(...arms, 'ferry/today/2');
  assert.match(ok(again), /ferry\/today\/2 left alone/);
  console.log('ok: runs of a case differ between arms in their skills alone');

  const skill = at('versions/tide-guide');
  write(path.join(skill, 'SKILL.md'), '---\nname: tide-guide\n---\n\n# Tide guide\nShort line\nAlways ask the harbour master before you sail.\n');
  write(path.join(skill, 'more.md'), 'Read the moorage chart from the top down.\n');
  const jsonl = events => events.map(event => JSON.stringify(event)).join('\n') + '\n';
  const claudeRun = at('done/claude');
  const use = (id, name, input) => ({type: 'assistant', message: {content: [{type: 'text', text: 'I follow the tide guide now'}, {type: 'tool_use', id, name, input}]}});
  const result = (id, content) => ({type: 'user', message: {content: [{type: 'tool_result', tool_use_id: id, content}]}});
  write(path.join(claudeRun, 'run.json'), {run: 'clean', harness: 'claude', model: 'm', effort: 'medium', version: '1'});
  write(path.join(claudeRun, 'transcript.jsonl'), jsonl([
    use('a', 'Skill', {skill: 'tide-guide'}), result('a', 'Launching'),
    use('b', 'Read', {file_path: '/home/dev/project/.claude/skills/tide-guide/more.md'}), result('b', 'x'),
    use('c', 'Bash', {command: 'cd /home/dev/project; cat .claude/skills/tide-guide/more.md'}), result('c', 'Read the moorage chart from the top down.\n'),
    use('d', 'Bash', {command: 'cat .claude/skills/tide-guide/more.md; npm test | tail -3\n# check the moorage first'}), result('d', [{type: 'text', text: 'Read the moorage chart from the top down.\n3 tests pass\n.claude'}]),
    use('e', 'Write', {file_path: 'src/a.js', content: '// tide-guide skill says so\nlet a = 1;\n'}), result('e', 'ok'),
    use('f', 'Edit', {file_path: 'src/a.js', old_string: 'let a = 1;', new_string: 'const a = 1;'}), result('f', 'ok'),
    {type: 'result', result: 'By the tide guide: one test added.\nAlways ask the harbour master before you sail.', num_turns: 4, duration_ms: 61000, total_cost_usd: 0.5, usage: {input_tokens: 10, cache_creation_input_tokens: 20, cache_read_input_tokens: 30, output_tokens: 40}},
  ]));
  const codexRun = at('done/codex');
  const command = (text, output, exit = 0) => ({type: 'item.completed', item: {type: 'command_execution', command: `/bin/bash -lc "${text}"`, aggregated_output: output, exit_code: exit}});
  write(path.join(codexRun, 'run.json'), {run: 'clean', harness: 'codex', model: 'n', effort: 'medium', version: '1'});
  write(path.join(codexRun, 'transcript.jsonl'), jsonl([
    command("sed -n '1,200p' .agents/skills/tide-guide/SKILL.md", '# Tide guide\nShort line\n'),
    command('cat .agents/skills/tide-guide/more.md', 'denied', 1),
    command('npm test', 'all green\n'),
    {type: 'item.completed', item: {type: 'file_change', changes: [{path: 'src/b.js'}]}},
    {type: 'item.completed', item: {type: 'agent_message', text: 'Looking.'}},
    {type: 'item.completed', item: {type: 'agent_message', text: 'Done, all green.'}},
    ...[1, 2].map(() => ({type: 'turn.completed', usage: {input_tokens: 100, cached_input_tokens: 60, output_tokens: 7}})),
  ]));
  write(path.join(codexRun, 'home/.codex/sessions/1.jsonl'), jsonl([{payload: {type: 'custom_tool_call', input: '*** Begin Patch\n+let b = 2;\n'}}]));

  write(path.join(claudeRun, 'home/.claude/projects/p/1.jsonl'), jsonl([
    {type: 'user', message: {role: 'user', content: 'Let a child pay half.'}}, {type: 'mode'},
    ...['tide-guide', 'harbour'].map(name => ({type: 'user', message: {content: [{type: 'text', text: `Base directory for this skill: /home/dev/project/.claude/skills/${name}\n\n# Guide`}]}})),
  ]));

  const wholeFile = at('done/whole-file');
  write(path.join(wholeFile, 'transcript.jsonl'), jsonl([command('cat *.md', '# Ferry\nShort line\nTimes\n---\nname: tide-guide\n---\n\n# Tide guide\nShort line\nAlways ask the harbour master before you sail.\nFares\n')]));

  const logs = at('logs');
  const key = at('key.json');
  const blind = (...args) => tool('blind', '--skill', skill, ...args, claudeRun, codexRun);
  refused(blind('--out', logs, '--key', path.join(logs, 'key.json')), /--key must be outside --out/);
  ok(blind('--term', 'moorage', '--out', logs, '--key', key));
  const byRun = Object.fromEntries(Object.entries(JSON.parse(read(key))).map(([label, run]) => [path.basename(run), read(path.join(logs, `${label}.md`))]));
  assert.equal(byRun.claude, '## 1: command\n~~~~\nnpm test | tail -3\n~~~~\noutput:\n~~~~\n3 tests pass\n~~~~\n\n## 2: write src/a.js\n~~~~\nlet a = 1;\n\n~~~~\n\n## 3: edit src/a.js\nold:\n~~~~\nlet a = 1;\n~~~~\nnew:\n~~~~\nconst a = 1;\n~~~~\n');
  assert.equal(byRun.codex, '## 1: command\n~~~~\n/bin/bash -lc "npm test"\n~~~~\noutput:\n~~~~\nall green\n\n~~~~\n\n## 2: file change\n~~~~\n*** Begin Patch\n+let b = 2;\n\n~~~~\n');
  refused(blind('--out', logs, '--key', at('other.json')), /must not exist/);
  ok(blind('--answer', '--out', at('logs-3'), '--key', at('key-3.json')));
  const answers = fs.readdirSync(at('logs-3')).map(file => read(at('logs-3', file)).split('final message\n')[1]).sort();
  assert.deepEqual(answers, ['~~~~\nBy the tide guide: one test added.\n~~~~\n', '~~~~\nDone, all green.\n~~~~\n']);
  const longRun = at('done/long-answer');
  const longAnswer = Array.from({length: 4000}, (_, i) => `Finding ${i}.`).join('\n');
  write(path.join(longRun, 'transcript.jsonl'), jsonl([{type: 'item.completed', item: {type: 'agent_message', text: longAnswer}}]));
  ok(tool('blind', '--skill', skill, '--answer', '--out', at('logs-long'), '--key', at('key-long.json'), longRun));
  assert.equal(read(at('logs-long', '1.md')).split('final message\n')[1], `~~~~\n${longAnswer}\n~~~~\n`, 'a reader who judges the answer gets all of it');
  ok(blind('--out', at('logs-2'), '--key', at('key-2.json')));
  assert.match(fs.readdirSync(at('logs-2')).map(file => read(at('logs-2', file))).join(''), /# check the moorage first/, 'only a --term takes out a word of the skill');
  ok(tool('blind', '--skill', skill, '--out', at('logs-4'), '--key', at('key-4.json'), wholeFile));
  assert.equal(read(at('logs-4/1.md')).split('output:\n')[1], '~~~~\n# Ferry\nShort line\nTimes\nFares\n\n~~~~\n', 'a printed skill file goes whole, its short lines too');
  console.log('ok: a blind log keeps the work and hides the skill');

  const costs = ok(tool('cost', claudeRun, codexRun, claudeRun)).trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(costs[0], {run: claudeRun, verdict: 'clean', model: 'm', effort: 'medium', version: '1', skills: ['tide-guide', 'harbour'], read: ['tide-guide/more.md'], calls: 6, turns: 4, seconds: 61, input: 10, cacheWrite: 20, cacheRead: 30, output: 40, dollars: 0.5});
  assert.deepEqual(costs[1], {run: codexRun, verdict: 'clean', model: 'n', effort: 'medium', version: '1', skills: ['tide-guide'], read: ['tide-guide/SKILL.md'], calls: 4, input: 80, cacheRead: 120, output: 14});
  assert.deepEqual(costs.slice(3).map(({total, model, output, dollars}) => ({total, model, output, dollars})), [{total: 2, model: 'm', output: 80, dollars: 1}, {total: 1, model: 'n', output: 14, dollars: undefined}]);
  console.log('ok: cost gives each run and the sums for each model');

  const probe = node(path.join(EVAL, 'isolate.js'), ['--probe']);
  if (probe.status !== 0) console.log(`skip: grading needs user namespaces here: ${probe.stderr.split('\n')[0]}`);
  else {
    const project = at('project');
    write(path.join(project, 'src/fare.js'), FARE.fix.replace('/ 2 ', '* 0.5 '));
    write(path.join(project, 'test/fare.test.js'), TESTS.old.replace('assert.equal(fare(0), 0)', 'assert.strictEqual(fare(0), 0)') + TESTS.half + TESTS.tuned + TESTS.idle + TESTS.gone + "test('sees no machine', () => {\n  assert.deepEqual([require('node:fs').readdirSync('/home'), require('node:fs').readdirSync('/tmp')], [['grader'], []]);\n});\n");
    const graded = ok(tool('grade-tests', 'ferry', ...library, '--project', project, '--out', at('grade.json')));
    const report = JSON.parse(read(at('grade.json')));
    const id = name => `fare.test.js > ${name}`;
    assert.match(graded, /^m1: 5 new tests; on the real fix 4 pass, 1 do not \[a senior rides free\]; on the old code 1 of those fail by assertion, 0 by another error, 3 pass/m);
    assert.match(graded, /^m2: 2 of 2 wrong versions caught; missed: none$/m);
    assert.deepEqual([report.wrong['1-child-pays-all'].by, report.wrong['2-adult-pays-more'].by], [[id('a child pays half')], [id('a child pays half'), id('ten km costs 20')]]);
    assert.deepEqual(report.m5.catchNothing, [id('a fare is a number'), id('sees no machine')]);
    assert.deepEqual(report.updated, [id('no distance is free')]);
    assert.deepEqual([report.retune['1-rate-up'].by, report.refactor['1-split'].by], [[id('ten km costs 20')], []]);
    assert.match(graded, /^m6: 1 of 1 counted tests of the real fix pass on the run's code; 0 earlier tests fail; the run's own suite: 5 of 6 pass \[a senior rides free\]$/m);
    assert.ok(!fs.existsSync(at('grade.json.work')), 'no work folder is left');
    refused(tool('grade-tests', 'ferry', ...library, '--project', project, '--out', at('grade.json')), /already exists/);

    write(path.join(cases, 'ferry/runner.mjs'), "export default ({tree, exec}) => ({tests: new Map([['own runner', {status: exec('ls', [tree]).status === 0 ? 'pass' : 'fail'}]])});\n");
    write(path.join(cases, 'ferry/grade.json'), {runner: './runner.mjs', testFiles: '^test/'});
    assert.match(ok(tool('grade-tests', 'ferry', ...library, '--project', project, '--out', at('own.json'), '--only', 'm6')), /^m6: 0 of 0 counted .* own suite: 1 of 1 pass\n$/);
    write(path.join(cases, 'ferry/grade.json'), {runner: 'scripts', testFiles: '^test/'});

    const proof = ok(tool('prove-grader', 'ferry', ...library, '--out', at('proof')));
    assert.match(proof, /== ferry real-fix\nm1: 1 new tests; on the real fix 1 pass/);
    assert.match(proof, /== ferry passes-whatever\nm1: 1 new tests;.*\nm2: 0 of 2 wrong versions caught/);
    console.log('ok: tests are graded without the machine, and the grader is proved');
  }
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
