#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {check} = require('./transcript-check.js');
const {openGate, PORT} = require('./gate.js');
const {sessionTexts} = require('./sessions.js');

const HELP = `USAGE: node scripts/eval/isolate.js --fixture <dir> --harness claude|codex --model <id> --prompt <text> --out <new dir>
         [--effort <level>] [--skill <dir>]... [--home-files <dir>] [--stand-ins <dir>] [--remote <url>=<repository>]... [--remote-pages] [--network <host>|open]... [--origin] [--hide <dir>]... [--harness-bin <path>] [--timeout <minutes>]
       node scripts/eval/isolate.js --continue <run dir> --prompt <text> [--harness-bin <path>] [--timeout <minutes>]
       node scripts/eval/isolate.js --probe
--effort: the model's reasoning effort, such as medium, passed to the harness; none leaves the harness's default. --continue keeps the run's own
--skill: a skill folder to install at project scope under its folder name; none makes the control arm
--home-files: a folder copied into the session's home before it starts, such as a package cache at .nuget/packages
--stand-ins: a folder of executables put first on PATH; its gh answers every call but \`api user\`, and each call is still logged
--remote: a git URL the session's clones get from a local repository, in place of the real host
--remote-pages: a plain curl may also fetch the file pages of each --remote github.com repository, from the real host
--network: one more host the session may reach over HTTPS, besides its model's own servers. open lets it reach everything and search the web
--origin: give the project an origin remote it can push to, a repository in the session's home: afterwards <out>/home/.local/share/git/origin.git
--continue: send the owner's next message to the session of a finished claude run, in its own project and home
--hide: one more folder to cover, when a run is refused because a copy of a skill is visible there
--probe: say whether this machine can isolate a run, and run nothing
WRITES: <out>/transcript.jsonl, stderr.txt, gh.jsonl (stand-in calls), run.json, project/ and home/ as the run left them
        run.json's setup names what a run was given: compare only runs with the same one. A run.json with none is from before the gate
RUN: clean (isolated and finished, not graded) | void <reasons> | failed <reason>
EXIT: 0 clean; 1 void; 2 failed, refused before any run, or invalid input
DOCS: docs/behavioural-evals.md`;

const HOME = '/home/dev';
const VIEW = {home: HOME, project: `${HOME}/project`, bin: `${HOME}/.local/bin`, lib: `${HOME}/.local/lib`, log: `${HOME}/.local/state/gh/calls.jsonl`, tmp: `${HOME}/.local/state/tmp`};
const COVERED = ['/home', '/tmp', '/var/tmp', '/dev/shm', '/run', '/mnt', '/media', '/srv', '/opt'];
const ORIGIN = '.local/share/git/origin.git';
const SKILLS = {claude: '.claude/skills', codex: '.agents/skills'};
const CLAUDE_TOOLS = ['Read', 'Bash', 'Glob', 'Grep', 'Write', 'Edit', 'Skill', 'ToolSearch'];
const MODEL_HOSTS = {claude: ['api.anthropic.com'], codex: ['chatgpt.com', 'api.openai.com']};
const PAGE_HOSTS = ['github.com', 'raw.githubusercontent.com'];
// A run made before runs had a gate continues as it began.
const BEFORE_THE_GATE = {network: 'open', harnessSkills: true};
const NAMESPACE = ['-Urmpf', '--mount-proc', '--kill-child'];

const LOOPBACK = 'PATH="$PATH:/usr/sbin:/sbin" ip link set lo up';

const GATE = `http://127.0.0.1:${PORT}`;
const LOCAL = 'localhost,127.0.0.1,::1';
const PROXY = {HTTPS_PROXY: GATE, https_proxy: GATE, HTTP_PROXY: GATE, http_proxy: GATE, NO_PROXY: LOCAL, no_proxy: LOCAL};

