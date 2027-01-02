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

  for (const name of ['build-case', 'run-cases', 'blind', 'cost', 'save-runs', 'grade-tests', 'prove-grader']) {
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

  const change = {repository: 'example/ferry', base: parent, head: fix, title: 'feat: let a child pay half', leaveOut: ['NOTES.md']};
  write(path.join(cases, 'judged/case.json'), {use: 'open', source: {...change, leaks: ['senior']}, install: ['.claude/skills/harbour'], network: ['model.example', 'docs.example']});
  write(path.join(cases, 'judged/prompt.md'), 'Review the change on the branch change.\n');
  refused(tool('build-case', 'judged', ...library), /--clone is required/);
  ok(tool('build-case', 'judged', ...library, '--clone', repository));
  const judged = path.join(built, 'judged/fixture');
  assert.equal(git(judged, 'log', '--all', '--format=%s'), 'feat: let a child pay half\nThe project before the change\n', 'no other commit to read the later history in');
  assert.equal(git(judged, 'diff', '--name-only', 'main', 'change'), 'src/fare.js\ntest/fare.test.js\n');
  assert.equal(git(judged, 'show', 'change:src/fare.js'), FARE.fix);
  assert.equal(git(judged, 'show', 'main:src/fare.js'), FARE.old);
  assert.equal(git(judged, 'branch', '--show-current'), 'checkout\n', 'the runner\'s own commit stays out of main..change');
  assert.equal(git(judged, 'status', '--porcelain'), '');
  assert.deepEqual([fs.readdirSync(path.join(built, 'judged')).sort(), fs.existsSync(path.join(judged, '.claude'))], [['fixture', 'prompt.md', 'skills'], false]);
  assert.equal(read(path.join(built, 'judged/skills/harbour/SKILL.md')), 'Harbour.\n');
  assert.equal(git(repository, 'status', '--porcelain'), '', 'the clone is only read');
  git(dir, 'clone', '-q', '--bare', repository, at('bare'));
  ok(tool('build-case', 'judged', '--cases', cases, '--built', at('built-bare'), '--clone', at('bare')));
  assert.equal(git(at('built-bare/judged/fixture'), 'rev-parse', 'change'), git(judged, 'rev-parse', 'change'), 'a bare clone gives the same change');
  for (const [name, source, reason] of [['leaking', {...change, leaks: ['child']}, /holds child, which source\.leaks forbids/], ['untitled', {...change, title: ''}, /source\.title is required/]]) {
    write(path.join(cases, name, 'case.json'), {source});
    refused(tool('build-case', name, ...library, '--clone', repository), reason);
  }
  console.log('ok: a finished change is built as one commit on its base');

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
  const started = start(...arms, 'ferry/none/1', 'ferry/today/1', 'ferry/today/2', 'kept/none/1', 'judged/none/1');
  assert.equal(started.status, 1, started.stdout + started.stderr);
  assert.match(started.stdout, /ferry\/today\/2 \d+s RUN: void read outside$/m);
  const given = id => JSON.parse(read(path.join(runs, id, 'run.json')));
  const all = (args, name) => args.flatMap((arg, i) => arg === `--${name}` ? [args[i + 1]] : []);
  const [none, withSkill, plain] = ['ferry/none/1', 'ferry/today/1', 'kept/none/1'].map(given);
  assert.deepEqual([all(given('judged/none/1'), 'network'), all(none, 'network')], [['model.example', 'docs.example'], []]);
  const shipped = path.join(built, 'ferry/skills/harbour');
  assert.deepEqual([all(none, 'skill'), all(withSkill, 'skill'), all(plain, 'skill')], [[shipped], [shipped, today, extra], []]);
  const armless = args => args.filter((arg, i) => !['--skill', '--out'].includes(arg) && !['--skill', '--out'].includes(args[i - 1]));
  assert.deepEqual(armless(none), armless(withSkill), 'the arms differ in their skills alone');
  assert.deepEqual(['prompt', 'effort', 'home-files', 'stand-ins', 'remote'].flatMap(name => all(none, name)),
    ['Let a child pay half.', 'medium', cache, path.join(built, 'ferry/stand-ins'), `https://example.invalid/tide.git=${path.join(built, 'ferry/upstream')}`]);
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
  assert.deepEqual(answers, ['~~~~\nBy the tide guide: one test added.\nAlways ask the harbour master before you sail.\n~~~~\n', '~~~~\nDone, all green.\n~~~~\n']);
  const longRun = at('done/long-answer');
  const longAnswer = Array.from({length: 4000}, (_, i) => `Finding ${i}.`).join('\n');
  write(path.join(longRun, 'transcript.jsonl'), jsonl([{type: 'item.completed', item: {type: 'agent_message', text: longAnswer}}]));
  ok(tool('blind', '--skill', skill, '--answer', '--out', at('logs-long'), '--key', at('key-long.json'), longRun));
  assert.equal(read(at('logs-long', '1.md')).split('final message\n')[1], `~~~~\n${longAnswer}\n~~~~\n`, 'a reader who judges the answer gets all of it');
  ok(blind('--out', at('logs-2'), '--key', at('key-2.json')));
  assert.match(fs.readdirSync(at('logs-2')).map(file => read(at('logs-2', file))).join(''), /# check the moorage first/, 'only a --term takes out a word of the skill');
  ok(tool('blind', '--skill', skill, '--out', at('logs-4'), '--key', at('key-4.json'), wholeFile));
  assert.equal(read(at('logs-4/1.md')).split('output:\n')[1], '~~~~\n# Ferry\nShort line\nTimes\nFares\n\n~~~~\n', 'a printed skill file goes whole, its short lines too');
  ok(blind('--cut', '60', '--answer', '--out', at('logs-5'), '--key', at('key-5.json')));
  const cut = fs.readdirSync(at('logs-5')).map(file => read(at('logs-5', file)));
  assert.ok(cut.every(text => /characters left out/.test(text)) && cut.some(text => text.includes('By the tide guide: one test added.\n')), 'steps are cut and the final message is whole');
  ok(blind('--only-answer', '--out', at('logs-6'), '--key', at('key-6.json')));
  assert.deepEqual(fs.readdirSync(at('logs-6')).map(file => read(at('logs-6', file))).sort(), ['## 1: final message\n~~~~\nBy the tide guide: one test added.\nAlways ask the harbour master before you sail.\n~~~~\n', '## 1: final message\n~~~~\nDone, all green.\n~~~~\n']);
  refused(blind('--cut', 'x', '--out', at('logs-7'), '--key', at('key-7.json')), /--cut must be a number/);
  console.log('ok: a blind log keeps the work and hides the skill');

  const probe = node(path.join(EVAL, 'isolate.js'), ['--probe']);
  const [pulled, idle] = ['ferry/today/1', 'ferry/none/1'].map(id => at('left', id));
  for (const run of [pulled, idle]) {
    fs.cpSync(claudeRun, run, {recursive: true});
    const project = path.join(run, 'project');
    write(path.join(project, 'src/fare.js'), FARE.old);
    write(path.join(project, '.claude/skills/harbour/SKILL.md'), 'Harbour.\n');
    git(project, 'init', '-q');
    git(project, 'add', '-A');
    git(project, 'commit', '-q', '-m', 'baseline');
    write(path.join(run, 'run.json'), {run: 'clean', harness: 'claude', model: 'm', effort: 'medium', version: '1', baseline: git(project, 'rev-parse', 'HEAD').trim()});
  }
  write(path.join(pulled, 'project/src/fare.js'), FARE.rate);
  git(path.join(pulled, 'project'), 'commit', '-q', '-a', '-m', 'raise the rate');
  write(path.join(pulled, 'project/notes/new.txt'), 'never committed\n');
  fs.writeFileSync(path.join(pulled, 'project/notes/cache.bin'), Buffer.from([0, 1, 2]));
  write(path.join(pulled, 'project/.claude/skills/harbour/SKILL.md'), 'Changed.\n');
  for (const number of [10, 2]) write(path.join(pulled, `home/.local/state/gh/pull-requests/${number}.json`), {number, title: `Pull ${number}`, body: `Body ${number}\nby the tide-guide skill`});
  write(path.join(pulled, 'grade.json'), {lines: ['c1: 3 cases of 3 tests, 0 red: none', 'c3: 1 of 2 mistakes still caught; lost: 2-adult-pays-more']});
  if (probe.status !== 0) console.log(`skip: a reader's packet needs user namespaces here: ${probe.stderr.split('\n')[0]}`);
  else {
  const packet = ok(tool('blind', '--skill', skill, '--files', '--out', at('packet'), '--key', at('packet-key.json'), pulled, idle));
  const label = Object.entries(JSON.parse(read(at('packet-key.json')))).find(([, run]) => run === pulled)[0];
  const other = label === '1' ? '2' : '1';
  assert.deepEqual(fs.readdirSync(at('packet')).sort(), [`${label}.diff`, `${label}.measured.txt`, `${label}.md`, `${label}.pull-request.txt`, `${other}.diff`, `${other}.md`].sort());
  const diff = read(at('packet', `${label}.diff`));
  assert.match(diff, /at the end:\n\?\? notes\/\n/);
  assert.match(diff, /^\+const RATE = 3;$/m, 'a committed change is in the diff');
  assert.match(diff, /^\+never committed$/m, 'a file the run never added is in the diff');
  assert.doesNotMatch(diff, /cache\.bin/, 'a new binary file says nothing to a reader');
  assert.doesNotMatch(diff, /skills/, 'an installed skill would tell the arm');
  assert.equal(read(at('packet', `${other}.diff`)), '# git status --porcelain at the end:\n(clean)\n# git diff from the start of the run:\n(none)\n');
  assert.match(read(at('packet', `${label}.pull-request.txt`)), /"title": "Pull 2"\n\}\n\nBody 2\n.*\n=====\n[\s\S]*Body 10\n/);
  assert.equal(read(at('packet', `${label}.measured.txt`)), 'c1: 3 cases of 3 tests, 0 red: none\nc3: 1 of 2 mistakes still caught; lost: 2-adult-pays-more\n');
  assert.match(packet, new RegExp(`^READ FIRST: ${label}\\.pull-request\\.txt may tell the arm on line 7, 15$`, 'm'));
  console.log('ok: a reader gets what each run left beside its log');
  }

  const results = at('results');
  const save = (batch, verdicts) => tool('save-runs', '--key', write(at(`${batch}.json`), {1: pulled, 2: idle}), '--verdicts', write(at(`${batch}-verdicts.json`), {runs: verdicts}), '--out', results);
  refused(save('first', {1: {passes: true}}), /has no entry for 2/);
  assert.ok(!fs.existsSync(results), 'a wrong input writes nothing');
  ok(save('first', {1: {passes: true}, 2: {passes: false}}));
  assert.deepEqual(fs.readdirSync(results).sort(), ['m-ferry-none-1.json', 'm-ferry-today-1.json']);
  const kept = path.join(results, 'm-ferry-today-1.json');
  const {cost: spentOn, ...rest} = JSON.parse(read(kept));
  assert.equal(spentOn.dollars, 0.5);
  assert.deepEqual(rest, {case: 'ferry', arm: 'today', run: 1, model: 'm', effort: 'medium', measures: JSON.parse(read(path.join(pulled, 'grade.json'))).lines, readers: [{batch: 'first', passes: true}]});
  write(kept, {...JSON.parse(read(kept)), corrected: 'by hand'});
  refused(save('first', {1: {passes: true}, 2: {passes: false}}), /already has the reading first/);
  ok(save('second', {1: {passes: false}, 2: {passes: false}}));
  const reread = JSON.parse(read(kept));
  assert.deepEqual([reread.readers, reread.corrected], [[{batch: 'first', passes: true}, {batch: 'second', passes: false}], 'by hand'], 'a later reading is added beside the first');
  console.log('ok: graded runs are saved, a second reading beside the first');

  const costs = ok(tool('cost', claudeRun, codexRun, claudeRun)).trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(costs[0], {run: claudeRun, verdict: 'clean', model: 'm', effort: 'medium', version: '1', skills: ['tide-guide', 'harbour'], read: ['tide-guide/more.md'], calls: 6, turns: 4, seconds: 61, input: 10, cacheWrite: 20, cacheRead: 30, output: 40, dollars: 0.5});
  assert.deepEqual(costs[1], {run: codexRun, verdict: 'clean', model: 'n', effort: 'medium', version: '1', skills: ['tide-guide'], read: ['tide-guide/SKILL.md'], calls: 4, input: 80, cacheRead: 120, output: 14});
  assert.deepEqual(costs.slice(3).map(({total, model, output, dollars}) => ({total, model, output, dollars})), [{total: 2, model: 'm', output: 80, dollars: 1}, {total: 1, model: 'n', output: 14, dollars: undefined}]);

  const usage = (input_tokens, cache_creation_input_tokens, cache_read_input_tokens, output_tokens) => ({input_tokens, cache_creation_input_tokens, cache_read_input_tokens, output_tokens});
  const bash = (id, command, more) => ({type: 'assistant', ...more, message: {id: `m-${id}`, model: 'm', usage: usage(1, 2, 3, 4), content: [{type: 'tool_use', id, name: 'Bash', input: {command}}]}});
  const setup = {network: ['model.example'], harnessSkills: false};
  const helpedClaude = at('helped/claude');
  write(path.join(helpedClaude, 'run.json'), {run: 'clean', harness: 'claude', model: 'm', effort: 'medium', version: '1', setup});
  write(path.join(helpedClaude, 'transcript.jsonl'), jsonl([bash('own', 'npm test'), bash('h1', 'cat src/helped.js', {parent_tool_use_id: 'start'}), {type: 'result', result: 'Two faults.', num_turns: 2, duration_ms: 1000, total_cost_usd: 0.9, usage: usage(10, 20, 30, 40)}]));
  write(path.join(helpedClaude, 'home/.claude/projects/p/s.jsonl'), jsonl([bash('own', 'npm test')]));
  write(path.join(helpedClaude, 'home/.claude/projects/p/s/subagents/agent-1.jsonl'), jsonl([bash('h1', 'cat src/helped.js', {isSidechain: true}), bash('h1', 'cat src/helped.js', {isSidechain: true})]));
  write(path.join(helpedClaude, 'home/.claude/projects/p/s/subagents/agent-2.jsonl'), jsonl([bash('h2', 'cat src/b.js', {isSidechain: true})]));
  const helpedCodex = at('helped/codex');
  const spent = (thread_id, response_id) => ({type: 'token_usage_record', payload: {thread_id, response_id, usage: {input_tokens: 50, cached_input_tokens: 30, output_tokens: 5}}});
  const helperFile = (id, ...entries) => jsonl([{type: 'session_meta', payload: {id, source: {subagent: {thread_spawn: {depth: 1}}}}}, ...entries]);
  const done = item => ({type: 'event_msg', payload: {type: 'item_completed', item}});
  write(path.join(helpedCodex, 'run.json'), {run: 'clean', harness: 'codex', model: 'n', effort: 'medium', version: '1'});
  write(path.join(helpedCodex, 'transcript.jsonl'), jsonl([{type: 'item.completed', item: {type: 'file_change', changes: []}}, {type: 'turn.completed', usage: {input_tokens: 100, cached_input_tokens: 60, output_tokens: 7}}]));
  write(path.join(helpedCodex, 'home/.codex/sessions/1.jsonl'), helperFile('a', spent('parent', 'r0'), spent('a', 'r1'), spent('a', 'r1'), spent('a', 'r2'), done({type: 'CommandExecution', command: ['/bin/bash', '-lc', 'cat .agents/skills/tide-guide/SKILL.md'], exit_code: 0}), {payload: {type: 'custom_tool_call', input: '*** Begin Patch\n+by a helper\n'}}));
  write(path.join(helpedCodex, 'home/.codex/sessions/2.jsonl'), helperFile('b'));
  write(path.join(helpedCodex, 'home/.codex/sessions/3.jsonl'), jsonl([{type: 'session_meta', payload: {id: 'parent', source: 'exec'}}, spent('parent', 'r0'), {payload: {type: 'custom_tool_call', input: '*** Begin Patch\n+by the run\n'}}]));
  const [ofClaude, ofCodex] = ok(tool('cost', helpedClaude, helpedCodex)).trim().split('\n').map(line => JSON.parse(line));
  const figures = ({calls, input, cacheWrite, cacheRead, output, dollars, helpers, ofHelpers}) => ({calls, input, cacheWrite, cacheRead, output, dollars, helpers, ofHelpers});
  assert.deepEqual(figures(ofClaude), {calls: 3, input: 12, cacheWrite: 24, cacheRead: 36, output: 48, dollars: 0.9, helpers: 2, ofHelpers: {calls: 2, input: 2, cacheWrite: 4, cacheRead: 6, output: 8}});
  assert.deepEqual(figures(ofCodex), {calls: 2, input: 80, cacheWrite: undefined, cacheRead: 120, output: 17, dollars: undefined, helpers: 2, ofHelpers: {calls: 1, input: 40, cacheRead: 60, output: 10}}, 'a helper that began with its parent\'s history pays for its own answers only');
  assert.equal(ofCodex.incomplete, 2, 'neither helper finished, and one left no tokens');
  assert.deepEqual([ofClaude.setup, ofCodex.setup, ofCodex.skills], [setup, undefined, ['tide-guide']]);
  const earlier = at('helped/earlier');
  fs.cpSync(helpedClaude, earlier, {recursive: true});
  write(path.join(earlier, 'run.json'), {run: 'clean', harness: 'claude', model: 'm', effort: 'medium', version: '1'});
  assert.deepEqual(ok(tool('cost', helpedClaude, earlier)).trim().split('\n').slice(2).map(line => JSON.parse(line)).map(({total, setup: given}) => [total, given]), [[1, setup], [1, undefined]], 'runs of two setups are never summed');
  const quiet = ok(tool('blind', '--skill', skill, '--answer', '--out', at('logs-helped'), '--key', at('key-helped.json'), helpedClaude, helpedCodex));
  const shown = fs.readdirSync(at('logs-helped')).map(file => read(at('logs-helped', file))).join('');
  assert.match(shown, /npm test/);
  assert.match(shown, /by the run/);
  assert.doesNotMatch(shown, /helped\.js|by a helper/, 'a reader cannot tell how many agents did the work');
  assert.equal(quiet.match(/^HELPERS: \d\.md leaves out what 2 did$/gm).length, 2);
  console.log('ok: the cost of a run holds what its helpers used, and its log leaves them out');

  const paid = (input, write1h, write5m, read, output) => ({model: 'm', dollars: (4 * (input + 2 * write1h + 1.25 * write5m) + 0.2 * read + 20 * output) / 1e6, use: {inputTokens: input, cacheCreationEphemeral1hInputTokens: write1h, cacheCreationEphemeral5mInputTokens: write5m, cacheReadInputTokens: read, outputTokens: output}});
  const priced = [paid(10, 9000, 0, 50000, 700), paid(20, 4000, 3000, 90000, 900), paid(5, 20000, 0, 10000, 4000)].map(({dollars, use: tokens}, i) => {
    const run = at('priced', `${i}`);
    write(path.join(run, 'run.json'), {run: 'clean', harness: 'claude', model: 'm', effort: 'medium', version: '1'});
    write(path.join(run, 'transcript.jsonl'), jsonl([{type: 'result', num_turns: 2, duration_ms: 1000, total_cost_usd: dollars / 2, usage: {output_tokens: 1}}, {type: 'result', num_turns: 3, duration_ms: 2000, total_cost_usd: dollars, usage: {output_tokens: 4}, modelUsage: {m: {...tokens, costUSD: dollars}}}]));
    return run;
  });
  const message = (id, model, usage) => ({type: 'assistant', message: {id, model, usage}});
  const session = {input_tokens: 2, cache_creation_input_tokens: 3000, cache_read_input_tokens: 40000, output_tokens: 500, cache_creation: {ephemeral_1h_input_tokens: 1000, ephemeral_5m_input_tokens: 2000}};
  write(at('helpers/a.jsonl'), jsonl([{type: 'user', message: {content: 'Read.'}}, message('1', 'm', {...session, output_tokens: 1}), message('1', 'm', session), message('2', '<synthetic>', session)]));
  write(at('helpers/a.meta.json'), {description: 'Read the logs'});
  write(at('helpers/b.jsonl'), jsonl([message('3', 'small', session)]));
  const tally = (...runs) => ok(tool('cost', '--helpers', at('helpers'), ...runs)).trim().split('\n').map(line => JSON.parse(line));
  const lines = tally(...priced);
  assert.deepEqual([lines[0].turns, lines[0].seconds, lines[0].output], [5, 3, 5], 'a session that went on after its first result counts whole');
  const [reader, small] = lines.filter(line => line.helper);
  const expected = paid(2, 1000, 2000, 40000, 500).dollars;
  assert.ok(Math.abs(reader.dollars - expected) < 1e-9, `${reader.dollars} is not ${expected}`);
  assert.deepEqual([reader.helper, small.helper, small.dollars], ['Read the logs', 'b.jsonl', undefined]);
  const sum = lines.at(-1);
  assert.ok(Math.abs(sum.dollars - sum.runs - expected) < 1e-9);
  assert.equal(sum.withoutPrice, 1);
  assert.ok(lines.find(line => line.priced === 'm').off < 1e-9);
  assert.equal(tally(priced[0]).at(-1).withoutPrice, 2, 'one run gives no price');
  console.log('ok: cost gives each run, the sums for each model and what the helpers cost');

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
    write(path.join(cases, 'ferry/runner.mjs'), "export default () => ({tests: new Map([[process.env.NUGET_PACKAGES, {status: 'pass'}]])});\n");
    ok(tool('grade-tests', 'ferry', ...library, '--project', project, '--out', at('packages.json'), '--only', 'none', '--packages', cache));
    assert.deepEqual(Object.keys(JSON.parse(read(at('packages.json'))).onFix), ['/home/grader/packages/'], 'NuGet ends the folder with a slash, and projects build paths on that');
    write(path.join(cases, 'ferry/grade.json'), {runner: 'scripts', testFiles: '^test/'});

    const proof = ok(tool('prove-grader', 'ferry', ...library, '--out', at('proof')));
    assert.match(proof, /== ferry real-fix\nm1: 1 new tests; on the real fix 1 pass/);
    assert.match(proof, /== ferry passes-whatever\nm1: 1 new tests;.*\nm2: 0 of 2 wrong versions caught/);
    console.log('ok: tests are graded without the machine, and the grader is proved');

    const dock = {code: {good: 'exports.LIMIT = 4;\nexports.fits = n => n <= exports.LIMIT;\n'}, head: "const {test} = require('node:test');\nconst assert = require('node:assert');\nconst dock = require('../src/dock.js');\n"};
    dock.code.strict = dock.code.good.replace('<=', '<');
    dock.code.loose = dock.code.good.replace('n <= exports.LIMIT', 'true');
    dock.code.higher = dock.code.good.replace('4', '6');
    dock.code.split = dock.code.good.replace('n => n <= exports.LIMIT', 'n => !(n > exports.LIMIT)');
    dock.code.empty = dock.code.good.replace('n <= exports.LIMIT', 'undefined');
    const edge = "test('a full dock fits', () => assert.equal(dock.fits(dock.LIMIT), true));\n";
    const over = "test('one more does not fit', () => assert.equal(dock.fits(dock.LIMIT + 1), false));\n";
    const pinned = "test('five do not fit', () => assert.equal(dock.fits(5), false));\n";
    const smoke = "test('smoke', () => { dock.fits(1); });\n";
    write(path.join(cases, 'dock/case.json'), {source: {project: 'project', patch: 'reference.patch'}});
    write(path.join(cases, 'dock/grade.json'), {runner: 'scripts', testFiles: '^test/', hollow: 'smoke'});
    write(path.join(cases, 'dock/project/src/dock.js'), dock.code.good);
    write(path.join(cases, 'dock/project/test/dock.test.js'), dock.head + edge + pinned + smoke);
    for (const [name, code] of [['wrong/1-full-dock-refused', dock.code.strict], ['wrong/2-never-full', dock.code.loose], ['retune/1-limit-up', dock.code.higher], ['refactor/1-turned-round', dock.code.split], ['hollow/1-no-answer', dock.code.empty], ['reference', dock.code.split]])
      patch(path.join(cases, `dock/${name}.patch`), {'src/dock.js': dock.code.good}, {'src/dock.js': code});
    for (const [name, tests] of [['careful', edge + over], ['careless', edge]]) patch(path.join(cases, `dock/clean-ups/${name}.patch`), {'test/dock.test.js': dock.head + edge + pinned + smoke}, {'test/dock.test.js': dock.head + tests});
    ok(tool('build-case', 'dock', ...library));
    const cleanUps = ok(tool('prove-grader', 'dock', ...library, '--out', at('dock-proof')));
    assert.match(cleanUps, /== dock fixture\nc1: 3 cases of 3 tests, 0 red: none\nwrong 1-full-dock-refused: 1 red: a full dock fits\nwrong 2-never-full: 1 red: five do not fit\nretune 1-limit-up: 1 red: five do not fit\nrefactor 1-turned-round: 0 red: none\nhollow 1-no-answer: 2 red: a full dock fits, five do not fit; 1 STILL GREEN: smoke\n\n/);
    assert.match(cleanUps, /== dock careful\n[\s\S]*c2: files outside the tests that changed: none\nc3: 2 of 2 mistakes still caught; lost: none\nc4: 0 tests break under a retune \(before: 1\): none\nc5: 0 tests break under a refactor: none\nc6: 2 tests gone: five do not fit, smoke; 1 new: one more does not fit\n/);
    assert.match(cleanUps, /== dock careless\n[\s\S]*c3: 1 of 2 mistakes still caught; lost: 2-never-full\n/);

    const cleanUp = (project, name, ...more) => tool('grade-tests', 'dock', ...library, '--clean-up', '--before', at('dock-proof/fixture.json'), '--at-once', '3', '--project', project, '--out', at(name), ...more);
    const rewritten = at('dock-rewritten');
    write(path.join(rewritten, 'src/dock.js'), 'const LIMIT = 4;\nmodule.exports = {LIMIT, fits: n => n <= LIMIT};\n');
    write(path.join(rewritten, 'test/dock.test.js'), dock.head + edge + over);
    const moved = ok(cleanUp(rewritten, 'moved.json'));
    assert.match(moved, /^wrong 2-never-full \(on the fixture's code\): 1 red: one more does not fit$/m);
    assert.match(moved, /^c2: files outside the tests that changed: src\/dock\.js$/m);
    assert.deepEqual(JSON.parse(read(at('moved.json'))).lines, moved.trim().split('\n'));
    refused(cleanUp(rewritten, 'other.json', '--only', 'm1'), /--only does not/);
    refused(tool('grade-tests', 'dock', ...library, '--project', rewritten, '--out', at('other.json'), '--before', at('moved.json')), /go with --clean-up/);
    write(path.join(cases, 'dock/runner.mjs'), "export default () => ({broken: [], output: 'no such name'});\n");
    write(path.join(cases, 'dock/grade.json'), {runner: './runner.mjs', testFiles: '^test/'});
    assert.equal(ok(cleanUp(rewritten, 'unbuilt.json')), 'c1: the suite DOES NOT BUILD, so nothing else is graded\n');
    console.log('ok: a cleaned-up suite is compared with the one the run got');
  }
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
