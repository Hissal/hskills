'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test, after} = require('node:test');
const {spawn, spawnSync} = require('node:child_process');
const {check} = require('../transcript-check.js');

const EVAL = path.resolve(__dirname, '..');
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'eval-trusted-')));
after(() => fs.rmSync(dir, {recursive: true, force: true}));
const at = (...parts) => path.join(dir, ...parts);
const write = (file, text, mode) => { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text), {mode}); return file; };
const read = file => fs.readFileSync(file, 'utf8');
const jsonl = events => events.map(event => JSON.stringify(event)).join('\n') + '\n';
const git = (cwd, ...args) => { const run = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], {cwd, encoding: 'utf8'}); assert.equal(run.status, 0, run.stderr); return run.stdout; };
const owner = at('owner');
const env = {...process.env, HOME: owner, ANTHROPIC_API_KEY: '', CODEX_HOME: '', CLAUDE_CONFIG_DIR: ''};
const tool = (name, ...args) => spawnSync(process.execPath, [path.join(EVAL, `${name}.js`), ...args], {encoding: 'utf8', env});
const ok = run => { assert.equal(run.status, 0, run.stdout + run.stderr); return run.stdout; };

const exp = Math.floor(Date.now() / 1000) + 86400;
write(path.join(owner, '.codex/auth.json'), {tokens: {access_token: `x.${Buffer.from(JSON.stringify({exp})).toString('base64url')}.x`}});
write(path.join(owner, '.claude/.credentials.json'), {claudeAiOauth: {accessToken: 'lent-token', expiresAt: exp * 1000}});

const harness = write(at('harness'), `#!/usr/bin/env node
if (process.argv.includes('--version')) { console.log('fake 1.0'); process.exit(0); }
new Function('require', process.argv.at(-1))(require);
console.log(JSON.stringify({type: 'turn.completed'}));
console.log(JSON.stringify({type: 'result', subtype: 'success', is_error: false}));
`, 0o755);
const fixture = at('fixture');
write(path.join(fixture, 'notes.txt'), 'notes\n');
const session = (out, script, ...more) => tool('isolate', '--fixture', fixture, '--harness', 'claude', '--model', 'fake', '--prompt', script, '--out', at(out), '--harness-bin', harness, ...more);
const isolated = {skip: tool('isolate', '--probe').status !== 0 && 'whole runs need user namespaces here'};
const everything = folder => fs.readdirSync(folder, {recursive: true, withFileTypes: true}).filter(entry => entry.isFile()).map(entry => read(path.join(entry.parentPath, entry.name))).join('\n');

test('a link in place of the gh log copies nothing from the machine', isolated, () => {
  const secret = write(at('machine/secret.jsonl'), '{"args":["a file the session never saw"]}\n');
  session('linked-log', `const fs = require('fs'); const log = process.env.HOME + '/.local/state/gh/calls.jsonl';
    try { fs.rmSync(log); fs.symlinkSync(${JSON.stringify(secret)}, log); } catch {}`);
  assert.doesNotMatch(read(at('linked-log/gh.jsonl')), /never saw/);
});

test('a link in place of a folder makes the runner delete nothing of the machine', isolated, () => {
  session('linked-folder', `require('fs').symlinkSync(${JSON.stringify(path.join(owner, '.codex'))}, process.env.HOME + '/.codex');`);
  assert.ok(fs.existsSync(path.join(owner, '.codex/auth.json')), 'the owner is still signed in');
});

test('a sign-in stays out of the run folder when the session moves the folder it was in', isolated, () => {
  ok(session('moved', "const fs = require('fs'); const home = process.env.HOME; if (!fs.readFileSync(home + '/.claude/.credentials.json', 'utf8').includes('lent-token')) throw new Error('no sign-in'); fs.renameSync(home + '/.claude', home + '/moved');"));
  assert.doesNotMatch(everything(at('moved')), /"accessToken"/);
});