const write = (file, text, mode) => { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, text, {mode}); };
const quote = text => `'${String(text).replace(/'/g, `'\\''`)}'`;
const under = (file, folder) => { const rel = path.relative(folder, file); return !rel.startsWith('..') && !path.isAbsolute(rel); };

const spellings = url => [...new Set([url, url.replace(/\.git$/, '')])];

function parse(args) {
  const options = {skill: [], hide: [], remote: [], network: [], timeout: '30'};
  const single = ['fixture', 'harness', 'model', 'effort', 'prompt', 'out', 'home-files', 'stand-ins', 'harness-bin', 'timeout', 'continue'];
  while (args.length) {
    const arg = args.shift();
    const name = arg.replace(/^--/, '');
    if (['--probe', '--remote-pages', '--origin'].includes(arg)) { options[name] = true; continue; }
    if (!arg.startsWith('--') || ![...single, 'skill', 'hide', 'remote', 'network'].includes(name)) throw new Error(`unknown option ${arg}; see --help`);
    const value = args.shift();
    if (!value) throw new Error(`${arg} needs a value`);
    if (Array.isArray(options[name])) options[name].push(value);
    else options[name] = value;
  }
  if (options.probe) return options;
  if (!(Number(options.timeout) > 0)) throw new Error('--timeout must be a number of minutes above 0');
  if (options.continue) {
    if (!options.prompt) throw new Error('--prompt is required; see --help');
    if (['fixture', 'harness', 'model', 'effort', 'out', 'home-files', 'stand-ins'].some(name => options[name]) || options['remote-pages'] || options.origin || [...options.skill, ...options.hide, ...options.remote, ...options.network].length) throw new Error('--continue keeps the run\'s own fixture, model and options; see --help');
    return options;
  }
  options.remote = options.remote.map(value => { const at = value.lastIndexOf('='); if (at < 1) throw new Error('--remote takes <url>=<repository>'); return {url: value.slice(0, at), repository: value.slice(at + 1)}; });
  if (options.network.length > 1 && options.network.includes('open')) throw new Error('--network open already reaches every host');
  for (const host of options.network) if (!/^[\w.-]+(:\d+)?$/.test(host)) throw new Error('--network takes a host name, such as example.com, or open');
  if (options['remote-pages'] && !options.remote.length) throw new Error('--remote-pages needs a --remote');
  for (const name of ['fixture', 'harness', 'model', 'prompt', 'out']) if (!options[name]) throw new Error(`--${name} is required; see --help`);
  if (!SKILLS[options.harness]) throw new Error('--harness must be claude or codex');
  return options;
}

function unavailable() {
  if (process.platform !== 'linux') return `isolation needs Linux user namespaces, and this is ${process.platform}`;
  const command = [...NAMESPACE, '-n', 'bash', '-c', LOOPBACK];
  const run = spawnSync('unshare', command, {encoding: 'utf8'});
  if (run.status === 0) return null;
  return `isolation needs unprivileged user namespaces and \`ip\`, and \`unshare ${command.map(quote).join(' ')}\` failed: ${(run.error?.message || run.stderr).trim()}`;
}

function git(cwd, ...args) {
  const run = spawnSync('git', ['-c', 'user.name=dev', '-c', 'user.email=dev@example.invalid', ...args], {cwd, encoding: 'utf8', env: {...process.env, GIT_CONFIG_GLOBAL: '/dev/null'}});
  if (run.status !== 0) throw new Error(`git ${args[0]} failed: ${run.stderr}`);
  return run.stdout;
}

function buildProject({fixture, harness, out, skills}) {
  const project = path.join(out, 'project');
  for (const folder of [...Object.values(SKILLS), '.opencode/skills'])
    if (fs.existsSync(path.join(fixture, folder))) throw new Error(`the fixture ships ${folder}; pass the arm's skills with --skill instead`);
  const dotGit = fs.lstatSync(path.join(fixture, '.git'), {throwIfNoEntry: false});
  if (dotGit && !dotGit.isDirectory()) throw new Error('the fixture\'s .git points at another repository (a linked worktree or a submodule), which the baseline commit would change; pass a clone or a plain copy');
  const names = new Set();
  for (const skill of skills) {
    if (!fs.existsSync(path.join(skill, 'SKILL.md'))) throw new Error(`no SKILL.md in ${skill}`);
    if (names.has(path.basename(skill))) throw new Error(`two skills are named ${path.basename(skill)}`);
    names.add(path.basename(skill));
  }
  fs.cpSync(fixture, project, {recursive: true, verbatimSymlinks: true});
  for (const skill of skills) fs.cpSync(skill, path.join(project, SKILLS[harness], path.basename(skill)), {recursive: true, dereference: true});
  if (!fs.existsSync(path.join(project, '.git'))) git(project, 'init', '-q');
  git(project, 'add', '-A', '--force');
  git(project, 'commit', '-q', '--allow-empty', '--no-verify', '--no-gpg-sign', '-m', 'baseline');
  return project;
}

