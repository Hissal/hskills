#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {parse, readJson, main} = require('./case-library.js');
const {parsed, sessionTexts, splitSessions} = require('./sessions.js');

const HELP = `USAGE: node scripts/eval/cost.js [--helpers <folder of Claude session files>]... <run dir>...
PRINTS: one JSON line per run: its verdict, model, effort, the skills it loaded, the skill files it read, calls, tokens, and for Claude turns,
        seconds and dollars. Then, for more than one run, a line with the sums for each model, effort and setup.
        The calls and tokens are those of the whole run. When it started helpers, "helpers" says how many and "ofHelpers" what part was theirs;
        "uncounted" there is how many left no token count. "incomplete" says how many left no complete record: the calls and tokens are then too low.
        "unpriced" says how many were started by a command, such as claude -p: their tokens count, and the dollars leave them out.
        "setup" is what isolate.js gave the run, and a run from before it had a gate has none
--helpers: the sessions of the agents that wrote bars, edited or read, such as <session>/subagents under ~/.claude/projects. Prints a line for each, then
        what the runs and helpers cost together. A helper's file holds tokens and no price, so the price of its model comes from the runs: three runs of that
        model or more. "off" is the most that price misses one of those runs by. A helper of another model stays without a price, and is counted
A Codex run gives no price or time, and shows a skill load only as a read of its SKILL.md. Its input leaves cached input out.
EXIT: 0 printed; 2 invalid input
DOCS: docs/behavioural-evals.md`;