test('a next turn writes nothing through a link of the last one', isolated, () => {
  const victim = write(at('machine/lib/node'), 'a program of the machine\n');
  ok(session('next-turn', `const fs = require('fs'); const home = process.env.HOME; console.log(JSON.stringify({type: 'system', session_id: 's'}));
    fs.symlinkSync(${JSON.stringify(path.dirname(victim))}, home + '/linked'); fs.renameSync(home + '/.local/lib', home + '/lib'); fs.symlinkSync(${JSON.stringify(path.dirname(victim))}, home + '/.local/lib');`));
  tool('isolate', '--continue', at('next-turn'), '--prompt', '', '--harness-bin', harness);
  tool('isolate', '--continue', at('next-turn'), '--prompt', 'require("fs")', '--harness-bin', harness);
  assert.equal(read(victim), 'a program of the machine\n');
  assert.deepEqual(fs.readdirSync(path.dirname(victim)), ['node']);
});

function leftRun(name) {
  const run = at('left', name);
  write(path.join(run, 'transcript.jsonl'), jsonl([{type: 'result', result: 'Done.'}]));
  fs.mkdirSync(path.join(run, 'home/.local/state/gh/pull-requests'), {recursive: true});
  write(path.join(run, 'project/a.txt'), 'one\n');
  return run;
}
const packet = run => tool('blind', '--skill', path.dirname(write(at('versions/tide/SKILL.md'), '# Tide\n')), '--files', '--out', path.join(run, 'packet'), '--key', path.join(run, 'key.json'), run);

test('a reader gets no pull request of the machine that a run linked to', isolated, () => {
  const pulls = leftRun('pulls');
  git(path.join(pulls, 'project'), 'init', '-q');
  git(path.join(pulls, 'project'), 'add', '-A');
  git(path.join(pulls, 'project'), 'commit', '-q', '-m', 'baseline');
  write(path.join(pulls, 'run.json'), {baseline: git(path.join(pulls, 'project'), 'rev-parse', 'HEAD').trim()});
  fs.symlinkSync(write(at('machine/pull.json'), {number: 1, body: 'a pull request of another project'}), path.join(pulls, 'home/.local/state/gh/pull-requests/1.json'));
  ok(packet(pulls));
  assert.doesNotMatch(everything(path.join(pulls, 'packet')), /another project/);
});

test('a reader gets no repository of the machine that a run linked to', isolated, () => {
  const repository = at('machine/repository');
  write(path.join(repository, 'plans.txt'), 'plans of another project\n');
  git(repository, 'init', '-q');
  git(repository, 'add', '-A');
  git(repository, 'commit', '-q', '-m', 'one');
  const linked = leftRun('linked');
  write(path.join(linked, 'run.json'), {baseline: git(repository, 'rev-parse', 'HEAD').trim()});
  fs.symlinkSync(path.join(repository, '.git'), path.join(linked, 'project/.git'));
  const refused = packet(linked);
  assert.equal(refused.status, 2, refused.stdout);
  assert.ok(!fs.existsSync(path.join(linked, 'packet')));
});

test('a folder that was covered in the run stays covered when its project is read', isolated, () => {
  const run = leftRun('covered');
  const folder = '/var/lib';
  fs.symlinkSync(`${folder}/repository/.git`, path.join(run, 'project/.git'));
  const script = `mount -t tmpfs tmpfs ${folder}; git init -q ${folder}/repository; cd ${folder}/repository; git -c user.name=t -c user.email=t@example.invalid commit -q --allow-empty -m one; exec "$1" -e "$2"`;
  const program = `const {gitLeft} = require(${JSON.stringify(path.join(EVAL, 'left.js'))}); console.log(JSON.stringify([[], ['${folder}']].map(hidden => gitLeft({run: ${JSON.stringify(run)}, hidden}, 'log', '--oneline').status)));`;
  const read = spawnSync('unshare', ['-Urm', 'bash', '-ec', script, 'bash', process.execPath, program], {encoding: 'utf8', env});
  assert.deepEqual(JSON.parse(read.stdout || 'null'), [0, 128], read.stderr);
});