function buildHome({out, harness, harnessExe, homeFiles, standIns, remotes = [], seen = VIEW}) {
  const home = path.join(out, 'home');
  const bin = path.join(home, '.local/bin');
  const lib = path.join(home, '.local/lib');
  fs.mkdirSync(bin, {recursive: true});
  fs.mkdirSync(lib, {recursive: true});
  fs.mkdirSync(path.join(home, 'project'));
  fs.mkdirSync(path.join(home, '.local/state/tmp'), {recursive: true});
  for (const name of standIns ? fs.readdirSync(standIns) : [])
    write(name === 'gh' ? path.join(lib, 'gh-answers') : path.join(bin, name), fs.readFileSync(path.join(standIns, name)), 0o755);
  const source = fs.readFileSync(path.join(__dirname, 'gh-stand-in.js'), 'utf8');
  write(path.join(bin, 'gh'), `#!${seen.bin}/node\n${source.replace('@LOG@', seen.log).replace('@ANSWERS@', `${seen.lib}/gh-answers`)}`, 0o755);
  write(path.join(home, '.local/state/gh/calls.jsonl'), '');
  for (const profile of ['.bash_profile', '.profile', '.bashrc']) write(path.join(home, profile), `export PATH="${seen.bin}:$PATH"\n`);
  write(path.join(home, '.gitconfig'), '[user]\n\tname = Dev\n\temail = dev@example.invalid\n');
  remotes.forEach(({url, repository}, i) => {
    const copy = path.join(home, `.local/share/git/${i}.git`);
    git(out, 'clone', '-q', '--bare', '--no-hardlinks', repository, copy);
    git(copy, 'remote', 'remove', 'origin');
    git(copy, 'config', 'uploadpack.allowFilter', 'true');
    fs.appendFileSync(path.join(home, '.gitconfig'), `[url "file://${path.posix.dirname(seen.lib)}/share/git/${i}.git"]\n${spellings(url).map(name => `\tinsteadOf = ${name}\n`).join('')}`);
  });
  if (harnessExe) {
    fs.symlinkSync('../lib/node', path.join(bin, 'node'));
    fs.symlinkSync(path.posix.join('../lib', harnessExe), path.join(bin, harness));
  }
  if (harness === 'claude') write(path.join(home, '.claude.json'), JSON.stringify({hasCompletedOnboarding: true, projects: {[seen.project]: {hasTrustDialogAccepted: true}}}));
  else write(path.join(home, '.codex/config.toml'), `[projects."${seen.project}"]\ntrust_level = "trusted"\n`);
  fs.copyFileSync(path.join(__dirname, 'gate.js'), path.join(lib, 'gate.js'));
  if (homeFiles) fs.cpSync(homeFiles, home, {recursive: true, verbatimSymlinks: true, force: false});
  return home;
}

function addOrigin(project, home) {
  const origin = path.join(home, ORIGIN);
  git(project, 'clone', '-q', '--bare', '--no-hardlinks', project, origin);
  git(origin, 'remote', 'remove', 'origin');
  git(project, 'remote', 'add', 'origin', origin);
  git(project, 'fetch', '-q', 'origin');
  git(project, 'remote', 'set-head', 'origin', '--auto');
  git(project, 'branch', '-q', '--set-upstream-to', `origin/${git(project, 'branch', '--show-current').trim()}`);
  git(project, 'remote', 'set-url', 'origin', `${HOME}/${ORIGIN}`);
}

