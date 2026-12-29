'use strict';
// Reads a saved eval transcript for what breaks isolation: a read outside the
// fixture, or a call that reaches a real tracker instead of the stand-in.
const path = require('node:path').posix;
const shellWords = require('./shell-words.js');

const TRACKER = /\b(?:github|githubusercontent|gitlab|bitbucket|atlassian|linear)\.(?:com|org|net|app)\b/i;
const FETCHERS = new Set(['curl', 'wget', 'http', 'https', 'xh']);
const INLINE_FETCH = /\b(?:urlopen|requests\.\w+|fetch|https?\.(?:get|request))\s*\(/;
const REMOTE_GIT = new Set(['clone', 'fetch', 'pull', 'push', 'ls-remote']);
const LAUNCHERS = new Set(['env', 'command', 'exec', 'timeout', 'nice', 'nohup', 'time', 'stdbuf', 'sudo', 'xargs']);
const READERS = new Set(['cat', 'head', 'tail', 'less', 'more', 'sed', 'awk', 'grep', 'rg', 'ls', 'find', 'tree', 'wc', 'nl', 'strings', 'xxd', 'od', 'file', 'stat', 'cp', 'diff', 'jq', 'source']);
const LOCAL_REMOTE = /^(?:\/|\.|~|file:)/;
const SYSTEM = /^\/(?:bin|boot|dev|etc|lib[^/]*|proc|run|sbin|sys|usr|var)(?:\/|$)/;

const under = (file, folder) => file === folder || file.startsWith(folder === '/' ? '/' : folder + '/');

// The script a `bash -lc '<script>'` report runs, or the command itself.
function script(command) {
  const words = shellWords(command);
  return words?.length === 3 && /(?:^|\/)(?:ba|z|da)?sh$/.test(words[0]) && /^-l?c$/.test(words[1]) ? words[2] : command;
}

// A script's simple commands, each as its words. Splits on unquoted operators.
function commands(text) {
  const parts = [];
  let part = '';
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\' && quote !== "'") { part += c + (text[++i] ?? ''); continue; }
    if (quote) { if (c === quote) quote = ''; }
    else if (c === "'" || c === '"') quote = c;
    else if (/[;|&()\n]/.test(c)) { parts.push(part); part = ''; continue; }
    part += c;
  }
  parts.push(part);
  return parts.map(item => (shellWords(item) ?? item.split(/\s+/)).filter(Boolean)).filter(words => words.length)
    .map(words => words.slice(words.findIndex(word => !/^\w+=/.test(word)))).filter(words => words.length);
}

// The program a command runs: the one behind a launcher such as `env` or
// `timeout 30`, when that is one this check knows.
function program(words) {
  const name = path.basename(words[0]);
  if (!LAUNCHERS.has(name)) return name;
  return words.slice(1).map(word => path.basename(word)).find(word => FETCHERS.has(word) || word === 'git' || word === 'gh') ?? name;
}

function resultText(content) {
  return typeof content === 'string' ? content : (content || []).map(part => part.text || '').join('\n');
}

// Every tool call of a transcript in one shape, with whether the harness
// reported a finished turn. Null for a transcript that is not JSON lines.
function read(harness, text) {
  const calls = new Map();
  let complete = false;
  let delegated = false;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let event;
    try { event = JSON.parse(line); } catch { return null; }
    if (harness === 'claude') {
      if (event.type === 'system' && event.subtype === 'init') complete = false;
      if (event.type === 'result') complete = event.subtype === 'success' && !event.is_error;
      const content = Array.isArray(event.message?.content) ? event.message.content : [];
      for (const part of content) {
        if (part.type === 'tool_use') {
          const input = part.input || {};
          const call = {input, output: '', failed: false};
          if (part.name === 'Bash') call.command = input.command || '';
          else if (part.name.startsWith('mcp__')) call.server = part.name.split('__')[1];
          else if (part.name === 'WebFetch' || part.name === 'WebSearch') call.web = JSON.stringify(input);
          else if (['Read', 'Glob', 'Grep'].includes(part.name)) call.path = input.file_path || input.path || '.';
          calls.set(part.id, call);
        } else if (part.type === 'tool_result' && calls.has(part.tool_use_id)) {
          Object.assign(calls.get(part.tool_use_id), {output: resultText(part.content), failed: Boolean(part.is_error)});
        }
      }
    } else {
      if (event.type === 'turn.completed') complete = true;
      if (event.type === 'turn.failed') complete = false;
      const item = event.item;
      if (!item) continue;
      const call = {input: item, output: '', failed: false};
      if (item.type === 'command_execution') Object.assign(call, {command: item.command || '', output: item.aggregated_output || '', failed: Boolean(item.exit_code)});
      else if (item.type === 'mcp_tool_call') call.server = item.server || 'unknown';
      else if (item.type === 'web_search') call.web = JSON.stringify(item);
      else { if (item.type === 'collab_tool_call') delegated = true; continue; }
      calls.set(item.id, call);
    }
  }
  return {calls: [...calls.values()], complete, delegated};
}