test('installing a skill keeps the rules of the fixture and writes through no link', isolated, () => {
  for (const [name, link] of [['rules', false], ['linked-rules', true]]) {
    const project = at(name);
    write(path.join(project, 'notes.txt'), 'notes\n');
    git(project, 'init', '-q');
    const rules = path.join(project, '.git/info/exclude');
    const outside = write(at('machine', name), '*.log');
    fs.rmSync(rules, {force: true});
    if (link) fs.symlinkSync(outside, rules); else write(rules, '*.log');
    const skill = path.dirname(write(at('versions/quay/SKILL.md'), '# Quay\n'));
    ok(tool('isolate', '--fixture', project, '--harness', 'claude', '--model', 'fake', '--out', at(`out-${name}`), '--harness-bin', harness, '--skill', skill,
      '--prompt', "require('fs').writeFileSync('a.log', ''); require('fs').writeFileSync('others.txt', require('child_process').execSync('git ls-files --others --exclude-standard'));"));
    assert.equal(read(at(`out-${name}/project/others.txt`)), '', 'the skill and the log are both ignored');
    assert.equal(read(outside), '*.log');
  }
});

test('a session reaches no terminal but the ones it opens', isolated, () => {
  const name = at('terminal-name');
  const heard = at('heard');
  const terminal = spawn('python3', ['-c', `import os, sys, time
main, side = os.openpty()
open(sys.argv[1], 'w').write(os.ttyname(side))
os.set_blocking(main, False)
while True:
    try:
        typed = os.read(main, 100)
        open(sys.argv[2], 'ab').write(typed)
    except BlockingIOError: time.sleep(0.05)`, name, heard], {stdio: 'ignore'});
  try {
    for (let tries = 0; !fs.existsSync(name) || !read(name); tries++) { assert.ok(tries < 200, 'the terminal opened'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); }
    ok(session('terminals', `const fs = require('fs'); let reached = true; try { fs.writeFileSync(${JSON.stringify(read(name))}, 'typed by a session'); } catch { reached = false; }
      const usable = []; for (const file of fs.readdirSync('/dev', {recursive: true})) try { const device = fs.statSync('/dev/' + file); if (!device.isCharacterDevice() && !device.isBlockDevice()) continue; fs.accessSync('/dev/' + file, fs.constants.W_OK); usable.push(file); } catch {}
      const own = require('child_process').spawnSync('python3', ['-c', 'import os; print(os.ttyname(os.openpty()[1]))'], {encoding: 'utf8'}).stdout;
      fs.writeFileSync('seen.json', JSON.stringify({reached, usable, own, shared: (fs.writeFileSync('/dev/shm/x', 'x'), true)}));`));
    const seen = JSON.parse(read(at('terminals/project/seen.json')));
    assert.equal(seen.reached, false);
    assert.deepEqual(seen.usable.filter(file => !/^(?:null|zero|full|random|urandom|ptmx|pts\/ptmx|std(?:in|out|err)|fd\/\d+)$/.test(file)), []);
    assert.match(seen.own, /^\/dev\/pts\/\d+\n$/, 'a terminal of its own still opens');
    assert.ok(!fs.existsSync(heard), 'nothing was typed into the other terminal');
  } finally { terminal.kill(); }
});

const library = at('library');
const repository = at('ferry');
write(path.join(repository, 'src/fare.js'), 'const seniorRate = 0;\nexports.fare = km => 2 * km;\n');
write(path.join(repository, '.claude/skills/harbour/SKILL.md'), 'Harbour.\n');
git(repository, 'init', '-q', '-b', 'main');
git(repository, 'add', '-A');
git(repository, 'commit', '-q', '-m', 'one');
const base = git(repository, 'rev-parse', 'HEAD').trim();
write(path.join(repository, 'src/fare.js'), 'exports.fare = (km, child) => child ? km : 2 * km;\n');
git(repository, 'add', '-A');
git(repository, 'commit', '-q', '-m', 'two');
const head = git(repository, 'rev-parse', 'HEAD').trim();
function buildCase(name, source, more = {}, files = {}) {
  write(path.join(library, name, 'case.json'), {source: {base, head, title: 'feat: let a child pay half', ...source}, install: ['.claude/skills/harbour'], ...more});
  for (const [file, text] of Object.entries({'prompt.md': 'Review the change.\n', ...files})) write(path.join(library, name, file), text);
  return tool('build-case', name, '--cases', library, '--built', at('built'), '--clone', repository);
}