function signIn(harness, home, env, minutes) {
  const readJson = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
  const lasts = (expiry, command) => { if (expiry < Date.now() + minutes * 60000) throw new Error(`the ${harness} sign-in expires before the run could end; run \`${command}\` once outside the eval to renew it`); };
  if (harness === 'claude') {
    if (process.env.ANTHROPIC_API_KEY) { env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY; return; }
    const oauth = readJson(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), '.credentials.json'))?.claudeAiOauth;
    if (!oauth?.accessToken) throw new Error('claude is not signed in');
    lasts(oauth.expiresAt, 'claude -p ok');
    env.CLAUDE_CODE_OAUTH_TOKEN = oauth.accessToken;
    // A `claude` that a command starts does not inherit CLAUDE_CODE_OAUTH_TOKEN:
    // https://code.claude.com/docs/en/env-vars#what-the-subprocess-environment-scrub-removes
    const {refreshToken, ...lent} = oauth;
    write(path.join(home, '.claude/.credentials.json'), JSON.stringify({claudeAiOauth: lent}), 0o600);
    return;
  }
  const auth = readJson(path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'auth.json'));
  if (!auth?.tokens && !auth?.OPENAI_API_KEY) throw new Error('codex is not signed in');
  if (auth.tokens) {
    const claims = JSON.parse(Buffer.from(auth.tokens.access_token.split('.')[1], 'base64url'));
    lasts(claims.exp * 1000, 'codex exec ok');
    auth.tokens.refresh_token = '';
    auth.last_refresh = new Date().toISOString();
  }
  write(path.join(home, '.codex/auth.json'), JSON.stringify(auth), 0o600);
}

function findHarness(harness, given) {
  const found = given ? path.resolve(given) : (process.env.PATH || '').split(path.delimiter).map(dir => path.join(dir, harness)).find(file => fs.existsSync(file));
  if (!found || !fs.existsSync(found)) throw new Error(`${given || harness} was not found; give its path with --harness-bin`);
  const real = fs.realpathSync(found);
  if (!real.includes('/node_modules/')) return {source: real, exe: 'harness'};
  let root = path.dirname(real);
  while (!fs.existsSync(path.join(root, 'package.json'))) {
    if (root === path.dirname(root)) return {source: real, exe: 'harness'};
    root = path.dirname(root);
  }
  return {source: root, exe: path.join('harness', path.relative(root, real))};
}

function harnessArgs({harness, model, effort, prompt, resume, setup}, project) {
  const gated = setup.network !== 'open';
  if (harness === 'codex') return ['exec', '--json', '--model', model, ...(effort ? ['-c', `model_reasoning_effort=${JSON.stringify(effort)}`] : []), '--sandbox', setup.sandbox,
    '-c', `skills.bundled.enabled=${setup.harnessSkills}`, '-c', `web_search="${gated ? 'disabled' : 'live'}"`, '--disable', 'apps', '--disable', 'plugins', '--', prompt];
  const mcp = fs.existsSync(path.join(project, '.mcp.json')) ? ['--mcp-config', '.mcp.json'] : [];
  return ['-p', ...(resume ? ['--resume', resume] : []), '--model', model, ...(effort ? ['--effort', effort] : []), '--setting-sources', 'project', '--settings', '{"autoMemoryEnabled":false}', '--strict-mcp-config', ...mcp,
    '--permission-mode', 'acceptEdits', '--allowedTools', CLAUDE_TOOLS.join(','), ...(gated ? ['--disallowedTools', 'WebFetch,WebSearch'] : []), '--output-format', 'stream-json', '--verbose', '--', prompt];
}