const events = run => fs.readFileSync(path.join(run, 'transcript.jsonl'), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
const skillFiles = (texts, pattern) => [...new Set(texts.flatMap(text => [...text.matchAll(pattern)].map(match => match[1])))];

const total = (list, key) => list.reduce((sum, one) => sum + (one[key] || 0), 0);

function codexHelpers(helpers) {
  const sessions = helpers.map(({entries}) => entries);
  const own = sessions.map(entries => {
    const {id} = entries.find(entry => entry.type === 'session_meta').payload;
    return [...new Map(entries.filter(({type, payload}) => type === 'token_usage_record' && payload.thread_id === id).map(({payload}) => [payload.response_id, payload.usage])).values()];
  });
  const items = sessions.flatMap(entries => entries.filter(({payload}) => payload?.type === 'item_completed').map(({payload}) => payload.item));
  const commands = items.filter(item => item.type === 'CommandExecution');
  const uncounted = own.filter(usage => !usage.length).length;
  const usage = own.flat();
  return {
    commands: commands.filter(item => item.exit_code === 0).map(item => item.command.at(-1)),
    part: {
      calls: commands.length + items.filter(item => item.type === 'FileChange').length,
      input: total(usage, 'input_tokens') - total(usage, 'cached_input_tokens'), cacheRead: total(usage, 'cached_input_tokens'), output: total(usage, 'output_tokens'), ...(uncounted ? {uncounted} : {}),
    },
  };
}

function withHelpers(numbers, {helpers, incomplete}, part) {
  const short = incomplete ? {incomplete} : {};
  if (!helpers.length) return {...numbers, ...short};
  const unpriced = 'dollars' in numbers ? helpers.filter(({byCommand}) => byCommand).length : 0;
  const added = Object.fromEntries(Object.entries(part).filter(([key]) => key in numbers).map(([key, value]) => [key, numbers[key] + value]));
  return {...numbers, ...added, helpers: helpers.length, ...short, ...(unpriced ? {unpriced} : {}), ofHelpers: part};
}

function codex(all, texts) {
  const items = all.filter(event => event.type === 'item.completed').map(event => event.item);
  const commands = items.filter(item => item.type === 'command_execution');
  const sessions = splitSessions('codex', all, texts);
  const helpers = codexHelpers(sessions.helpers);
  const read = skillFiles([...commands.filter(item => item.exit_code === 0).map(item => item.command), ...helpers.commands], /\.agents\/skills\/([\w./-]+\.md)/g);
  const turns = all.filter(event => event.type === 'turn.completed').map(event => event.usage);
  const sum = key => total(turns, key);
  return withHelpers({
    skills: [...new Set(read.filter(file => file.endsWith('/SKILL.md')).map(file => file.split('/')[0]))], read,
    calls: commands.length + items.filter(item => item.type === 'file_change').length,
    input: sum('input_tokens') - sum('cached_input_tokens'), cacheRead: sum('cached_input_tokens'), output: sum('output_tokens'),
  }, sessions, helpers.part);
}

function claudeLoads(texts) {
  return texts.flatMap(parsed)
    .flatMap(({type, message}) => type === 'user' && Array.isArray(message?.content) ? message.content : [])
    .flatMap(({text}) => /^Base directory for this skill: \S*\/([^/\s]+)\n/.exec(text || '')?.[1] ?? []);
}

// A session file holds one entry for each part of a message, each with the usage of the whole.
const answers = entries => [...new Map(entries.filter(({type, message}) => type === 'assistant' && message?.usage && message.model !== '<synthetic>').map(({message}) => [message.id, message])).values()];
const toolUses = entries => entries.flatMap(({type, message}) => type === 'assistant' && Array.isArray(message?.content) ? message.content.filter(part => part.type === 'tool_use') : []);

function claudeHelpers(helpers) {
  const entries = helpers.flatMap(helper => helper.entries);
  const usage = answers(entries).map(message => message.usage);
  const uses = toolUses(entries);
  return {
    uses,
    part: {
      calls: new Set(uses.map(use => use.id)).size, input: total(usage, 'input_tokens'), cacheWrite: total(usage, 'cache_creation_input_tokens'), cacheRead: total(usage, 'cache_read_input_tokens'), output: total(usage, 'output_tokens'),
    },
  };
}

function claude(all, texts) {
  const sessions = splitSessions('claude', all, texts);
  const helpers = claudeHelpers(sessions.helpers);
  // The transcript also shows calls of helpers, and names the call that started each.
  const ownUses = toolUses(all.filter(event => !event.parent_tool_use_id));
  const uses = [...ownUses, ...helpers.uses];
  const results = all.filter(event => event.type === 'result');
  const sum = key => total(results.map(({usage}) => usage || {}), key);
  return withHelpers({
    skills: [...new Set([...uses.filter(use => use.name === 'Skill').map(use => use.input.skill), ...claudeLoads(texts)])],
    read: skillFiles(uses.map(use => String(use.input.file_path || use.input.command || '')), /\.claude\/skills\/([\w./-]+\.md)/g),
    calls: ownUses.length, turns: total(results, 'num_turns'), seconds: Math.round(total(results, 'duration_ms') / 1000),
    input: sum('input_tokens'), cacheWrite: sum('cache_creation_input_tokens'), cacheRead: sum('cache_read_input_tokens'), output: sum('output_tokens'), dollars: results.at(-1)?.total_cost_usd,
  }, sessions, helpers.part);
}

const inputUnits = (input, hour, minutes) => input + 2 * hour + 1.25 * minutes;

function pricedUse(run) {
  return Object.entries(events(run).findLast(event => event.type === 'result')?.modelUsage || {}).map(([model, use]) => ({
    model, dollars: use.costUSD,
    units: [inputUnits(use.inputTokens, use.cacheCreationEphemeral1hInputTokens, use.cacheCreationEphemeral5mInputTokens), use.cacheReadInputTokens, use.outputTokens],
  }));
}

function solve(rows) {
  const matrix = [0, 1, 2].map(i => [...[0, 1, 2].map(j => rows.reduce((total, {units}) => total + units[i] * units[j], 0)), rows.reduce((total, {units, dollars}) => total + units[i] * dollars, 0)]);
  for (let i = 0; i < 3; i++) {
    const size = matrix[i][i];
    if (!(size > 0)) return null;
    matrix[i] = matrix[i].map(value => value / size);
    for (let j = 0; j < 3; j++) if (j !== i) { const times = matrix[j][i]; matrix[j] = matrix[j].map((value, k) => value - times * matrix[i][k]); }
  }
  return matrix.map(row => row[3]);
}

const price = (rates, units) => units.reduce((total, unit, i) => total + unit * rates[i], 0);

function pricesOf(runs) {
  const byModel = Map.groupBy(runs.flatMap(pricedUse), ({model}) => model);
  return new Map([...byModel].flatMap(([model, rows]) => {
    const rates = rows.length >= 3 && solve(rows);
    return rates && rates.every(rate => rate > 0) ? [[model, {rates, off: Math.max(...rows.map(({units, dollars}) => Math.abs(price(rates, units) - dollars)))}]] : [];
  }));
}

function helper(file, prices) {
  const messages = answers(parsed(fs.readFileSync(file, 'utf8')));
  const about = file.replace(/\.jsonl$/, '.meta.json');
  const name = fs.existsSync(about) && readJson(about).description || path.basename(file);
  return [...Map.groupBy(messages, ({model}) => model)].map(([model, list]) => {
    const sum = of => list.reduce((total, {usage}) => total + (of(usage) || 0), 0);
    const [input, cacheWrite, cacheRead, output] = ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'].map(key => sum(usage => usage[key]));
    const hour = sum(usage => usage.cache_creation?.ephemeral_1h_input_tokens);
    const rates = prices.get(model)?.rates;
    return {helper: name, model, input, cacheWrite, cacheRead, output, ...(rates ? {dollars: price(rates, [inputUnits(input, hour, cacheWrite - hour), cacheRead, output])} : {})};
  });
}

function spent(run) {
  const {run: verdict, model, effort, version, harness, setup} = readJson(run, 'run.json');
  return {run, verdict, model, effort, version, ...(setup ? {setup} : {}), ...(harness === 'codex' ? codex : claude)(events(run), sessionTexts(path.join(run, 'home'), harness === 'codex' ? 'codex' : 'claude'))};
}

function cost(args) {
  const {options, rest: runs} = parse(args, {repeated: ['helpers']});
  if (!runs.length) throw new Error('name at least one run folder');
  const totals = new Map();
  for (const run of runs) {
    const line = spent(run);
    console.log(JSON.stringify(line));
    const {run: _, verdict, model, effort, version, setup, ...numbers} = line;
    const key = JSON.stringify([model, effort, setup]);
    const sums = totals.get(key) || {total: 0, model, effort, ...(setup ? {setup} : {})};
    sums.total++;
    for (const [name, value] of Object.entries(numbers)) if (typeof value === 'number') sums[name] = (sums[name] || 0) + value;
    totals.set(key, sums);
  }
  if (runs.length > 1) for (const sums of totals.values()) console.log(JSON.stringify(sums));
  if (!options.helpers.length) return;
  const prices = pricesOf(runs);
  const helpers = options.helpers.flatMap(folder => fs.readdirSync(folder).filter(file => file.endsWith('.jsonl')).sort().flatMap(file => helper(path.join(folder, file), prices)));
  for (const line of helpers) console.log(JSON.stringify(line));
  for (const [model, {off}] of prices) console.log(JSON.stringify({priced: model, off}));
  const add = list => list.reduce((total, {dollars}) => total + (dollars || 0), 0);
  const [ofRuns, ofHelpers] = [add([...totals.values()]), add(helpers)];
  console.log(JSON.stringify({runs: ofRuns, helpers: ofHelpers, dollars: ofRuns + ofHelpers, withoutPrice: helpers.filter(({dollars}) => dollars === undefined).length}));
}

module.exports = {spent};

if (require.main === module) main(HELP, cost);