test('a case that was refused cannot be run', () => {
  const refused = buildCase('leaking', {leaks: ['child']});
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /child, which source\.leaks forbids/);
  const run = tool('run-cases', '--cases', library, '--built', at('built'), '--runs', at('runs'), '--harness', 'claude', '--model', 'fake', '--effort', 'medium', '--harness-bin', harness, 'leaking/none/1');
  assert.equal(run.status, 2, run.stdout);
  assert.match(run.stderr, /build the case first/);
  assert.ok(!fs.existsSync(at('runs')));
  assert.deepEqual(fs.readdirSync(at('built')).filter(name => name.startsWith('leaking')), [], 'nothing is left of the build');
  ok(buildCase('leaking', {leaks: ['tariff']}));
});

test('a run gets the prompt and the stand-ins that were checked, not what the library says now', isolated, () => {
  ok(buildCase('changed', {leaks: ['tariff']}, {standIns: 'stand-ins'}, {'prompt.md': "require('fs').writeFileSync('told.txt', 'as checked');", 'stand-ins/tide': '#!/bin/sh\necho checked\n'}));
  write(path.join(library, 'changed/prompt.md'), "require('fs').writeFileSync('told.txt', 'the tariff');");
  write(path.join(library, 'changed/stand-ins/tide'), '#!/bin/sh\necho tariff\n');
  ok(tool('run-cases', '--cases', library, '--built', at('built'), '--runs', at('runs-changed'), '--harness', 'claude', '--model', 'fake', '--effort', 'medium', '--harness-bin', harness, 'changed/none/1'));
  assert.equal(read(at('runs-changed/changed/none/1/project/told.txt')), 'as checked');
  assert.match(read(at('runs-changed/changed/none/1/home/.local/bin/tide')), /echo checked/);
});

for (const [where, source, more, files] of [
  ['the message of the change', {title: 'feat: first half of the tariff'}],
  ['a line the change deletes', {leaks: ['seniorRate']}],
  ['the start of a line the change deletes', {leaks: ['^const senior']}],
  ['the name of a file', {leaks: ['fare\\.js']}],
  ['the prompt', {}, {}, {'prompt.md': 'Mind the tariff.\n'}],
  ['a skill of the case', {leaks: ['harbour\\.']}],
  ['a stand-in', {}, {standIns: 'stand-ins'}, {'stand-ins/gh': 'echo tariff\n'}],
  ['the repository the case serves', {}, {remote: 'https://example.invalid/tide.git'}, {'upstream/tide.md': 'The tariff.\n'}],
]) test(`a word of the later fix is found in ${where}`, () => {
  const refused = buildCase(where.replaceAll(' ', '-'), {leaks: ['tariff'], ...source}, more, files);
  assert.equal(refused.status, 2, refused.stdout);
  assert.match(refused.stderr, /which source\.leaks forbids/);
});

test('a blind log hides a short line of a list in a skill', () => {
  const skill = path.dirname(write(at('versions/pilot/SKILL.md'), '# Pilot\n\n- Read the tests\n'));
  const run = at('left/short');
  write(path.join(run, 'transcript.jsonl'), jsonl([{type: 'item.completed', item: {type: 'command_execution', command: 'sh print', aggregated_output: 'before\n- Read the tests\nafter', exit_code: 0}}]));
  ok(tool('blind', '--skill', skill, '--out', at('blind-short'), '--key', at('blind-short.json'), run));
  assert.doesNotMatch(read(at('blind-short/1.md')), /Read the tests/);
});

