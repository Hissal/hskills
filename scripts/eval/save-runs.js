#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {parse, need, readJson, main} = require('./case-library.js');
const {spent} = require('./cost.js');

const HELP = `USAGE: node scripts/eval/save-runs.js --key <key of blind.js> --verdicts <file.json> --out <dir>
Joins what a reader decided with what each run cost and measured, so the results outlive the run folders
--verdicts: {"runs": {"1": {...}, "2": {...}}}, one entry for each label of the key. What an entry holds is up to the brief the reader got
WRITES: <dir>/<model>-<case>-<arm>-<n>.json for each run <case>/<arm>/<n>: its cost as cost.js gives it, the lines of <run dir>/grade.json when there is
        one, and the entry under "readers" with the key's file name as "batch". A file that is there keeps all it has and gets the new entry added
EXIT: 0 written; 2 invalid input, which writes nothing
DOCS: docs/behavioural-evals.md`;

function save(args) {
  const {options} = parse(args, {single: ['key', 'verdicts', 'out']});
  need(options, 'key', 'verdicts', 'out');
  const batch = path.basename(options.key, '.json');
  const verdicts = readJson(options.verdicts).runs || {};
  const saved = Object.entries(readJson(options.key)).map(([label, run]) => {
    if (!verdicts[label]) throw new Error(`${options.verdicts} has no entry for ${label}`);
    const [name, arm, n] = path.resolve(run).split(path.sep).slice(-3);
    if (!/^\d+$/.test(n)) throw new Error(`${run} is not <case>/<arm>/<n>`);
    const {run: _, ...cost} = spent(run);
    const file = path.join(options.out, `${cost.model}-${name}-${arm}-${n}.json`);
    const grade = path.join(run, 'grade.json');
    const result = fs.existsSync(file) ? readJson(file) : {case: name, arm, run: Number(n), model: cost.model, effort: cost.effort, cost, ...(fs.existsSync(grade) ? {measures: readJson(grade).lines} : {}), readers: []};
    if (result.readers.some(reader => reader.batch === batch)) throw new Error(`${file} already has the reading ${batch}`);
    result.readers.push({batch, ...verdicts[label]});
    return [file, result];
  });
  if (new Set(saved.map(([file]) => file)).size < saved.length) throw new Error('two runs of the key would share a file; save runs of the same <case>/<arm>/<n> to different folders');
  fs.mkdirSync(options.out, {recursive: true});
  for (const [file, result] of saved) fs.writeFileSync(file, JSON.stringify(result, null, 1) + '\n');
  console.log(`WROTE: ${saved.length} runs in ${options.out}`);
}

main(HELP, save);