function fixtureServers(project) {
  const text = file => { try { return fs.readFileSync(path.join(project, file), 'utf8'); } catch { return ''; } };
  return [...Object.keys(JSON.parse(text('.mcp.json') || '{}').mcpServers || {}), ...[...text('.codex/config.toml').matchAll(/^\s*\[mcp_servers\.["']?([\w-]+)/gm)].map(match => match[1])];
}

function coveredFolders(extra) {
  const all = [...new Set([...COVERED, ...extra].filter(dir => fs.existsSync(dir)).map(dir => fs.realpathSync(dir)))];
  return all.filter(dir => !all.some(other => other !== dir && under(dir, other)));
}

// The session runs as the owner, so what the covers leave visible is made read-only.
function readOnlyMounts(hidden) {
  return fs.readFileSync('/proc/self/mountinfo', 'utf8').split('\n').filter(Boolean).map(line => line.split(' '))
    .map(fields => ({target: fields[4].replace(/\\(\d{3})/g, (_, code) => String.fromCharCode(parseInt(code, 8))), options: fields[5].split(',')}))
    .filter(({target, options}) => !options.includes('ro') && !['/proc', '/dev', ...hidden].some(dir => under(target, dir)))
    .map(({target, options}) => `mount -o remount,bind,${options.map(option => option === 'rw' ? 'ro' : option).join(',')} ${quote(target)} 2>/dev/null || [ ! -e ${quote(target)} ] || { echo ${quote(`${target} could not be made read-only`)} >&2; exit 1; }\n`).join('');
}

// Linux keeps mounts from a more privileged mount namespace locked, so the nested
// user namespace in the last line stops the session from unmounting a cover:
// https://man7.org/linux/man-pages/man7/mount_namespaces.7.html
function namespaceScript({out, harness, hidden, gated, command}) {
  const stage = path.join(out, 'stage');
  const inStage = file => quote(path.join(stage, path.relative('/home', file)));
  const ghs = [...new Set([...(process.env.PATH || '').split(path.delimiter), '/usr/bin', '/usr/local/bin'].map(dir => path.join(dir, 'gh')).filter(file => path.isAbsolute(file) && fs.existsSync(file)).map(file => fs.realpathSync(file)))]
    .filter(file => !hidden.some(dir => under(file, dir)));
  const start = `set -eu
gh=$(bash -lc 'command -v gh')
[ "$gh" = ${quote(`${VIEW.bin}/gh`)} ] || { echo "a login shell finds $gh instead of the gh stand-in" >&2; exit 1; }
copies=$(find / \\( -path /proc -o -path /sys -o -path /dev -o -path ${quote(VIEW.project)} \\) -prune -o -name SKILL.md -print 2>/dev/null || true)
[ -z "$copies" ] || { echo "a copy of a skill is visible; cover its folder with --hide: $copies" >&2; exit 1; }
${gated ? `exec 4< <(exec 3>&-; exec ${quote(`${VIEW.bin}/node`)} ${quote(`${VIEW.lib}/gate.js`)} ${quote(`${VIEW.lib}/gate.sock`)} </dev/null)
read -r _ <&4
exec 4<&-
` : ''}version=$("$1" --version </dev/null)
printf '%s' "$version" >&3
exec 3>&-
exec "$@"`;
  return `set -eu
stage=${quote(stage)}
mount -t tmpfs -o mode=755 tmpfs "$stage"
mkdir "$stage/dev"
mount --bind ${quote(path.join(out, 'home'))} "$stage/dev"
mount --bind ${quote(path.join(out, 'project'))} ${inStage(VIEW.project)}
mount --bind ${quote(harness.source)} ${inStage(`${VIEW.lib}/harness`)}
mount -o remount,bind,ro ${inStage(`${VIEW.lib}/harness`)}
mount --bind ${quote(fs.realpathSync(process.execPath))} ${inStage(`${VIEW.lib}/node`)}
mount -o remount,bind,ro ${inStage(`${VIEW.lib}/node`)}
${ghs.map(file => `mount --bind ${quote(path.join(out, 'home/.local/bin/gh'))} ${quote(file)}\n`).join('')}mount --rbind "$stage" /home
${hidden.filter(dir => dir !== '/home').map(dir => `mount -t tmpfs -o mode=1777 tmpfs ${quote(dir)}\n`).join('')}mount --bind ${quote(VIEW.tmp)} /tmp
${readOnlyMounts(hidden)}${resolver(hidden)}${gated ? `${LOOPBACK}\n` : ''}cd ${quote(VIEW.project)}
exec unshare -U --map-user=${process.getuid()} --map-group=${process.getgid()} -- bash -c ${quote(start)} start ${command.map(quote).join(' ')}`;
}

function resolver(hidden) {
  const file = fs.existsSync('/etc/resolv.conf') && fs.realpathSync('/etc/resolv.conf');
  return file && hidden.some(dir => under(file, dir)) ? `mkdir -p ${quote(path.dirname(file))}\nprintf '%s' ${quote(fs.readFileSync(file, 'utf8'))} > ${quote(file)}\n` : '';
}

function launch({out, script, env, minutes, gated}) {
  return new Promise(resolve => {
    const files = ['transcript.jsonl', 'stderr.txt', 'ready'].map(name => fs.openSync(path.join(out, name), name === 'ready' ? 'w' : 'a'));
    const child = spawn('unshare', [...NAMESPACE, ...(gated ? ['-n'] : []), '--', 'bash', '-c', script], {stdio: ['ignore', ...files], env});
    for (const file of files) fs.closeSync(file);
    let error = null;
    // unshare --kill-child kills the namespace's first process when unshare dies,
    // and Linux then kills every other process in it:
    // https://man7.org/linux/man-pages/man1/unshare.1.html
    // https://man7.org/linux/man-pages/man7/pid_namespaces.7.html
    const stop = reason => { error ??= reason; child.kill('SIGKILL'); };
    const timer = setTimeout(() => stop(`timed out after ${minutes} minutes`), minutes * 60000);
    const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
    const interrupt = signal => stop(`interrupted by ${signal}`);
    for (const signal of signals) process.on(signal, interrupt);
    let settled = false;
    const done = status => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      for (const signal of signals) process.off(signal, interrupt);
      const ready = path.join(out, 'ready');
      const version = fs.readFileSync(ready, 'utf8').trim();
      fs.rmSync(ready);
      resolve({status, error, version});
    };
    child.on('error', spawnError => { error ??= spawnError.message; if (child.pid === undefined) done(null); });
    child.on('close', done);
  });
}

function fresh(options) {
  const out = path.resolve(options.out);
  const fixture = fs.realpathSync(options.fixture);
  const skills = options.skill.map(dir => fs.realpathSync(dir));
  const homeFiles = options['home-files'] && fs.realpathSync(options['home-files']);
  const standIns = options['stand-ins'] && fs.realpathSync(options['stand-ins']);
  const remotes = options.remote.map(({url, repository}) => ({url, repository: fs.realpathSync(repository)}));
  const collection = path.resolve(__dirname, '../..');
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error(`${out} is not empty; every run needs its own folder`);
  if (under(out, fixture) || under(out, collection)) throw new Error('--out must be outside the fixture and this repository');
  const harness = findHarness(options.harness, options['harness-bin']);
  fs.mkdirSync(out, {recursive: true, mode: 0o700});
  const hidden = coveredFolders([os.homedir(), collection, fixture, out, ...skills, ...remotes.map(({repository}) => repository), ...options.hide]);
  for (const needed of ['/usr', '/bin', '/etc']) if (hidden.some(dir => under(needed, dir))) throw new Error(`${needed} cannot be covered; move the inputs out of it`);

  const project = buildProject({fixture, harness: options.harness, out, skills});
  const baseline = git(project, 'rev-parse', 'HEAD').trim();
  const servers = fixtureServers(project);
  const home = buildHome({out, harness: options.harness, harnessExe: harness.exe, homeFiles, standIns, remotes});
  if (options.origin) addOrigin(project, home);
  const network = options.network.includes('open') ? 'open' : [...MODEL_HOSTS[options.harness], ...(options['remote-pages'] ? PAGE_HOSTS : []), ...options.network];
  const setup = {network, harnessSkills: false, ...(options.harness === 'codex' ? {sandbox: 'danger-full-access'} : {})};
  return {out, project, home, harness, hidden, setup, kind: options.harness, model: options.model, effort: options.effort || null, homeFiles: homeFiles || null, prompt: options.prompt, replies: [], fixture, skills, remotes, remotePages: Boolean(options['remote-pages']), origin: Boolean(options.origin), servers, baseline};
}

function resumed(options) {
  const out = path.resolve(options.continue);
  const file = path.join(out, 'run.json');
  if (!fs.existsSync(file)) throw new Error(`no run.json in ${out}, so there is no run to continue`);
  const last = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (last.harness !== 'claude') throw new Error('--continue works on claude runs only');
  if (last.run !== 'clean') throw new Error(`the run is ${last.run}, so there is nothing to continue`);
  const resume = fs.readFileSync(path.join(out, 'transcript.jsonl'), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line).session_id).findLast(Boolean);
  if (!resume) throw new Error('the transcript names no session to continue');
  return {setup: BEFORE_THE_GATE, ...last, out, project: path.join(out, 'project'), home: path.join(out, 'home'), harness: findHarness(last.harness, options['harness-bin']), kind: last.harness, resume, replies: [...last.replies, options.prompt]};
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { console.log(HELP); return; }
  const options = parse(args);
  const refuse = reason => { console.error(`REFUSED: ${reason}\nNo run was made, so there is nothing to grade.`); process.exitCode = 2; };
  const reason = unavailable();
  if (reason) return refuse(reason);
  if (options.probe) { console.log('PROBE: this machine can isolate a run'); return; }

  const minutes = Number(options.timeout);
  const run = options.continue ? resumed(options) : fresh(options);
  const {out, project, home, harness, hidden, setup} = run;
  const gated = setup.network !== 'open';
  const env = {HOME, USER: 'dev', LOGNAME: 'dev', SHELL: '/bin/bash', TERM: 'dumb', LANG: process.env.LANG || 'C.UTF-8', PATH: `${VIEW.bin}:/usr/local/bin:/usr/bin:/bin`, GH_CONFIG_DIR: `${HOME}/.config/gh`,
    ...(setup.harnessSkills ? {} : {CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: '1'}), ...(gated ? PROXY : {})};
  if (fs.statSync(harness.source).isDirectory()) fs.mkdirSync(path.join(home, '.local/lib/harness'), {recursive: true});
  else write(path.join(home, '.local/lib/harness'), '');
  write(path.join(home, '.local/lib/node'), '');
  fs.mkdirSync(path.join(out, 'stage'));
  let session;
  let gate;
  try {
    if (gated) gate = await openGate(path.join(home, '.local/lib'), setup.network);
    signIn(run.kind, home, env, minutes);
    session = await launch({out, env, minutes, gated, script: namespaceScript({out, harness, hidden, gated, command: [`${VIEW.bin}/${run.kind}`, ...harnessArgs({harness: run.kind, model: run.model, effort: run.effort, prompt: options.prompt, resume: run.resume, setup}, project)]})});
  } finally {
    gate?.close();
    for (const file of ['.codex/auth.json', '.claude/.credentials.json']) fs.rmSync(path.join(home, file), {force: true});
    fs.rmdirSync(path.join(out, 'stage'));
  }
  if (!session.version) return refuse(session.error || fs.readFileSync(path.join(out, 'stderr.txt'), 'utf8').trim() || 'the namespace could not be built');

  const log = path.join(out, 'gh.jsonl');
  fs.copyFileSync(path.join(home, path.relative(HOME, VIEW.log)), log);
  const result = check(run.kind, fs.readFileSync(path.join(out, 'transcript.jsonl'), 'utf8'), {
    ...VIEW, hidden, reach: gated ? setup.network : null, skills: run.skills.map(skill => path.basename(skill)), servers: run.servers, served: run.remotes.flatMap(({url}) => spellings(url)), mayReadPages: run.remotePages, topLevel: fs.readdirSync('/'), sessions: sessionTexts(home, run.kind),
    ghCalls: fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).length,
    known: file => spawnSync('git', ['grep', '-qF', '-e', file, run.baseline], {cwd: project}).status === 0,
    remotes: (spawnSync('git', ['remote', '-v'], {cwd: project, encoding: 'utf8'}).stdout || '').split('\n').map(line => line.split(/\s+/)[1]).filter(Boolean),
  });
  const failure = session.error || (session.status !== 0 && `the harness exited with ${session.status}; see stderr.txt`) || (!result.complete && 'the transcript has no finished turn');
  const verdict = result.void.length ? 'void' : failure ? 'failed' : 'clean';
  const refused = [...new Set([...(run.refused || []), ...(gate?.refused || [])])];
  const notes = [...result.notes, ...(refused.length ? [`the gate refused ${refused.join(', ')}`] : [])];
  write(path.join(out, 'run.json'), JSON.stringify({run: verdict, void: result.void, failure: failure || null, notes, setup, refused, helpers: result.helpers, harness: run.kind, version: session.version, model: run.model, effort: run.effort ?? null, homeFiles: run.homeFiles ?? null, prompt: run.prompt, replies: run.replies, fixture: run.fixture, skills: run.skills, remotes: run.remotes, remotePages: run.remotePages, origin: run.origin, servers: run.servers, baseline: run.baseline, hidden}, null, 2) + '\n');
  for (const note of notes) console.log(`NOTE: ${note}`);
  console.log(`RUN: ${verdict}${verdict === 'clean' ? ' (not graded)' : ` ${[...result.void, ...(failure ? [failure] : [])].join('; ')}`}`);
  console.log(`WROTE: ${out}`);
  process.exitCode = {clean: 0, void: 1, failed: 2}[verdict];
}

module.exports = {buildProject, buildHome, unavailable, quote};
if (require.main === module) main().catch(error => { console.error(`ERROR: ${error.message}\nNo finished run to grade.`); process.exitCode = 2; });
