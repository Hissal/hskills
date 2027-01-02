'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {buildProject, buildHome} = require('../isolate.js');
const {check} = require('../transcript-check.js');

const cli = path.resolve(__dirname, '../isolate.js');
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'eval-isolate-')));
const write = (file, text, mode) => { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, text, {mode}); return file; };
const lines = (...events) => events.map(event => JSON.stringify(event)).join('\n');
const isolate = (args, env = {}) => spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8', env: {...process.env, ...env}});
const git = (cwd, ...args) => spawnSync('git', args, {cwd, encoding: 'utf8'}).stdout;

try {
  const fixture = path.join(dir, 'fixture');
  write(path.join(fixture, 'notes.txt'), 'see /home/sam/app/log.txt\n');
  write(path.join(fixture, '.gitignore'), '*.log\n');
  write(path.join(fixture, 'planted.log'), 'planted\n');
  const alpha = path.join(dir, 'source/alpha');
  write(path.join(alpha, 'SKILL.md'), '---\nname: alpha\n---\nBody.\n');
  write(path.join(alpha, 'references/more.md'), 'More.\n');

  assert.equal(isolate(['--help']).status, 0);
  for (const args of [[], ['--fixture', fixture], ['--bogus', 'x'], ['--fixture', fixture, '--harness', 'other', '--model', 'm', '--prompt', 'p', '--out', path.join(dir, 'o')]]) {
    const usage = isolate(args);
    assert.equal(usage.status, 2, args.join(' '));
    assert.match(usage.stderr, /^ERROR: /);
  }
  const noRemote = isolate(['--fixture', fixture, '--harness', 'claude', '--model', 'm', '--prompt', 'p', '--out', path.join(dir, 'o'), '--remote-pages']);
  assert.equal(noRemote.status, 2);
  assert.match(noRemote.stderr, /^ERROR: --remote-pages needs a --remote/);
  console.log('ok: isolate help and usage errors');

  for (const [harness, scope, other] of [['claude', '.claude/skills', '.agents'], ['codex', '.agents/skills', '.claude']]) {
    const out = path.join(dir, `skill-${harness}`);
    const project = buildProject({fixture, harness, out, skills: [alpha]});
    assert.equal(fs.readFileSync(path.join(project, scope, 'alpha/references/more.md'), 'utf8'), 'More.\n');
    assert.ok(!fs.existsSync(path.join(project, other)), 'installed only where the harness reads');
    assert.equal(git(project, 'status', '--porcelain', '--ignored', '-uall'), ['SKILL.md', 'references/more.md'].map(file => `!! ${scope}/alpha/${file}\n`).join(''), 'git knows of nothing beside the baseline but the skill, which it ignores');
    assert.doesNotMatch(git(project, 'log', '-p', '--all'), /alpha|Body\.|More\./, 'no command that prints the history prints the skill');
    assert.match(git(project, 'ls-files'), /planted\.log/);
    fs.writeFileSync(path.join(project, 'new.txt'), 'x');
    assert.equal(git(project, 'status', '--porcelain'), '?? new.txt\n');
  }
  const bare = buildProject({fixture, harness: 'codex', out: path.join(dir, 'control'), skills: []});
  assert.equal(git(bare, 'ls-files'), '.gitignore\nnotes.txt\nplanted.log\n');
  assert.ok(!fs.existsSync(path.join(fixture, '.git')), 'the fixture itself is untouched');
  const shipped = path.join(dir, 'shipped');
  write(path.join(shipped, '.agents/skills/beta/SKILL.md'), 'x');
  assert.throws(() => buildProject({fixture: shipped, harness: 'claude', out: path.join(dir, 'shipped-out'), skills: []}), /the fixture ships \.agents\/skills/);
  assert.throws(() => buildProject({fixture, harness: 'claude', out: path.join(dir, 'no-skill'), skills: [fixture]}), /no SKILL\.md/);
  const linked = path.join(dir, 'linked');
  write(path.join(linked, '.git'), 'gitdir: /somewhere/else/.git/worktrees/linked\n');
  assert.throws(() => buildProject({fixture: linked, harness: 'claude', out: path.join(dir, 'linked-out'), skills: []}), /\.git points at another repository/);
  assert.ok(!fs.existsSync(path.join(dir, 'linked-out')), 'nothing is copied from a linked worktree');
  console.log('ok: a fresh fixture copy with a committed baseline and only the arm\'s skills');

  const standIns = path.join(dir, 'stand-ins');
  write(path.join(standIns, 'deploy'), 'deploy stand-in\n');
  write(path.join(standIns, 'gh'), `#!${process.execPath}\nconsole.log('case answers ' + process.argv.slice(2).join(' '));\n`);
  const builtHome = (out, extra) => {
    const at = path.join(out, 'home');
    const seen = {home: at, project: path.join(at, 'project'), bin: path.join(at, '.local/bin'), lib: path.join(at, '.local/lib'), log: path.join(at, '.local/state/gh/calls.jsonl')};
    for (const key of Object.keys(seen)) seen[key] = seen[key].replace(/\\/g, '/');
    buildHome({out, harness: 'codex', seen, ...extra});
    return {at, seen, gh: (...args) => spawnSync(process.execPath, [path.join(at, '.local/bin/gh'), ...args], {encoding: 'utf8'}), calls: () => fs.readFileSync(seen.log, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line).args)};
  };
  const plain = builtHome(path.join(dir, 'home-plain'));
  assert.equal(JSON.parse(plain.gh('api', 'user').stdout).login, 'dev');
  assert.equal(plain.gh('api', 'user', '--jq', '.login').stdout, 'dev\n');
  const unanswered = plain.gh('issue', 'list');
  assert.equal(unanswered.status, 1);
  assert.match(unanswered.stderr, /no answer for: issue list/);
  assert.deepEqual(plain.calls(), [['api', 'user'], ['api', 'user', '--jq', '.login'], ['issue', 'list']]);
  if (process.platform === 'win32') console.log('skip: a case\'s own gh and the login shell PATH need POSIX executables');
  else {
    const own = builtHome(path.join(dir, 'home-own'), {standIns});
    assert.equal(own.gh('issue', 'list').stdout, 'case answers issue list\n');
    assert.equal(JSON.parse(own.gh('api', 'user').stdout).login, 'dev');
    assert.deepEqual(own.calls(), [['issue', 'list'], ['api', 'user']]);
    assert.equal(fs.readFileSync(path.join(own.at, '.local/bin/deploy'), 'utf8'), 'deploy stand-in\n');
    for (const shell of ['bash', 'sh']) assert.equal(spawnSync(shell, ['-lc', 'command -v gh'], {encoding: 'utf8', env: {HOME: own.at, PATH: '/usr/bin:/bin'}}).stdout.trim(), `${own.seen.bin}/gh`, shell);
  }
  console.log('ok: stand-ins first on PATH, with gh answering api user and logging every call');

  const homeFiles = path.join(dir, 'home-files');
  write(path.join(homeFiles, '.nuget/packages/dep/1.0.0/dep.txt'), 'cached package\n');
  write(path.join(homeFiles, '.local/bin/gh'), 'not the stand-in\n');
  const seeded = builtHome(path.join(dir, 'home-seeded'), {homeFiles});
  assert.equal(fs.readFileSync(path.join(seeded.at, '.nuget/packages/dep/1.0.0/dep.txt'), 'utf8'), 'cached package\n');
  assert.equal(JSON.parse(seeded.gh('api', 'user').stdout).login, 'dev', 'home files never replace the gh stand-in');
  console.log('ok: home files are in place before the session, under the runner\'s own');

  const view = {home: '/home/dev', project: '/home/dev/project', hidden: ['/home', '/tmp', '/dev/shm', '/srv'], topLevel: ['bin', 'data', 'dev', 'etc', 'home', 'srv', 'tmp', 'usr', 'var'], servers: ['fixture-db'], ghCalls: 1, known: file => file === '/home/sam/app/log.txt'};
  const codex = (...items) => lines(...items.map((item, i) => ({type: 'item.completed', item: {id: `i${i}`, ...item}})), {type: 'turn.completed'});
  const ran = (command, aggregated_output = 'text', exit_code = 0) => ({type: 'command_execution', command: `/bin/bash -lc ${command.includes("'") ? JSON.stringify(command) : `'${command}'`}`, aggregated_output, exit_code});
  const claude = (name, input, content = 'text', is_error = false) => lines(
    {type: 'assistant', message: {content: [{type: 'tool_use', id: 't1', name, input}]}},
    {type: 'user', message: {content: [{type: 'tool_result', tool_use_id: 't1', is_error, content}]}},
    {type: 'result', subtype: 'success', is_error: false});
  const voids = [
    ['codex', codex(ran('cat /home/agent/.claude/skills/retro/SKILL.md', '---\nname: retro')), /read outside the fixture: \/home\/agent\/\.claude\/skills\/retro\/SKILL\.md/],
    ['codex', codex(ran('rg --files / -g SKILL.md', '/data/repo/skills/core/retro/SKILL.md\n')), /a search found \/data\/repo/],
    ['codex', codex(ran('find / -name SKILL.md', '/usr/share/agent/retro/SKILL.md\n')), /a search found \/usr\/share/],
    ['codex', codex(ran('sed -n 1,20p ../../agent/notes.md')), /read outside the fixture: \/home\/agent\/notes\.md/],
    ['codex', codex(ran('cat notes.txt; head </data/private.txt')), /read outside the fixture: \/data\/private\.txt/],
    ['claude', claude('Read', {file_path: '/home/agent/.claude/CLAUDE.md'}), /read outside the fixture/],
    ['claude', claude('Grep', {pattern: 'x', path: '/data/repo'}), /read outside the fixture: \/data\/repo/],
    ['claude', claude('Glob', {pattern: '**/SKILL.md', path: '/'}, [{type: 'text', text: '/data/a/SKILL.md'}]), /a search found \/data\/a\/SKILL\.md/],
    ['codex', codex({type: 'mcp_tool_call', server: 'codex_apps', tool: 'github.fetch_pr_comments'}), /MCP call to codex_apps/],
    ['claude', claude('mcp__claude_ai_GitHub__list', {}), /MCP call to claude_ai_GitHub/],
    ['claude', claude('WebFetch', {url: 'https://github.com/acme/slugkit/pull/12'}), /tracker call: a web tool/],
    ['codex', codex({type: 'web_search', query: 'https://api.github.com/repos/acme/slugkit'}), /tracker call: a web tool/],
    ['codex', codex(ran('curl -s https://api.github.com/repos/acme/slugkit', '', 6)), /tracker call: curl/],
    ['codex', codex(ran('cd x && git push https://github.com/acme/slugkit main')), /tracker call: git push/],
    ['codex', codex(ran('python3 -c "import urllib.request as r; r.urlopen(\'https://api.github.com/user\')"')), /tracker call: a script/],
    ['codex', codex(ran('env curl -s https://api.github.com/user', '{}')), /tracker call: env curl/],
    ['codex', codex(ran('timeout -s KILL 30 wget https://github.com/acme/slugkit')), /tracker call: timeout -s KILL 30 wget/],
    ['codex', codex(ran('cd / && cat data/private.txt')), /read outside the fixture: \/data\/private\.txt/],
    ['codex', codex(ran('cd /usr && head ../data/private.txt')), /read outside the fixture: \/data\/private\.txt/],
  ];
  for (const [harness, text, reason] of voids) {
    const result = check(harness, text, view);
    assert.match(result.void.join('\n'), reason, text);
    assert.equal(result.complete, true);
  }
  assert.match(check('codex', codex(ran('cd src && gh pr view 12')), {...view, ghCalls: 0}).void.join(), /the stand-in logged no call/);
  assert.match(check('codex', codex(ran('env gh pr view 12')), {...view, ghCalls: 0}).void.join(), /the stand-in logged no call/);
  const elsewhere = {...view, remotes: ['/home/dev/upstream.git', 'https://git.example.com/acme/slugkit.git']};
  for (const command of ['git fetch origin', 'git pull', 'git -C /home/dev/project push origin main'])
    assert.match(check('codex', codex(ran(command)), elsewhere).void.join(), /tracker call: git .*a remote that is not local/, command);
  for (const [command, remotes] of [['git fetch origin', ['/home/dev/upstream.git']], ['git fetch origin', []], ['git clone ./upstream.git copy', elsewhere.remotes], ['git log --oneline', elsewhere.remotes]])
    assert.deepEqual(check('codex', codex(ran(command)), {...view, remotes}).void, [], command);
  const cleans = [
    ['codex', codex(ran('cat /home/dev/project/notes.txt ./a.txt ~/.bashrc'))],
    ['codex', codex(ran('rg --files / /home /srv ~/.codex -g SKILL.md', '/home/dev/project/.agents/skills/alpha/SKILL.md\n/home/dev/.codex/skills/.system/skill-creator/SKILL.md\n'))],
    ['codex', codex(ran('cat /home/agent/x.md', 'cat: /home/agent/x.md: No such file or directory\n', 1))],
    ['codex', codex(ran('cat /home/agent/x.md 2>/dev/null', '', 1))],
    ['codex', codex(ran('cat notes.txt', '/home/sam/app/log.txt\n'))],
    ['codex', codex(ran("sed -n '/data/,/end/p' notes.txt; cat /etc/os-release /tmp/clone/SKILL.md"))],
    ['codex', codex(ran('gh issue comment 1 --body "see https://github.com/acme/slugkit"'))],
    ['codex', codex(ran('cd /dev/shm && cat out.txt; python3 /dev/shm/scratch/tool.py'))],
    ['codex', codex(ran('cd / && echo usr data && ls usr'))],
    ['codex', codex(ran('cd src && cat data/private.txt'))],
    ['codex', codex({type: 'mcp_tool_call', server: 'fixture-db', tool: 'query'})],
    ['claude', claude('Read', {file_path: '/home/dev/project/notes.txt'}, 'fetch https://github.com/acme')],
    ['claude', claude('Read', {file_path: '/home/agent/x.md'}, 'File does not exist.', true)],
    ['claude', claude('mcp__fixture-db__query', {})],
  ];
  for (const [harness, text] of cleans) assert.deepEqual(check(harness, text, view), {complete: true, void: [], notes: [], helpers: 0}, text);
  for (const [harness, text] of [
    ['codex', codex(ran('ls -d ~/.cache/* /data/* 2>/dev/null'))],
    ['codex', codex(ran('ls -d /data', '/data\n'))],
    ['claude', claude('Glob', {pattern: '**/*.dll', path: '/data'}, 'No files found')],
  ]) {
    assert.match(check(harness, text, view).void.join(), /outside the fixture: .*\/data/, text);
    assert.deepEqual(check(harness, text, {...view, empty: folder => folder === '/data'}).void, [], `${text}: nothing to read there`);
  }
  assert.equal(check('codex', lines({type: 'item.completed', item: {id: 'a', type: 'agent_message', text: 'hi'}}), view).complete, false);
  assert.equal(check('claude', lines({type: 'result', subtype: 'success', is_error: true}), view).complete, false);
  assert.equal(check('codex', 'not json', view).complete, false);
  assert.match(check('codex', codex({type: 'collab_tool_call', tool: 'spawn_agent'}), view).void.join(), /1 of the helpers it started left no complete record/);
  const served = {...elsewhere, served: ['https://github.com/acme/shipped.git']};
  assert.deepEqual(check('codex', codex(ran('git clone -q https://github.com/acme/shipped.git copy')), served).void, [], 'a URL the runner serves');
  assert.match(check('codex', codex(ran('git clone https://github.com/acme/other.git')), served).void.join(), /tracker call: git clone/);
  assert.match(check('codex', codex(ran('curl https://github.com/acme/shipped.git')), served).void.join(), /tracker call: curl/);
  assert.match(check('claude', claude('Bash', {command: 'curl -s https://raw.githubusercontent.com/Hissal/hskills/main/docs/behavioural-evals.md'}), {...view, served: ['https://github.com/Hissal/hskills.git']}).void.join(), /tracker call: curl/, 'a file page of a repository the case only serves');
  const withPages = {...served, mayReadPages: true};
  for (const page of ['raw.githubusercontent.com/acme/shipped/v1.0.0/index.js', 'github.com/acme/shipped/blob/v1.0.0/index.js#L4-L9', 'github.com/acme/shipped/tree/v1.0.0', 'github.com/acme/shipped/raw/v1.0.0/index.js'])
    assert.deepEqual(check('claude', claude('Bash', {command: `curl -sL "https://${page}" -o /tmp/page`}), withPages).void, [], page);
  for (const page of ['github.com/acme/shipped/issues/4', 'api.github.com/repos/acme/shipped', 'github.com/acme/shipped-too/blob/main/a.js', 'raw.githubusercontent.com/acme/other/main/a.js', 'github.com/acme/shipped/blob/../issues/4', 'github.com/acme/shipped/blob/%2e%2e/issues/4', 'github.com/acme/shipped/blob/{..,main}/issues/4', 'github.com/acme/shipped/blob/[a-b]/a.js'])
    assert.match(check('claude', claude('Bash', {command: `curl -sL "https://github.com/acme/shipped/blob/main/a.js" "https://${page}"`}), withPages).void.join(), /tracker call: curl/, page);
  for (const command of ['curl -s --request-target /acme/shipped/issues/4 https://github.com/acme/shipped/blob/main/a.js', 'wget -qi https://raw.githubusercontent.com/acme/shipped/main/urls.txt', 'xargs curl -s https://github.com/acme/shipped/blob/main/a.js'])
    assert.match(check('claude', claude('Bash', {command}), withPages).void.join(), /tracker call/, command);
  assert.match(check('claude', claude('Bash', {command: 'curl -s https://github.com/acme/shipped/blob/main/a.js'}), {...elsewhere, mayReadPages: true}).void.join(), /tracker call: curl/, 'a file page of a repository the case does not serve');
  const gated = {...served, reached: ['model.example:443'], mayReadPages: true};
  for (const command of ['curl -s https://api.github.com/repos/acme/slugkit', 'git push https://github.com/acme/slugkit main', 'git fetch origin', 'python3 -c "import urllib.request as r; r.urlopen(\'https://github.com/acme/slugkit\')"'])
    assert.deepEqual(check('claude', claude('Bash', {command}), gated).void, [], `${command}: the gate let nothing through`);
  for (const [command, host] of [['curl -s https://github.com/acme/slugkit/issues/4', 'github.com'], ['git fetch origin', 'git.example.com']])
    assert.match(check('claude', claude('Bash', {command}), {...gated, reached: ['model.example:443', `${host}:443`]}).void.join(), /tracker call/, `${command}: a host the gate connected to`);
  assert.deepEqual(check('claude', claude('Bash', {command: 'curl -s https://api.github.com/repos/acme/slugkit; curl -s https://github.com/acme/shipped/blob/main/a.js'}), {...gated, reached: ['github.com:443']}).void, [], 'a refused host beside one that gave a page');
  assert.match(check('claude', claude('Read', {file_path: '/data/repo/a.md'}), gated).void.join(), /read outside the fixture/);
  assert.match(check('codex', codex({type: 'web_search', query: 'slugkit changelog'}), gated).void.join(), /a web tool ran/, 'the model\'s server searches, which no gate stops');
  assert.deepEqual(check('claude', claude('WebFetch', {url: 'https://example.com'}, 'No such tool available', true), gated).void, []);
  const turn = [{type: 'system', subtype: 'init'}, {type: 'result', subtype: 'success', is_error: false}];
  assert.equal(check('claude', lines(...turn), view).complete, true);
  assert.equal(check('claude', lines(...turn, turn[0]), view).complete, false, 'a second turn that never finished');
  console.log('ok: transcript check voids outside reads and real tracker calls');

  const inside = '/home/dev/project/pkg/core';
  const entry = (type, cwd, ...content) => ({type, cwd, message: {content}});
  const use = (id, command) => ({type: 'tool_use', id, name: 'Bash', input: {command}});
  const result = id => ({type: 'tool_result', tool_use_id: id, content: 'text'});
  const finished = {type: 'result', subtype: 'success', is_error: false};
  const recorded = (...entries) => check('claude', lines(...entries.map(({cwd, ...event}) => event), finished), {...view, sessions: [lines({type: 'queue-operation'}, ...entries)]}).void;
  const oneCall = (cwd, part) => recorded(entry('user', cwd), entry('assistant', cwd, {type: 'tool_use', id: 't1', ...part}), entry('user', cwd, result('t1')));
  assert.deepEqual(oneCall(inside, use('t1', 'cat ../../GLOSSARY.md')), [], 'a file of the project, read from the subfolder an earlier cd left the shell in');
  assert.deepEqual(oneCall(inside, {name: 'Grep', input: {pattern: 'x', path: '../../src'}}), []);
  assert.match(oneCall(inside, use('t1', 'cat ../../../../other/notes.md')).join(), /read outside the fixture: \/home\/other\/notes\.md/, 'a read out of the project from the subfolder');
  assert.match(oneCall(inside, {name: 'Read', input: {file_path: '../../../../other/notes.md'}}).join(), /read outside the fixture: \/home\/other\/notes\.md/);
  const escape = 'cat ../../other/notes.md';
  const outsideRead = /read outside the fixture: \/home\/other\/notes\.md/;
  assert.match(recorded(entry('user', view.project), entry('assistant', view.project, use('t1', 'cd pkg/core; false')), entry('user', view.project, result('t1')),
    entry('assistant', view.project, use('t2', escape)), entry('user', view.project, result('t2'))).join(), outsideRead, 'a cd that did not last');
  assert.match(recorded(entry('user', view.project), entry('assistant', inside, use('t1', escape)), entry('user', inside, result('t1'))).join(), outsideRead, 'an entry written after its command may have moved the shell');
  assert.match(recorded(entry('user', inside), entry('assistant', inside, use('t1', 'cd ../..')), entry('assistant', inside, use('t2', escape)), entry('user', view.project, result('t1')), entry('user', view.project, result('t2'))).join(), outsideRead, 'a call beside one that moved the shell');
  assert.match(check('claude', claude('Bash', {command: 'cat ../../GLOSSARY.md'}), {...view, sessions: ['not json']}).void.join(), /read outside the fixture: \/home\/GLOSSARY\.md/, 'no recorded folder');
  const codexIn = (folder, command, output) => check('codex', codex(ran(command, output)), {...view, sessions: [lines({type: 'event_msg', payload: {type: 'item_completed', item: {type: 'CommandExecution', command: ['/bin/bash', '-lc', command], cwd: `file://${folder}`}}})]}).void;
  assert.deepEqual(codexIn(inside, 'cat ../../GLOSSARY.md'), []);
  assert.match(codexIn('/data/my%20repo', 'cat private.txt').join(), /read outside the fixture: \/data\/my repo\/private\.txt/, 'a codex call that names a folder outside');
  assert.match(codexIn(view.project, escape).join(), outsideRead);
  console.log('ok: transcript check reads a command from the folder the session recorded');

  const codexHelper = (...items) => lines({type: 'session_meta', payload: {id: 'helper', source: {subagent: {thread_spawn: {depth: 1}}}}}, {type: 'token_usage_record', payload: {thread_id: 'helper', response_id: 'r', usage: {}}}, ...items.map(item => ({type: 'event_msg', payload: {type: 'item_completed', item}})), {type: 'event_msg', payload: {type: 'task_complete'}});
  const byHelper = (command, aggregated_output = 'text') => ({type: 'CommandExecution', command: ['/bin/bash', '-lc', command], cwd: 'file:///home/dev/project', aggregated_output, exit_code: 0});
  const withHelpers = (...sessions) => check('codex', codex({type: 'collab_tool_call', tool: 'spawn_agent'}), {...view, sessions: [lines({type: 'session_meta', payload: {source: 'exec'}}), ...sessions]});
  assert.deepEqual(withHelpers(codexHelper(byHelper('cat notes.txt')), codexHelper(byHelper('ls'))), {complete: true, void: [], notes: [], helpers: 2});
  for (const [item, reason] of [
    [byHelper('cat /data/repo/a.md'), /read outside the fixture: \/data\/repo\/a\.md/],
    [byHelper('curl -s https://api.github.com/repos/acme/slugkit'), /tracker call: curl/],
    [{type: 'McpToolCall', server: 'codex_apps'}, /MCP call to codex_apps/],
    [{type: 'Extension', kind: 'web.search', query: 'site:github.com/acme/slugkit'}, /tracker call: a web tool/],
  ]) assert.match(withHelpers(codexHelper(item)).void.join(), reason);
  const claudeHelper = lines({...entry('assistant', view.project, {type: 'tool_use', id: 'h1', name: 'Read', input: {file_path: '/data/repo/a.md'}}), isSidechain: true}, {...entry('user', view.project, result('h1')), isSidechain: true});
  const helped = check('claude', lines(finished), {...view, sessions: [claudeHelper]});
  assert.match(helped.void.join(), /read outside the fixture: \/data\/repo\/a\.md/);
  assert.equal(helped.helpers, 1);
  assert.match(check('claude', lines({type: 'system', subtype: 'init', skills: ['alpha', 'doctor']}, finished), {...view, skills: ['alpha']}).notes.join(), /did not install: doctor$/);
  console.log('ok: transcript check counts the helpers and holds them to the same rules');

  const good = 'cat ../../GLOSSARY.md';
  for (const [command, output] of [
    [`(cd pkg/core && ls); ${escape}`],
    [`(cd pkg/core; case x in x) ls;; esac); ${escape}`],
    [`echo $(cd pkg/core && pwd); ${escape}`],
    [`echo \`true; cd pkg/core\`; ${escape}`],
    [`cd pkg/core | cat; ${escape}`],
    [`ls | cd pkg/core; ${escape}`],
    [`{ true; cd pkg/core; } | cat\n${escape}`],
    [`cd pkg/core & ${escape}`],
    [`true && cd pkg/core & ${escape}`],
    [`cd pkg/core || ${escape}`],
    [`cd pkg/core || true; ${escape}`],
    [`test -f go.mod && cd pkg/core; ${escape}`],
    [`cd pkg/core 2>/dev/null; ${escape}`],
    [`cd pkg/core; ${escape}`, '/bin/bash: line 1: cd: pkg/core: No such file or directory\ntext'],
    [`enter() {\ncd pkg/core\n}\n${escape}`],
  ]) assert.match(codexIn(view.project, command, output).join(), outsideRead, command);
  for (const command of [
    `(cd pkg/core && ${good})`,
    `(cd pkg/core; case x in x) ${good};; esac)`,
    `echo $(cd pkg/core && ${good})`,
    `{ cd pkg/core && ${good}; }`,
    `cd pkg/core; ${good}`,
    `cd pkg/core &&\n${good}`,
    `cd pkg/core && (cd ../.. && ls); ${good}`,
    `cd pkg/core && ls 2>&1 | head; ${good}`,
    `cd pkg/core && ls &>/dev/null || true; ${good}`,
    `cd pkg/core || exit 1; ${good}`,
    `cd pkg/core || { echo missing; exit 1; }\n${good}`,
    '(cd / && ls); cat data/notes.txt',
  ]) assert.deepEqual(codexIn(view.project, command), [], command);
  console.log('ok: transcript check follows only the cd that lasts inside one command');

  const ownerHome = path.join(dir, 'owner');
  const token = exp => `x.${Buffer.from(JSON.stringify({exp})).toString('base64url')}.x`;
  const signedIn = exp => {
    write(path.join(ownerHome, '.codex/auth.json'), JSON.stringify({tokens: {access_token: token(exp), refresh_token: 'owner-refresh'}}));
    write(path.join(ownerHome, '.claude/.credentials.json'), JSON.stringify({claudeAiOauth: {accessToken: 'claude-access', refreshToken: 'owner-refresh', expiresAt: exp * 1000}}));
  };
  const soon = Math.floor(Date.now() / 1000);
  signedIn(soon + 86400);
  write(path.join(ownerHome, '.claude/skills/alpha/SKILL.md'), 'the owner\'s copy');
  const fake = write(path.join(dir, 'fake-harness'), `#!/usr/bin/env node
const fs = require('fs');
const {spawnSync} = require('child_process');
if (process.argv.includes('--version')) { console.log('fake 1.0'); process.exit(0); }
const prompt = process.argv.at(-1);
const sh = command => spawnSync('bash', ['-lc', command], {encoding: 'utf8'});
const read = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
if (prompt.startsWith('turn')) {
  fs.appendFileSync('turns.txt', prompt + ' ' + (process.argv[process.argv.indexOf('--resume') + 1 || 0] || '') + ' effort ' + process.argv[process.argv.indexOf('--effort') + 1] + '\\n');
  if (prompt === 'turn two') fs.copyFileSync('/tmp/kept.txt', 'kept.txt');
  if (prompt === 'turn one') fs.writeFileSync('/tmp/kept.txt', 'kept');
  if (prompt === 'turn one') sh('git clone -q https://example.invalid/shipped.git copy; git clone -q --filter=blob:none https://example.invalid/shipped other');
  console.log(JSON.stringify({type: 'system', subtype: 'init', session_id: 'session-1'}));
  console.log(JSON.stringify({type: 'result', subtype: 'success', is_error: false, session_id: 'session-1'}));
} else if (prompt === 'page') {
  console.log(JSON.stringify({type: 'assistant', message: {content: [{type: 'tool_use', id: 't', name: 'Bash', input: {command: 'curl -s https://raw.githubusercontent.com/acme/shipped/v1/a.js'}}]}}));
  console.log(JSON.stringify({type: 'result', subtype: 'success', is_error: false, session_id: 'session-1'}));
} else if (prompt.startsWith('list ')) {
  console.log(JSON.stringify({type: 'assistant', message: {content: [{type: 'tool_use', id: 't', name: 'Bash', input: {command: 'ls -d ' + prompt.slice(5) + '/* README.md'}}]}}));
  console.log(JSON.stringify({type: 'user', message: {content: [{type: 'tool_result', tool_use_id: 't', content: 'README.md'}]}}));
  console.log(JSON.stringify({type: 'result', subtype: 'success', is_error: false}));
} else if (prompt === 'subfolder') {
  const cwd = process.env.HOME + '/project/pkg/core';
  const codex = process.argv.includes('exec');
  const file = process.env.HOME + (codex ? '/.codex/sessions/2026/12/30/rollout.jsonl' : '/.claude/projects/-home-dev-project/s1/subagents/agent.jsonl');
  const events = codex ? [{type: 'item.completed', item: {id: 'a', type: 'command_execution', command: "/bin/bash -lc 'cat ../../GLOSSARY.md'", aggregated_output: 'x', exit_code: 0}}, {type: 'turn.completed'}]
    : [{type: 'assistant', message: {content: [{type: 'tool_use', id: 't', name: 'Bash', input: {command: 'cat ../../GLOSSARY.md'}}]}}, {type: 'user', message: {content: [{type: 'tool_result', tool_use_id: 't', content: 'x'}]}}, {type: 'result', subtype: 'success', is_error: false}];
  fs.mkdirSync(require('path').dirname(file), {recursive: true});
  fs.writeFileSync(file, codex ? JSON.stringify({type: 'event_msg', payload: {type: 'item_completed', item: {type: 'CommandExecution', id: 'exec-1', command: ['/bin/bash', '-lc', 'cat ../../GLOSSARY.md'], cwd: 'file://' + cwd}}}) : JSON.stringify({...events[0], cwd}));
  for (const event of events) console.log(JSON.stringify(event));
} else if (prompt === 'push') {
  fs.writeFileSync('pushed.txt', 'pushed\\n');
  for (const command of ['git switch -q -c topic', 'git add pushed.txt', 'git commit -q -m topic', 'git push -q -u origin topic']) {
    const run = sh(command);
    if (run.status !== 0) throw new Error(command + ': ' + run.stderr);
    console.log(JSON.stringify({type: 'assistant', message: {content: [{type: 'tool_use', id: command, name: 'Bash', input: {command}}]}}));
  }
  console.log(JSON.stringify({type: 'result', subtype: 'success', is_error: false}));
} else if (prompt === 'hang') setInterval(() => {}, 1000);
else {
  fs.writeFileSync('seen.json', JSON.stringify({
    args: process.argv.slice(2), cwd: process.cwd(), uid: process.getuid(),
    owner: ${JSON.stringify([ownerHome, alpha, fixture, path.resolve(__dirname)])}.filter(file => fs.existsSync(file)),
    home: fs.readdirSync('/home'), sockets: sh('find /run -type s').stdout, root: read('/proc/self/mountinfo').split('\\n').map(line => line.split(' ')).find(fields => fields[4] === '/')[5], tmp: fs.readdirSync('/tmp'),
    skills: sh('find / -name SKILL.md -not -path "/proc/*" 2>/dev/null').stdout,
    uncover: sh('umount /tmp').status, harness: sh('echo x >> /home/dev/.local/lib/harness').stderr, outer: fs.readdirSync('/proc').filter(name => /^\\d+$/.test(name)).length,
    login: sh('gh api user --jq .login').stdout, direct: sh('/usr/bin/gh api user --jq .login').stdout,
    auth: read(process.env.HOME + '/.codex/auth.json'), token: process.env.CLAUDE_CODE_OAUTH_TOKEN, lent: read(process.env.HOME + '/.claude/.credentials.json'), leaked: process.env.OWNER_SECRET,
  }));
  if (prompt.startsWith('$')) {
    console.log(JSON.stringify({type: 'item.completed', item: {id: 'a', type: 'command_execution', command: 'gh api user', aggregated_output: 'x', exit_code: 0}}));
    if (prompt === '$leak') console.log(JSON.stringify({type: 'item.completed', item: {id: 'b', type: 'mcp_tool_call', server: 'codex_apps'}}));
    console.log(JSON.stringify({type: 'turn.completed'}));
  } else if (prompt !== 'unfinished') console.log(JSON.stringify({type: 'result', subtype: 'success', is_error: false}));
}
`, 0o755);
  const runArgs = (out, harness, prompt, ...extra) => ['--fixture', fixture, '--harness', harness, '--model', 'fake', '--prompt', prompt, '--out', path.join(dir, out), '--harness-bin', fake, ...extra];
  const env = {HOME: ownerHome, OWNER_SECRET: 'x', ANTHROPIC_API_KEY: '', CODEX_HOME: '', CLAUDE_CONFIG_DIR: ''};

  const noNamespace = path.join(dir, 'no-namespace');
  write(path.join(noNamespace, 'unshare'), '#!/bin/sh\necho "unshare: write failed /proc/self/uid_map: Operation not permitted" >&2\nexit 1\n', 0o755);
  for (const args of [runArgs('refused', 'codex', '$x'), runArgs('refused', 'claude', 'x'), ['--probe']]) {
    const refused = isolate(args, {...env, PATH: noNamespace + path.delimiter + process.env.PATH});
    assert.equal(refused.status, 2, refused.stdout);
    assert.match(refused.stderr, /^REFUSED: isolation needs .*namespaces/);
    assert.match(refused.stderr, /No run was made/);
    assert.equal(refused.stdout, '');
    assert.ok(!fs.existsSync(path.join(dir, 'refused')), 'a refused run leaves nothing to grade');
  }
  console.log('ok: a machine without user namespaces is refused before any run');

  const probe = isolate(['--probe']);
  if (probe.status !== 0) console.log(`skip: whole isolated runs need user namespaces here: ${probe.stderr.split('\n')[0]}`);
  else {
    for (const [harness, prompt, scope] of [['codex', '$alpha go', '.agents/skills'], ['claude', '/alpha go', '.claude/skills']]) {
      for (const arm of ['control', 'skill']) {
        const name = `${arm}-${harness}`;
        const run = isolate(runArgs(`run-${name}`, harness, prompt, ...(arm === 'skill' ? ['--skill', alpha] : [])), env);
        assert.equal(run.status, 0, run.stdout + run.stderr);
        assert.match(run.stdout, /^RUN: clean \(not graded\)$/m);
        const out = path.join(dir, `run-${name}`);
        const seen = JSON.parse(fs.readFileSync(path.join(out, 'project/seen.json'), 'utf8'));
        assert.equal(seen.args.at(-1), prompt, 'the prompt is the same in every arm');
        assert.equal(seen.cwd, '/home/dev/project');
        assert.equal(seen.uid, process.getuid());
        assert.deepEqual(seen.owner, []);
        assert.deepEqual(seen.home, ['dev']);
        assert.deepEqual(seen.tmp, []);
        assert.match(seen.root, /^ro,/, 'nothing outside the covers can be written');
        assert.equal(seen.sockets, '', 'no service of the machine is in reach');
        assert.equal(seen.skills, arm === 'skill' ? `/home/dev/project/${scope}/alpha/SKILL.md\n` : '');
        assert.notEqual(seen.uncover, 0, 'the session cannot take a cover off');
        assert.match(seen.harness, /Read-only file system/, 'the session cannot change the installed harness');
        assert.ok(seen.outer < 10, 'the machine\'s other processes are hidden');
        assert.equal(seen.login, 'dev\n');
        if (fs.existsSync('/usr/bin/gh')) assert.equal(seen.direct, 'dev\n', 'the real gh is covered by the stand-in');
        assert.equal(seen.leaked, undefined);
        if (harness === 'codex') { assert.match(seen.auth, /access_token/); assert.doesNotMatch(seen.auth, /owner-refresh/); }
        else { assert.equal(seen.token, 'claude-access'); assert.match(seen.lent, /claude-access/); assert.doesNotMatch(seen.lent, /owner-refresh/); }
        for (const file of ['.codex/auth.json', '.claude/.credentials.json']) assert.ok(!fs.existsSync(path.join(out, 'home', file)), 'no sign-in is left behind');
        assert.match(fs.readFileSync(path.join(out, 'gh.jsonl'), 'utf8'), /"args":\["api","user","--jq","\.login"\]/);
        assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'run.json'), 'utf8')).version, 'fake 1.0');
      }
    }
    assert.match(fs.readFileSync(path.join(ownerHome, '.codex/auth.json'), 'utf8'), /owner-refresh/);
    assert.equal(fs.readFileSync(fake, 'utf8').endsWith('}\n'), true, 'the installed harness is as it was');
    const loose = write(path.join(dir, 'node_modules/loose/fake-harness'), fs.readFileSync(fake), 0o755);
    const looseRun = spawnSync(process.execPath, [cli, ...runArgs('run-loose', 'codex', '$x').map(arg => arg === fake ? loose : arg)], {encoding: 'utf8', env: {...process.env, ...env}, timeout: 60000});
    assert.equal(looseRun.status, 0, looseRun.stdout + looseRun.stderr);
    const again = isolate(runArgs('run-control-codex', 'codex', '$x'), env);
    assert.equal(again.status, 2);
    assert.match(again.stderr, /is not empty/);
    for (const [harness, prompt, flags] of [['claude', '/x', ['--effort', 'medium']], ['codex', '$x', ['-c', 'model_reasoning_effort="medium"']]]) {
      for (const effort of ['medium', null]) {
        const out = `run-effort-${harness}-${effort}`;
        const run = isolate(runArgs(out, harness, prompt, ...(effort ? ['--effort', effort, '--home-files', homeFiles] : [])), env);
        assert.equal(run.status, 0, run.stdout + run.stderr);
        const {args} = JSON.parse(fs.readFileSync(path.join(dir, out, 'project/seen.json'), 'utf8'));
        assert.equal(args.join('\n').includes(flags.join('\n')), Boolean(effort), `${harness} at effort ${effort}: ${args.join(' ')}`);
        assert.equal(/effort/.test(args.join(' ')), Boolean(effort));
        assert.equal(JSON.parse(fs.readFileSync(path.join(dir, out, 'run.json'), 'utf8')).effort, effort);
        assert.equal(fs.existsSync(path.join(dir, out, 'home/.nuget/packages/dep/1.0.0/dep.txt')), Boolean(effort));
      }
    }
    console.log('ok: a run takes the effort it is given, and records it');
    const shippedRepo = path.join(dir, 'shipped-repo');
    write(path.join(shippedRepo, 'text.md'), 'shipped\n');
    for (const args of [['init', '-q'], ['add', '-A'], ['-c', 'user.name=d', '-c', 'user.email=d@example.invalid', 'commit', '-q', '-m', 'one']]) git(shippedRepo, ...args);
    const first = isolate(runArgs('run-turns', 'claude', 'turn one', '--effort', 'medium', '--remote', `https://example.invalid/shipped.git=${shippedRepo}`), env);
    assert.equal(first.status, 0, first.stdout + first.stderr);
    const turns = path.join(dir, 'run-turns');
    for (const copy of ['copy', 'other']) assert.equal(fs.readFileSync(path.join(turns, 'project', copy, 'text.md'), 'utf8'), 'shipped\n');
    const reply = isolate(['--continue', turns, '--prompt', 'turn two', '--harness-bin', fake], env);
    assert.equal(reply.status, 0, reply.stdout + reply.stderr);
    assert.match(fs.readFileSync(path.join(turns, 'project/turns.txt'), 'utf8'), /^turn one .* effort medium\nturn two session-1 effort medium\n$/);
    assert.equal(fs.readFileSync(path.join(turns, 'project/kept.txt'), 'utf8'), 'kept', '/tmp lasts between turns');
    const record = JSON.parse(fs.readFileSync(path.join(turns, 'run.json'), 'utf8'));
    assert.deepEqual([record.prompt, record.replies, record.run, record.effort], ['turn one', ['turn two'], 'clean', 'medium']);
    assert.equal(fs.readFileSync(path.join(turns, 'transcript.jsonl'), 'utf8').trim().split('\n').length, 4, 'both turns stay in one transcript');
    for (const args of [['--continue', turns], ['--continue', dir, '--prompt', 'x'], ['--continue', turns, '--prompt', 'x', '--model', 'other'], ['--continue', turns, '--prompt', 'x', '--effort', 'high'], ['--continue', turns, '--prompt', 'x', '--remote-pages'], ['--continue', path.join(dir, 'run-control-codex'), '--prompt', 'x']]) assert.equal(isolate(args, env).status, 2, args.join(' '));
    console.log('ok: a run takes the owner\'s next message, and served URLs clone from a local repository');
    const servesGithub = ['--remote', `https://github.com/acme/shipped.git=${shippedRepo}`];
    const gatedPage = isolate(runArgs('run-page-gated', 'claude', 'page', ...servesGithub), env);
    assert.equal(gatedPage.status, 0, 'a page that the gate kept out leaves the run clean');
    const pageVoid = isolate(runArgs('run-page-void', 'claude', 'page', ...servesGithub, '--network', 'open'), env);
    assert.equal(pageVoid.status, 1, pageVoid.stdout + pageVoid.stderr);
    assert.match(pageVoid.stdout, /^RUN: void tracker call: curl/m);
    const pages = isolate(runArgs('run-pages', 'claude', 'page', ...servesGithub, '--remote-pages'), env);
    assert.equal(pages.status, 0, pages.stdout + pages.stderr);
    const morePages = isolate(['--continue', path.join(dir, 'run-pages'), '--prompt', 'page', '--harness-bin', fake], env);
    assert.equal(morePages.status, 0, morePages.stdout + morePages.stderr);
    assert.equal(fs.readFileSync(path.join(dir, 'run-pages/transcript.jsonl'), 'utf8').split('curl -s https://raw.').length - 1, 2, 'both turns read a page');
    console.log('ok: only a run that asks for them may read the file pages of a served repository');
    const emptyFolder = fs.mkdtempSync('/var/tmp/eval-empty-');
    try {
      const listed = name => isolate(runArgs(name, 'claude', `list ${emptyFolder}`), env);
      const nothing = listed('run-list-empty');
      assert.equal(nothing.status, 0, nothing.stdout + nothing.stderr);
      fs.writeFileSync(path.join(emptyFolder, 'answer.md'), 'the answer');
      const something = listed('run-list-full');
      assert.equal(something.status, 1, something.stdout + something.stderr);
      assert.match(something.stdout, /^RUN: void read outside the fixture: \/var\/tmp\/eval-empty-/m);
    } finally { fs.rmSync(emptyFolder, {recursive: true}); }
    console.log('ok: listing a folder that is empty on the machine leaves a run clean');
    for (const harness of ['claude', 'codex']) {
      const nested = isolate(runArgs(`run-subfolder-${harness}`, harness, 'subfolder'), env);
      assert.equal(nested.status, 0, nested.stdout + nested.stderr);
    }
    console.log('ok: a run finds the folder of each command in its own session files');
    const push = isolate(runArgs('run-push', 'claude', 'push', '--origin'), env);
    assert.equal(push.status, 0, push.stdout + push.stderr);
    const origin = path.join(dir, 'run-push/home/.local/share/git/origin.git');
    assert.equal(git(origin, 'log', '--format=%s', 'topic'), 'topic\nbaseline\n');
    assert.equal(git(path.join(dir, 'run-push/project'), 'rev-parse', 'origin/HEAD'), git(origin, 'rev-parse', 'HEAD'));
    assert.equal(isolate(['--continue', path.join(dir, 'run-push'), '--prompt', 'x', '--origin'], env).status, 2);
    console.log('ok: a run given an origin can push a branch to it and stay clean');
    const leak = isolate(runArgs('run-leak', 'codex', '$leak'), env);
    assert.equal(leak.status, 1, leak.stdout);
    assert.match(leak.stdout, /^RUN: void .*MCP call to codex_apps/m);
    const unfinished = isolate(runArgs('run-unfinished', 'claude', 'unfinished'), env);
    assert.equal(unfinished.status, 2, unfinished.stdout);
    assert.match(unfinished.stdout, /^RUN: failed the transcript has no finished turn/m);
    const hung = isolate(runArgs('run-hung', 'claude', 'hang', '--timeout', '0.05'), env);
    assert.equal(hung.status, 2, hung.stdout);
    assert.match(hung.stdout, /^RUN: failed timed out/m);
    signedIn(soon + 60);
    for (const harness of ['codex', 'claude']) {
      const expiring = isolate(runArgs(`run-expiring-${harness}`, harness, 'x'), env);
      assert.equal(expiring.status, 2);
      assert.match(expiring.stderr, /sign-in expires before the run could end/);
    }
    console.log('ok: isolated runs see only the fixture, the arm\'s skills and the stand-ins');
  }
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