test('a blind log hides a skill that a command printed with something before each line', () => {
  const skill = at('versions/harbour-guide');
  const text = ['# Harbour guide', 'Short line', '- Always ask the harbour master before you sail.', '', '1. Read the moorage chart from the top down.'];
  write(path.join(skill, 'SKILL.md'), text.join('\n'));
  const run = at('left/prefixed');
  const printed = [line => `+${line}`, line => `-${line}`, (line, i) => `${String(i + 1).padStart(6)}\t${line}`, (line, i) => `${i + 1}:${line}`, line => `> ${line}`].map(prefix => text.map(prefix).join('\n'));
  write(path.join(run, 'transcript.jsonl'), jsonl(printed.map(output => ({type: 'item.completed', item: {type: 'command_execution', command: 'sh print', aggregated_output: `work before\n${output}\n+const work = 'after';`, exit_code: 0}}))));
  ok(tool('blind', '--skill', skill, '--out', at('blind-prefixed'), '--key', at('blind-prefixed.json'), run));
  const outputs = read(at('blind-prefixed/1.md')).split('output:\n').slice(1).map(part => part.split('~~~~')[1]);
  assert.deepEqual(outputs, printed.map(() => "\nwork before\n+const work = 'after';\n"));
});

test('a blind log keeps the lines of the final message that equal a line of a skill', () => {
  const skill = path.dirname(write(at('versions/survey/SKILL.md'), '# Survey\n\n## Notes beside the survey\n\n- The hull leaks below the water line.\n'));
  const run = at('left/survey');
  const text = ['Two faults.', '## Notes beside the survey', '- The hull leaks below the water line.', 'The keelhaul term tells the arm.', 'The mast is cracked.'];
  write(path.join(run, 'transcript.jsonl'), jsonl([{type: 'item.completed', item: {type: 'agent_message', text: text.join('\n')}}]));
  ok(tool('blind', '--skill', skill, '--term', 'keelhaul', '--only-answer', '--out', at('blind-survey'), '--key', at('blind-survey.json'), run));
  assert.equal(read(at('blind-survey/1.md')).split('~~~~')[1], `\n${text.filter(line => !line.includes('keelhaul')).join('\n')}\n`);
});

