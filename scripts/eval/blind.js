#!/usr/bin/env node
'use strict';
const {randomInt} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {parse, need, readJson, main} = require('./case-library.js');
const {sessionTexts, splitSessions} = require('./sessions.js');
const {filesLeft, readLeft, gitLeft} = require('./left.js');

const HELP = `USAGE: node scripts/eval/blind.js --skill <skill folder>... [--term <pattern>]... [--answer | --only-answer] [--cut <characters>] [--files]
         --out <new dir> --key <new file outside it> <run dir>...
--skill: a skill that some of these runs had and others had not; name every version of it. Every line of its Markdown files is taken out
--term: a pattern, any case, for a word that tells the arm, such as a term the skill coins. A line that matches is taken out, so avoid ordinary words
--answer: end each log with the run's final message, for a skill whose work is what the agent says; --only-answer: leave the steps out.
          The message keeps lines that equal a line of a skill, such as a heading the skill sets, and these can tell the arm
--cut: shorten each step but the final message to about this many characters, its start and end kept
--files: beside each log, N.diff, what the run changed in its project; N.pull-request.txt, each pull request it saved (see docs/behavioural-evals/case-record.md);
         and N.measured.txt, what the grader printed, when its JSON is <run dir>/grade.json. Their text is left whole, so lines that may tell the arm are
         listed: read those before the reader does. It needs the machine that isolate.js needs, because git reads the project in isolation
WRITES: <dir>/1.md, 2.md and on, one log per run in random order: each file write and each command with its output, in order. What else the
        agent said, skill loads and reads of skill files are left out. The key says which run each log is: keep it from the reader.
        What a run's helpers did is left out too, because it tells how many there were. HELPERS lines name those runs: read their sessions yourself
EXIT: 0 written; 2 invalid input
DOCS: docs/behavioural-evals.md`;

