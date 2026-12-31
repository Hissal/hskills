#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {parse, readJson, main} = require('./case-library.js');

const HELP = `USAGE: node scripts/eval/cost.js <run dir>...
PRINTS: one JSON line per run: its verdict, model, effort, the skills it loaded, the skill files it read, calls, tokens, and for Claude turns,
        seconds and dollars. Then, for more than one run, a line with the sums for each model and effort.
A Codex run gives no price or time, and shows a skill load only as a read of its SKILL.md. Its input leaves cached input out.
EXIT: 0 printed; 2 invalid input
DOCS: docs/behavioural-evals.md`;

const events = run => fs.readFileSync(path.join(run, 'transcript.jsonl'), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
const skillFiles = (texts, pattern) => [...new Set(texts.flatMap(text => [...text.matchAll(pattern)].map(match => match[1])))];

function codex(all) {
  const items = all.filter(event => event.type === 'item.completed').map(event => event.item);
  const commands = items.filter(item => item.type === 'command_execution');
  const read = skillFiles(commands.filter(item => item.exit_code === 0).map(item => item.command), /\.agents\/skills\/([\w./-]+\.md)/g);
  const turns = all.filter(event => event.type === 'turn.completed').map(event => event.usage);
  const sum = key => turns.reduce((total, turn) => total + (turn[key] || 0), 0);
  return {
    skills: [...new Set(read.filter(file => file.endsWith('/SKILL.md')).map(file => file.split('/')[0]))], read,
    calls: commands.length + items.filter(item => item.type === 'file_change').length,
    input: sum('input_tokens') - sum('cached_input_tokens'), cacheRead: sum('cached_input_tokens'), output: sum('output_tokens'),
  };
}

function claudeLoads(run) {
  const folder = path.join(run, 'home/.claude/projects');
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder, {recursive: true}).filter(file => file.endsWith('.jsonl'))
    .flatMap(file => fs.readFileSync(path.join(folder, file), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)))
    .flatMap(({type, message}) => type === 'user' && Array.isArray(message?.content) ? message.content : [])
    .flatMap(({text}) => /^Base directory for this skill: \S*\/([^/\s]+)\n/.exec(text || '')?.[1] ?? []);
}

function claude(all, run) {
  const uses = all.flatMap(event => event.type === 'assistant' ? event.message.content.filter(part => part.type === 'tool_use') : []);
  const result = all.findLast(event => event.type === 'result') || {};
  const usage = result.usage || {};
  return {
    skills: [...new Set([...uses.filter(use => use.name === 'Skill').map(use => use.input.skill), ...claudeLoads(run)])],
    read: skillFiles(uses.map(use => String(use.input.file_path || use.input.command || '')), /\.claude\/skills\/([\w./-]+\.md)/g),
    calls: uses.length, turns: result.num_turns, seconds: Math.round((result.duration_ms || 0) / 1000),
    input: usage.input_tokens, cacheWrite: usage.cache_creation_input_tokens, cacheRead: usage.cache_read_input_tokens, output: usage.output_tokens, dollars: result.total_cost_usd,
  };
}

function cost(args) {
  const {rest: runs} = parse(args, {});
  if (!runs.length) throw new Error('name at least one run folder');
  const totals = new Map();
  for (const run of runs) {
    const {run: verdict, model, effort, version, harness} = readJson(run, 'run.json');
    const spent = (harness === 'codex' ? codex : claude)(events(run), run);
    console.log(JSON.stringify({run, verdict, model, effort, version, ...spent}));
    const key = `${model} ${effort}`;
    const total = totals.get(key) || {total: 0, model, effort};
    total.total++;
    for (const [name, value] of Object.entries(spent)) if (typeof value === 'number') total[name] = (total[name] || 0) + value;
    totals.set(key, total);
  }
  if (runs.length > 1) for (const total of totals.values()) console.log(JSON.stringify(total));
}

main(HELP, cost);