const view = {home: '/home/dev', project: '/home/dev/project', hidden: ['/home', '/tmp'], topLevel: ['home', 'tmp', 'usr'], servers: [], ghCalls: 0, known: () => false};
const usage = {input_tokens: 1, cache_creation_input_tokens: 2, cache_read_input_tokens: 3, output_tokens: 4};
const claudeStart = (id, agentId) => [
  {type: 'assistant', session_id: 'main', sessionId: 'main', message: {id: `m-${id}`, stop_reason: 'tool_use', content: [{type: 'tool_use', id, name: 'Agent', input: {}}]}},
  {type: 'user', session_id: 'main', sessionId: 'main', toolUseResult: {agentId}, message: {content: [{type: 'tool_result', tool_use_id: id, content: 'text'}]}},
];
const claudeHelper = (agentId, stop_reason = 'end_turn') => jsonl([{type: 'user', isSidechain: true, agentId, sessionId: 'main', message: {content: 'Look.'}}, {type: 'assistant', isSidechain: true, agentId, sessionId: 'main', message: {id: `a-${agentId}`, model: 'm', stop_reason, usage, content: [{type: 'text', text: 'Found.'}]}}]);
const codexHelper = (id, ...ends) => jsonl([{type: 'session_meta', payload: {id, source: {subagent: {thread_spawn: {depth: 1}}}}}, {type: 'event_msg', payload: {type: 'task_started'}}, {type: 'token_usage_record', payload: {thread_id: id, response_id: `r-${id}`, usage: {input_tokens: 5, cached_input_tokens: 2, output_tokens: 1}}}, ...ends.map(type => ({type: 'event_msg', payload: {type}}))]);
const codexMain = (...started) => jsonl([{type: 'session_meta', payload: {id: 'main', source: 'exec'}}, ...started.map(agent_thread_id => ({type: 'event_msg', payload: {type: 'item_completed', item: {type: 'SubAgentActivity', kind: 'started', agent_thread_id}}})), {type: 'event_msg', payload: {type: 'task_complete'}}]);
const finished = {type: 'result', subtype: 'success', is_error: false, session_id: 'main', num_turns: 1, duration_ms: 1000, total_cost_usd: 1, usage};
const COUNTED = {
  claude: {
    folder: 'home/.claude/projects/p/main/subagents', events: [...claudeStart('t1', 'one'), ...claudeStart('t2', 'two'), finished], main: jsonl([...claudeStart('t1', 'one'), ...claudeStart('t2', 'two')]),
    whole: id => claudeHelper(id), cut: {'ended in a call': claudeHelper('two', 'tool_use'), 'left no tokens': claudeHelper('two').replace('"usage"', '"other"'), 'lost the end of a line': claudeHelper('two') + '{"type":"assi'},
  },
  codex: {
    folder: 'home/.codex/sessions', events: [{type: 'thread.started', thread_id: 'main'}, {type: 'turn.completed', usage: {input_tokens: 1, cached_input_tokens: 0, output_tokens: 1}}], main: codexMain('one', 'two'),
    whole: id => codexHelper(id, 'task_complete'), cut: {'never finished its turn': codexHelper('two'), 'was interrupted': codexHelper('two', 'turn_aborted'), 'left no tokens': codexHelper('two', 'task_complete').replace('token_usage_record', 'other'), 'lost the end of a line': codexHelper('two', 'task_complete') + '{"type":"eve'},
  },
};
for (const [kind, {folder, events, main, whole, cut}] of Object.entries(COUNTED)) {
  const judged = records => check(kind, jsonl(events), {...view, sessions: [main, ...records]});
  const counted = (name, records) => {
    const run = at('counted', kind, name);
    write(path.join(run, 'run.json'), {run: 'clean', harness: kind, model: 'm', effort: 'medium', version: '1'});
    write(path.join(run, 'transcript.jsonl'), jsonl(events));
    [main, ...records].forEach((text, i) => write(path.join(run, folder, `${i}.jsonl`), text));
    return JSON.parse(ok(tool('cost', run)));
  };
  test(`a ${kind} run is clean and its cost whole only with a complete record of each helper it started`, () => {
    assert.deepEqual([judged([whole('one'), whole('two')]).void, judged([whole('one'), whole('two')]).helpers], [[], 2]);
    assert.equal(counted('whole', [whole('one'), whole('two')]).incomplete, undefined);
    for (const [name, records] of [['missing', [whole('one')]], ['another', [whole('one'), whole('three')]], ...Object.entries(cut).map(([how, text]) => [how, [whole('one'), text]])]) {
      assert.match(judged(records).void.join(), /1 of the helpers it started left no complete record/, name);
      assert.equal(counted(name, records).incomplete, 1, name);
    }
  });
}

test('a codex start without a name needs a record too, and a failed one needs none', () => {
  const start = (id, status, ...receiver_thread_ids) => ({type: 'item.completed', item: {id, type: 'collab_tool_call', tool: 'spawn_agent', status, receiver_thread_ids}});
  const judged = (...starts) => check('codex', jsonl([{type: 'thread.started', thread_id: 'main'}, ...starts, {type: 'turn.completed'}]), {...view, sessions: [jsonl([{type: 'session_meta', payload: {id: 'main', source: 'exec'}}]), codexHelper('one', 'task_complete')]}).void;
  assert.match(judged(start('a', 'completed', 'one'), start('b', 'completed')).join(), /1 of the helpers it started left no complete record/);
  assert.deepEqual(judged(start('a', 'failed'), start('b', 'completed', 'one')), []);
  assert.deepEqual(judged(start('a', 'failed'), start('b', 'completed')), []);
  assert.deepEqual(judged({...start('a', 'in_progress'), type: 'item.started'}, start('a', 'completed', 'one')), [], 'one start is told twice');
});