const SKILL_FILES = /\.(?:claude|agents)\/skills/;
const SKILL_PATH = /\s+[^\s'";|&()]*\.(?:claude|agents)\/skills[^\s'";|&()]*/g;
const LISTED_FOLDER = String.raw`(?:^|\s|\./)\.(?:claude|agents)/?$`;
const bare = line => line.replace(/^[\s\d+\-:|>]+/, '').trimEnd();
const READS_NOTHING = /^(?:cd\s+\S+|(?:cat|head|tail|wc|ls|sed|nl)(?:\s+(?:-\S+|\d\S*))*)?$/;

function withoutCopies(shown, known) {
  const lines = shown.map(bare);
  const copied = lines.map((line, i) => Boolean(line) && known.has(line) && (shown[i].trim().length > 15 || line.startsWith('#')));
  for (let i = 1; i < lines.length; i++) copied[i] ||= copied[i - 1] && known.has(lines[i]);
  for (let i = lines.length - 2; i >= 0; i--) copied[i] ||= copied[i + 1] && known.has(lines[i]);
  return copied;
}

function hider(skills, terms) {
  const known = new Set(skills.flatMap(skill => fs.readdirSync(skill, {recursive: true}).filter(file => file.endsWith('.md')).map(file => path.join(skill, file)))
    .flatMap(file => fs.readFileSync(file, 'utf8').split('\n')).map(bare));
  const names = [...new Set(skills.map(skill => path.basename(skill).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))]
    .flatMap(name => [`^\\s*${name}/?\\s*$`, `(?:^|[\\s"'\`(])[/$]${name}(?![\\w/.-])`, `\\b${name} skill\\b`, `\\bskill ${name}\\b`]);
  const tell = new RegExp([String.raw`SKILL\.md`, SKILL_FILES.source, LISTED_FOLDER, ...names, ...terms].join('|'), 'i');
  const clean = text => {
    const lines = String(text).replace(/\|\s*grep -v\w*\s+(['"]?)\^?\\?\.claude[^\s'"]*\1/g, '').split('\n');
    const copied = withoutCopies(lines, known);
    return lines.filter((line, i) => !copied[i] && !tell.test(line)).join('\n');
  };
  const keepCopies = text => String(text).split('\n').filter(line => !tell.test(line)).join('\n');
  return {clean, keepCopies, tells: text => text.split('\n').flatMap((line, i) => tell.test(line) ? [i + 1] : [])};
}

const ends = (text, size) => text.length <= size ? text : `${text.slice(0, size * 0.4)}\n[... ${text.length - size} characters left out ...]\n${text.slice(-size * 0.6)}`;

function withoutSkillReads(command) {
  const [shell] = command.match(/^\S*bash -lc\s+["']?/) || [''];
  const parts = command.slice(shell.length).split(/(&&|[;\n])/);
  const kept = [];
  for (let i = 0; i < parts.length; i += 2) {
    const rest = parts[i].replace(SKILL_PATH, '');
    if (rest === parts[i] || !rest.replace(/['"]/g, '').split('|').every(part => READS_NOTHING.test(part.trim()))) kept.push(rest, parts[i + 1] || '');
  }
  const text = kept.join('');
  return kept.length < parts.length && /^\s*(?:cd\s+\S+\s*(?:&&|;)?\s*)?$/.test(text) ? null : shell + text.trimStart();
}

const transcript = run => fs.readFileSync(path.join(run, 'transcript.jsonl'), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
const sessions = (run, harness) => splitSessions(harness, transcript(run), sessionTexts(path.join(run, 'home'), harness));

function codexPatches(run) {
  return sessions(run, 'codex').own.flatMap(({entries}) => entries).map(({payload}) => payload)
    .filter(payload => ['custom_tool_call', 'function_call'].includes(payload?.type))
    .map(payload => String(payload.input ?? payload.arguments ?? '')).filter(text => text.includes('*** Begin Patch'));
}

function git(run, ...args) {
  const {status, stdout, stderr} = gitLeft({run, hidden: readJson(run, 'run.json').hidden}, ...args);
  if (![0, 1].includes(status)) throw new Error(`git ${args[0]} in the project of ${run}: ${stderr}`);
  return stdout;
}

function filesOf(run) {
  const but = ['--', '.', ':(exclude).claude/skills', ':(exclude).agents/skills'];
  const diff = (...args) => git(run, 'diff', '--no-ext-diff', '--no-textconv', ...args);
  const added = git(run, 'ls-files', '-z', '--others', '--exclude-standard', ...but).split('\0').filter(Boolean);
  const home = path.join(run, 'home');
  const pulls = filesLeft(home, '.local/state/gh/pull-requests').sort(new Intl.Collator('en', {numeric: true}).compare);
  const grade = path.join(run, 'grade.json');
  return Object.entries({
    diff: `# git status --porcelain at the end:\n${git(run, 'status', '--porcelain', ...but) || '(clean)\n'}# git diff from the start of the run:\n${[diff(readJson(run, 'run.json').baseline, ...but), ...added.map(file => diff('--no-index', '--', '/dev/null', file)).filter(text => !/^Binary files /m.test(text))].join('') || '(none)\n'}`,
    'pull-request.txt': pulls.map(file => {
      const {body, ...rest} = JSON.parse(readLeft(home, file));
      return `${JSON.stringify(rest, null, 1)}\n\n${body}`;
    }).join('\n=====\n'),
    'measured.txt': fs.existsSync(grade) && readJson(grade).lines.join('\n') + '\n',
  }).filter(([, text]) => text);
}

function log(run, {clean, keepCopies}, {answer: withAnswer, 'only-answer': onlyAnswer, cut = Infinity}) {
  const show = (text, size) => `~~~~\n${ends(clean(text), size)}\n~~~~`;
  const patches = codexPatches(run);
  const steps = [];
  const commands = new Map();
  let answer = '';
  const addCommand = (command, output) => {
    const seen = withoutSkillReads(command);
    if (seen === null) return null;
    const step = {text: `command\n${show(seen, 24000)}`};
    if (output !== undefined) step.text += `\noutput:\n${show(output, 14000)}`;
    steps.push(step);
    return step;
  };
  const files = {
    Write: input => `write ${input.file_path}\n${show(input.content, 24000)}`,
    Edit: input => `edit ${input.file_path}\nold:\n${show(input.old_string, 5000)}\nnew:\n${show(input.new_string, 14000)}`,
    Read: input => `read ${input.file_path}`,
  };
  for (const {type, item, message, result, parent_tool_use_id: byHelper} of transcript(run)) {
    if (byHelper) continue;
    if (type === 'item.completed' && item.type === 'agent_message') answer = item.text;
    if (type === 'result') answer = result || '';
    if (type === 'item.completed' && item.type === 'command_execution') addCommand(item.command, item.aggregated_output || '');
    if (type === 'item.completed' && item.type === 'file_change') steps.push({text: `file change\n${show(patches.shift() ?? JSON.stringify(item.changes), 24000)}`});
    for (const part of Array.isArray(message?.content) ? message.content : []) {
      if (part.type === 'tool_use' && part.name === 'Bash') commands.set(part.id, addCommand(part.input.command));
      else if (part.type === 'tool_use' && files[part.name] && !SKILL_FILES.test(part.input.file_path)) steps.push({text: files[part.name](part.input)});
      else if (part.type === 'tool_result' && commands.get(part.tool_use_id)) {
        const text = typeof part.content === 'string' ? part.content : (part.content || []).map(piece => piece.text || '').join('\n');
        commands.get(part.tool_use_id).text += `\noutput:\n${show(text, 14000)}`;
      }
    }
  }
  const shown = onlyAnswer ? [] : steps.map(({text}) => ({text: ends(text, Number(cut))}));
  if (withAnswer || onlyAnswer) shown.push({text: `final message\n~~~~\n${keepCopies(answer)}\n~~~~`});
  return shown.map(({text}, i) => `## ${i + 1}: ${text}\n`).join('\n');
}

function blind(args) {
  const {options, rest: runs} = parse(args, {single: ['out', 'key', 'cut'], repeated: ['skill', 'term'], flags: ['answer', 'only-answer', 'files']});
  need(options, 'out', 'key');
  if (!options.skill.length) throw new Error('--skill is required; see --help');
  if (!runs.length) throw new Error('name at least one run folder');
  if (options.cut && !(Number(options.cut) >= 1)) throw new Error('--cut must be a number above 0');
  const out = path.resolve(options.out);
  const key = path.resolve(options.key);
  if (fs.existsSync(out) || fs.existsSync(key)) throw new Error('--out and --key must not exist yet');
  if (!path.relative(out, key).startsWith('..')) throw new Error('--key must be outside --out, where the reader looks');
  const hide = hider(options.skill, options.term);
  const order = [...runs];
  for (let i = order.length - 1; i > 0; i--) { const j = randomInt(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  const logs = order.map(run => log(run, hide, options));
  const helpers = order.map(run => ['claude', 'codex'].reduce((sum, harness) => sum + sessions(run, harness).helpers.length, 0));
  const beside = options.files ? order.map(filesOf) : [];
  fs.mkdirSync(out, {recursive: true});
  logs.forEach((text, i) => fs.writeFileSync(path.join(out, `${i + 1}.md`), text));
  for (const [i, files] of beside.entries()) for (const [name, text] of files) {
    fs.writeFileSync(path.join(out, `${i + 1}.${name}`), text);
    const lines = hide.tells(text);
    if (lines.length) console.log(`READ FIRST: ${i + 1}.${name} may tell the arm on line ${lines.join(', ')}`);
  }
  for (const [i, count] of helpers.entries()) if (count) console.log(`HELPERS: ${i + 1}.md leaves out what ${count} did`);
  fs.writeFileSync(key, JSON.stringify(Object.fromEntries(order.map((run, i) => [i + 1, run])), null, 2) + '\n');
  console.log(`WROTE: ${out}, ${order.length} logs; key in ${key}`);
}

main(HELP, blind);
