#!/usr/bin/env node
'use strict';
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {parse, need, caseFolder, readJson, main} = require('./case-library.js');

const HELP = `USAGE: node scripts/eval/build-case.js <case> --cases <case library> --built <dir> [--clone <clone of the source repository>]
--clone: needed when the case replays commits of a repository
WRITES: <dir>/<case>/fixture (what a run gets) and reference (the fixture with the real fix and its tests); skills (what the case installs
        in every arm) and upstream (a repository, served for the case's remote) when the case has them
EXIT: 0 built; 2 invalid input or a failed step
DOCS: docs/behavioural-evals.md`;

function run(command, args, options) {
  const result = spawnSync(command, args, {maxBuffer: 1 << 30, ...options});
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed: ${result.error?.message || result.stderr}`);
  return result.stdout;
}

function removeWithEmptyParents(root, dir) {
  fs.rmSync(path.join(root, dir), {recursive: true});
  for (let up = path.dirname(dir); up !== '.' && !fs.readdirSync(path.join(root, up)).length; up = path.dirname(up)) fs.rmdirSync(path.join(root, up));
}

function build(args) {
  const {options, rest: [name]} = parse(args, {single: ['cases', 'built', 'clone']});
  need(options, 'cases', 'built');
  const folder = caseFolder(options.cases, name);
  const {source, install = [], remote} = readJson(folder, 'case.json');
  if (!source.project) need(options, 'clone');
  const out = path.resolve(options.built, name);
  if (fs.existsSync(out)) throw new Error(`${out} already exists`);
  const [fixture, reference, upstream] = ['fixture', 'reference', 'upstream'].map(kind => path.join(out, kind));

  if (source.project) fs.cpSync(path.join(folder, source.project), fixture, {recursive: true});
  else {
    fs.mkdirSync(fixture, {recursive: true});
    run('tar', ['-x', '-C', fixture], {input: run('git', ['-C', options.clone, 'archive', source.parent, ...(source.only || [])])});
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
    fs.writeFileSync(path.join(reference, file), run('git', ['-C', options.clone, 'show', `${source.fix}:${file}`]));
  }

  if (remote) {
    fs.cpSync(path.join(folder, 'upstream'), upstream, {recursive: true});
    run('git', ['init', '-q', '-b', 'main'], {cwd: upstream});
    run('git', ['add', '-A', '--force'], {cwd: upstream});
    run('git', ['-c', 'user.name=dev', '-c', 'user.email=dev@example.invalid', 'commit', '-q', '--no-verify', '--no-gpg-sign', '-m', 'one'], {cwd: upstream});
  }
  console.log(`BUILT: ${out}`);
}

main(HELP, build);
