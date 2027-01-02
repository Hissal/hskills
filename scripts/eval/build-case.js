#!/usr/bin/env node
'use strict';
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {parse, need, caseFolder, readJson, main} = require('./case-library.js');

const HELP = `USAGE: node scripts/eval/build-case.js <case> --cases <case library> --built <dir> [--clone <clone of the source repository>]
--clone: needed when the case replays commits of a repository
WRITES: <dir>/<case>/fixture (what a run gets) and reference (the fixture with the real fix and its tests); prompt.md; skills (what the case
        installs in every arm), stand-ins and upstream (a repository, served for the case's remote) when the case has them.
        A case with source.base and source.head gives a finished change to judge: its fixture is a repository with the base on main, the change as the
        one commit of the branch change, and the branch checkout standing on it. It has no reference
        Nothing is written there until the case is whole and holds no word that source.leaks forbids
EXIT: 0 built; 2 invalid input or a failed step, which leaves no <dir>/<case>
DOCS: docs/behavioural-evals.md`;

function run(command, args, options) {
  const result = spawnSync(command, args, {maxBuffer: 1 << 30, ...options});
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed: ${result.error?.message || result.stderr}`);
  return result.stdout;
}

const NO_LFS = ['-c', 'filter.lfs.smudge=cat', '-c', 'filter.lfs.clean=cat', '-c', 'filter.lfs.process=', '-c', 'filter.lfs.required=false'];
const git = (cwd, args, {env, ...options} = {}) => run('git', [...NO_LFS, '-c', 'user.name=Dev', '-c', 'user.email=dev@example.invalid', ...args], {cwd, env: {...process.env, GIT_CONFIG_GLOBAL: '/dev/null', ...env}, ...options}).toString();

function buildChange({clone, source, install, out, fixture}) {
  if (!source.title) throw new Error('source.title is required: it is the message of the change\'s commit');
  const from = path.resolve(clone);
  const index = path.join(out, 'index');
  const place = (commit, into, paths) => {
    fs.rmSync(index, {force: true});
    const env = {GIT_INDEX_FILE: index};
    git(from, ['read-tree', commit], {env});
    git(from, ['checkout-index', '-z', '--stdin', `--prefix=${into}/`], {env: {...env, GIT_WORK_TREE: out}, input: git(from, ['ls-files', '-z', '--', ...paths], {env})});
  };
  const paths = [...(source.only || ['.']), ...[...(source.leaveOut || []), ...install].map(one => `:(exclude)${one}`)];
  const date = git(from, ['show', '-s', '--format=%cI', source.head]).trim();
  const commit = (sha, message) => {
    for (const entry of fs.readdirSync(fixture)) if (entry !== '.git') fs.rmSync(path.join(fixture, entry), {recursive: true});
    place(sha, fixture, paths);
    git(fixture, ['add', '-A', '--force']);
    git(fixture, ['commit', '-q', '--no-verify', '--no-gpg-sign', '-m', message], {env: {GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date}});
  };
  fs.mkdirSync(fixture, {recursive: true});
  git(fixture, ['init', '-q', '-b', 'main']);
  commit(source.base, 'The project before the change');
  git(fixture, ['switch', '-q', '-c', 'change']);
  commit(source.head, source.title);
  git(fixture, ['switch', '-q', '-c', 'checkout']);
  for (const dir of install) {
    place(source.head, path.join(out, 'installed'), [dir]);
    fs.cpSync(path.join(out, 'installed', dir), path.join(out, 'skills', path.basename(dir)), {recursive: true});
  }
  fs.rmSync(path.join(out, 'installed'), {recursive: true, force: true});
  fs.rmSync(index, {force: true});

  const changed = (cwd, a, b, extra) => git(cwd, ['diff', '--no-ext-diff', '--no-renames', '--numstat', a, b, ...extra]).split('\n').sort().join('\n');
  if (changed(fixture, 'main', 'change', []) !== changed(from, source.base, source.head, ['--', ...paths])) throw new Error('the change in the fixture differs from the real one');
}

function refuseLeaks({source, remote, out}) {
  if (!source.leaks?.length) return;
  const fixture = path.join(out, 'fixture');
  const upstream = path.join(out, 'upstream');
  const prompt = path.join(out, 'prompt.md');
  const history = repository => git(repository, ['log', '--branches', '-p', '--no-ext-diff', '--no-textconv', '--no-renames', '--format=%B']).replace(/^[+-]/gm, '');
  const folders = [['the fixture', fixture], ['the skills of the case', path.join(out, 'skills')], ['the upstream', upstream], ['the stand-ins', path.join(out, 'stand-ins')]].filter(([, dir]) => fs.existsSync(dir));
  const files = dir => fs.readdirSync(dir, {recursive: true, withFileTypes: true}).map(entry => path.relative(dir, path.join(entry.parentPath, entry.name))).filter(file => file.split(path.sep)[0] !== '.git');
  const texts = [['the prompt', fs.existsSync(prompt) ? fs.readFileSync(prompt) : ''], ['the remote', remote || ''], ...folders.map(([name, dir]) => [`a path of ${name}`, files(dir).join('\n')]),
    ...(source.base ? [['the commits', history(fixture)]] : []), ...(remote ? [['the commits of the upstream', history(upstream)]] : [])];
  const search = (name, args, options) => {
    const {status, stdout, stderr, error} = spawnSync('grep', ['-niE', ...args], {encoding: 'utf8', maxBuffer: 1 << 30, ...options});
    if (status !== 1) throw new Error(`${name} holds ${args[1]}, which source.leaks forbids:\n${(stdout || stderr || error.message).split('\n').slice(0, 5).map(line => line.slice(0, 300)).join('\n')}`);
  };
  for (const word of source.leaks) {
    for (const [name, text] of texts) search(name, ['-e', word, '-a'], {input: text});
    for (const [name, dir] of folders) search(name, ['-e', word, '-r', '--binary-files=without-match', '--exclude-dir=.git', '.'], {cwd: dir, env: {...process.env, LC_ALL: 'C'}});
  }
}

function removeWithEmptyParents(root, dir) {
  fs.rmSync(path.join(root, dir), {recursive: true});
  for (let up = path.dirname(dir); up !== '.' && !fs.readdirSync(path.join(root, up)).length; up = path.dirname(up)) fs.rmdirSync(path.join(root, up));
}

function buildFix({clone, folder, source, install, out, fixture, reference}) {
  if (source.project) fs.cpSync(path.join(folder, source.project), fixture, {recursive: true});
  else {
    fs.mkdirSync(fixture, {recursive: true});
    run('tar', ['-x', '-C', fixture], {input: run('git', ['-C', clone, 'archive', source.parent, ...(source.only || [])])});
  }
  for (const dir of install) {
    fs.cpSync(path.join(fixture, dir), path.join(out, 'skills', path.basename(dir)), {recursive: true});
    removeWithEmptyParents(fixture, dir);
  }
  fs.cpSync(fixture, reference, {recursive: true});
  if (source.patch) run('git', ['apply', '--whitespace=nowarn', path.join(folder, source.patch)], {cwd: reference});
  else if (source.project) fs.cpSync(path.join(folder, 'reference'), reference, {recursive: true});
  else for (const file of source.fixFiles) {
    fs.mkdirSync(path.dirname(path.join(reference, file)), {recursive: true});
    fs.writeFileSync(path.join(reference, file), run('git', ['-C', clone, 'show', `${source.fix}:${file}`]));
  }
}

function build(args) {
  const {options, rest: [name]} = parse(args, {single: ['cases', 'built', 'clone']});
  need(options, 'cases', 'built');
  const folder = caseFolder(options.cases, name);
  const {source, install = [], remote, standIns} = readJson(folder, 'case.json');
  if (!source.project) need(options, 'clone');
  const finished = path.resolve(options.built, name);
  if (fs.existsSync(finished)) throw new Error(`${finished} already exists`);
  fs.mkdirSync(path.dirname(finished), {recursive: true});
  const out = fs.mkdtempSync(`${finished}.unfinished-`);
  try {
    fill({options, folder, source, install, remote, standIns, out});
    refuseLeaks({source, remote, out});
    fs.renameSync(out, finished);
  } catch (error) {
    fs.rmSync(out, {recursive: true, force: true});
    throw error;
  }
  console.log(`BUILT: ${finished}`);
}

function fill({options, folder, source, install, remote, standIns, out}) {
  const [fixture, reference, upstream] = ['fixture', 'reference', 'upstream'].map(kind => path.join(out, kind));

  // A run gets these copies, so nothing reaches it that the leak check did not read.
  const prompt = path.join(folder, 'prompt.md');
  if (fs.existsSync(prompt)) fs.copyFileSync(prompt, path.join(out, 'prompt.md'));
  if (standIns) fs.cpSync(path.join(folder, standIns), path.join(out, 'stand-ins'), {recursive: true, dereference: true});
  if (source.base) buildChange({clone: options.clone, source, install, out, fixture});
  else buildFix({clone: options.clone, folder, source, install, out, fixture, reference});

  if (remote) {
    fs.cpSync(path.join(folder, 'upstream'), upstream, {recursive: true});
    run('git', ['init', '-q', '-b', 'main'], {cwd: upstream});
    run('git', ['add', '-A', '--force'], {cwd: upstream});
    run('git', ['-c', 'user.name=dev', '-c', 'user.email=dev@example.invalid', 'commit', '-q', '--no-verify', '--no-gpg-sign', '-m', 'one'], {cwd: upstream});
  }
}

main(HELP, build);