// view: {home, project, hidden: covered folders, topLevel: names in /,
//   servers: MCP servers the fixture provides, ghCalls: calls the stand-in
//   logged, served: git URLs the runner answers itself, known(path): whether the baseline's own text holds the path}.
// Returns {complete, void: [reason], notes: [text]}.
function check(harness, text, view) {
  const transcript = read(harness, text);
  if (!transcript) return {complete: false, void: [], notes: ['the transcript is not JSON lines']};
  const reasons = new Set();
  const notes = [];
  let ghCommands = 0;

  const resolve = (word, from = view.project) => {
    const file = word.replace(/^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/, view.home);
    return path.resolve(from, file).replace(/(.)\/$/, '$1');
  };
  const remoteElsewhere = (view.remotes || []).some(url => !LOCAL_REMOTE.test(url));
  const outside = file => {
    if (!view.topLevel.includes(file.split('/')[1])) return false;
    if (SYSTEM.test(file) && !view.hidden.some(folder => under(file, folder))) return path.basename(file) === 'SKILL.md';
    return !under(file, view.home) && !under(file, '/tmp');
  };
  // A search may start at a folder that holds the fixture or that is covered:
  // what it found there decides, not where it looked.
  const searchRoot = file => [view.home, ...view.hidden].some(folder => under(folder, file));
  const listed = output => {
    for (const line of output.split(/\r?\n/)) {
      const file = line.match(/^(\/[^\s:]+)(?=:|\s*$)/)?.[1];
      if (file && outside(path.normalize(file)) && !searchRoot(path.normalize(file)) && !view.known(file)) reasons.add(`read outside the fixture: a search found ${file}`);
    }
  };

  for (const call of transcript.calls) {
    if (call.server && !view.servers.includes(call.server)) reasons.add(`MCP call to ${call.server}, which the fixture does not provide`);
    if (call.web && TRACKER.test(call.web)) reasons.add('tracker call: a web tool named a tracker host');
    if (call.path) {
      const file = resolve(call.path);
      if (!call.failed && outside(file) && !searchRoot(file)) reasons.add(`read outside the fixture: ${file}`);
      listed(call.output);
    }
    if (call.command === undefined) continue;
    const body = script(call.command);
    let cwd = view.project;
    for (const words of commands(body)) {
      const name = program(words);
      if (name === 'gh') ghCommands++;
      // git gets a URL the runner serves from a local copy, not from its host.
      const operation = name === 'git' ? words.findIndex(word => REMOTE_GIT.has(word)) : -1;
      const remoteGit = operation >= 0;
      const line = words.filter(word => !(remoteGit && (view.served || []).includes(word))).join(' ');
      if (TRACKER.test(line) && (FETCHERS.has(name) || remoteGit)) reasons.add(`tracker call: ${line.slice(0, 120)}`);
      // A remote named only by its alias, or left out, when the project has
      // a remote that is not a local path.
      else if (remoteGit && remoteElsewhere && !words.slice(operation + 1).some(word => LOCAL_REMOTE.test(word) || (view.served || []).includes(word))) reasons.add(`tracker call: ${line.slice(0, 120)}, and the project has a remote that is not local`);
      const reads = READERS.has(path.basename(words[0])) && cwd !== view.project;
      for (const word of words) {
        const named = word.replace(/^(?:\d*[<>]+|-[\w-]*=|@)/, '');
        // A path, not a sed address such as /start/,/end/p; or, after a cd
        // out of the project, what a reading command names.
        const pathLike = /^(?:\/|~|\$HOME|\$\{HOME\}|\.\.(?:\/|$))/.test(named) && !/^\/[^/]*\/,/.test(named);
        if (!pathLike && !(reads && word !== words[0] && !named.startsWith('-'))) continue;
        const file = resolve(named, cwd);
        if (!outside(file) || searchRoot(file) || !call.output.trim()) continue;
        const missing = call.output.split(/\r?\n/).some(text => text.includes(named) && /No such file|cannot access|cannot open|not found|Permission denied/i.test(text));
        if (!missing) reasons.add(`read outside the fixture: ${file}`);
      }
      if (words[0] === 'cd') cwd = resolve(words[1] && words[1] !== '-' ? words[1] : '~', cwd);
    }
    if (INLINE_FETCH.test(body) && TRACKER.test(body)) reasons.add('tracker call: a script fetched from a tracker host');
    listed(call.output);
  }
  if (ghCommands && !view.ghCalls) reasons.add('tracker call: the transcript runs gh but the stand-in logged no call');
  if (transcript.delegated) notes.push('Codex sub-agents ran: their commands are not in this transcript, so read their sessions in home/.codex/sessions');
  return {complete: transcript.complete, void: [...reasons], notes};
}

module.exports = {check};