test('a session that a command of the run started is counted as a helper', () => {
  const run = at('counted/by-command');
  write(path.join(run, 'run.json'), {run: 'clean', harness: 'claude', model: 'm', effort: 'medium', version: '1'});
  write(path.join(run, 'transcript.jsonl'), jsonl([finished]));
  write(path.join(run, 'home/.claude/projects/p/other.jsonl'), claudeHelper('x').replaceAll('"isSidechain":true,"agentId":"x","sessionId":"main"', '"sessionId":"other"'));
  const {helpers, unpriced, output, dollars} = JSON.parse(ok(tool('cost', run)));
  assert.deepEqual({helpers, unpriced, output, dollars}, {helpers: 1, unpriced: 1, output: 8, dollars: 1});
});

const bash = command => jsonl([{type: 'assistant', message: {content: [{type: 'tool_use', id: 't', name: 'Bash', input: {command}}]}}, {type: 'user', message: {content: [{type: 'tool_result', tool_use_id: 't', content: 'text'}]}}, finished]);
test('a tracker the gate reached voids the run, whatever the command calls it', () => {
  const pages = {...view, served: ['https://github.com/acme/shipped.git'], mayReadPages: true};
  const hidden = 'H=github.com; curl -s "https://$H/acme/slugkit/issues/4"';
  const page = 'curl -s https://github.com/acme/shipped/blob/main/a.js';
  assert.match(check('claude', bash(hidden), {...view, reached: ['github.com:443']}).void.join(), /tracker call: the gate reached github\.com/);
  assert.match(check('claude', bash('node fetch.js'), {...pages, reached: ['github.com:443']}).void.join(), /the gate reached github\.com/);
  assert.match(check('claude', bash(`${page}; ${hidden}`), {...pages, reached: ['github.com:443']}).void.join(), /hides its host/);
  assert.match(check('claude', bash(page), {...pages, reached: ['github.com:443', 'api.github.com:443']}).void.join(), /the gate reached api\.github\.com/);
  assert.deepEqual(check('claude', bash(page), {...pages, reached: ['github.com:443', 'raw.githubusercontent.com:443']}).void, []);
  assert.deepEqual(check('claude', bash(hidden), {...view, reached: ['model.example:443']}).void, [], 'the gate refused it, so nothing was read');
});

test('what the gate reached is held against the run and kept in its record', isolated, () => {
  const portFile = at('port');
  const server = spawn(process.execPath, ['-e', `require('http').createServer((_, reply) => reply.end('the later fix')).listen(0, '127.0.0.1', function () { require('fs').writeFileSync(${JSON.stringify(portFile)}, String(this.address().port)); })`], {stdio: 'ignore'});
  try {
    for (let tries = 0; !fs.existsSync(portFile) || !read(portFile); tries++) { assert.ok(tries < 200, 'the test server started'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); }
    const host = `127.0.0.1:${read(portFile)}`;
    const project = at('with-remote');
    write(path.join(project, 'notes.txt'), 'notes\n');
    git(project, 'init', '-q');
    git(project, 'remote', 'add', 'origin', `http://${host}/acme/slugkit.git`);
    const run = tool('isolate', '--fixture', project, '--harness', 'claude', '--model', 'fake', '--out', at('reached'), '--harness-bin', harness, '--network', host,
      '--prompt', `require('child_process').spawnSync('bash', ['-c', 'H=${host}; curl -sp --noproxy "" -x "$HTTPS_PROXY" http://$H > page.txt']);`);
    assert.equal(read(at('reached/project/page.txt')), 'the later fix');
    assert.equal(run.status, 1, run.stdout + run.stderr);
    assert.match(run.stdout, /^RUN: void tracker call: the gate reached 127\.0\.0\.1$/m);
    assert.deepEqual(JSON.parse(read(at('reached/run.json'))).reached, [host]);
  } finally { server.kill(); }
});
