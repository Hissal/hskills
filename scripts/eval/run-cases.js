#!/usr/bin/env node
'use strict';
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {parse, need, pairs, caseFolder, readJson, main} = require('./case-library.js');

const HELP = `USAGE: node scripts/eval/run-cases.js --cases <case library> --built <dir of build-case.js> --runs <dir> --harness claude|codex --model <id> --effort <level>
         [--arm <name>=<skill folder>]... [--invoke <skill>] [--home <name>=<dir>]... [--at-once <n>] [--timeout <minutes>] [--harness-bin <path>] <case>/<arm>/<n>...
--arm: a skill the arm installs beside the case's own; repeat the name for an arm with several. The arm none installs no other
--invoke: start the prompt with a call to this skill in every arm but none, for a skill that loads only when the user names it
--home: the folder a case's "home" names, copied into the session's home, such as a package cache
--at-once: how many runs may go at the same time (3); --timeout: minutes for one run (45)
WRITES: <runs>/<case>/<arm>/<n>, as isolate.js does. A run that has a run.json there is left alone, a void one too
EXIT: 0 every run clean; 1 a run void; 2 a run failed or refused, or invalid input, which starts no run
DOCS: docs/behavioural-evals.md`;

function command(id, options, arms, homes) {
  const [name, arm, n] = id.split('/');
  if (!name || !arm || !/^\d+$/.test(n || '')) throw new Error(`${id} is not <case>/<arm>/<n>`);
  const folder = caseFolder(options.cases, name);
  const built = path.resolve(options.built, name);
  for (const part of ['fixture', 'prompt.md']) if (!fs.existsSync(path.join(built, part))) throw new Error(`${built} holds no ${part}; build the case first`);
  if (arm !== 'none' && !arms.some(([label]) => label === arm)) throw new Error(`no --arm ${arm}=<skill folder> for ${id}`);
  const recipe = readJson(folder, 'case.json');
  const home = homes.get(recipe.home);
  if (recipe.home && !home) throw new Error(`${name} needs --home ${recipe.home}=<dir>`);
  const shipped = path.join(built, 'skills');
  const call = options.invoke && arm !== 'none' ? `${options.harness === 'codex' ? '$' : '/'}${options.invoke} ` : '';
  const skills = [...(fs.existsSync(shipped) ? fs.readdirSync(shipped).map(skill => path.join(shipped, skill)) : []), ...arms.filter(([label]) => label === arm).map(([, skill]) => skill)];
  return [path.join(__dirname, 'isolate.js'), '--fixture', path.join(built, 'fixture'), '--harness', options.harness, '--model', options.model, '--effort', options.effort,
    '--prompt', call + fs.readFileSync(path.join(built, 'prompt.md'), 'utf8').trim(), '--out', path.resolve(options.runs, id), '--timeout', options.timeout || '45',
    ...skills.flatMap(skill => ['--skill', skill]), ...(home ? ['--home-files', home] : []),
    ...(recipe.standIns ? ['--stand-ins', path.join(built, 'stand-ins')] : []),
    ...(recipe.remote ? ['--remote', `${recipe.remote}=${path.join(built, 'upstream')}`] : []),
    ...[recipe.network || []].flat().flatMap(host => ['--network', host]),
    ...(recipe.pushes ? ['--origin'] : []),
    ...(options['harness-bin'] ? ['--harness-bin', options['harness-bin']] : [])];
}

function launch(args) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, args, {stdio: ['ignore', 'pipe', 'pipe']});
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { output += data; });
    child.on('close', status => resolve({status: status ?? 2, output}));
  });
}

async function run(args) {
  const {options, rest: ids} = parse(args, {single: ['cases', 'built', 'runs', 'harness', 'model', 'effort', 'invoke', 'at-once', 'timeout', 'harness-bin'], repeated: ['arm', 'home']});
  need(options, 'cases', 'built', 'runs', 'harness', 'model', 'effort');
  const width = Number(options['at-once'] || 3);
  if (!Number.isInteger(width) || width < 1) throw new Error('--at-once must be a whole number above 0');
  if (!ids.length) throw new Error('name at least one <case>/<arm>/<n>');
  const arms = pairs(options.arm, 'arm');
  if (arms.some(([label]) => label === 'none')) throw new Error('the arm none installs no skill; give this one another name');
  const homes = new Map(pairs(options.home, 'home'));
  const queue = [...new Set(ids)].map(id => ({id, args: command(id, options, arms, homes)}));
  let worst = 0;
  await Promise.all(Array.from({length: width}, async () => {
    for (let next; (next = queue.shift());) {
      if (fs.existsSync(path.resolve(options.runs, next.id, 'run.json'))) { console.log(`${next.id} left alone: it has a run.json`); continue; }
      const started = Date.now();
      const {status, output} = await launch(next.args);
      worst = Math.max(worst, status);
      const lines = output.trim().split('\n');
      console.log(`${new Date().toISOString()} ${next.id} ${Math.round((Date.now() - started) / 1000)}s ${lines.find(line => /^(RUN|REFUSED|ERROR): /.test(line)) || lines[0]}`);
    }
  }));
  process.exitCode = worst;
}

main(HELP, run);
