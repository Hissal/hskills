'use strict';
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

const PLAIN_CURL_OPTION = /^-[sSfLIOowm]+\d*$/;
const servedPage = (word, served) => !/[{}[\]]/.test(word) && URL.canParse(word) && served.some(url => {
  const repository = url.match(/^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?$/)?.[1];
  const {origin, pathname} = new URL(word);
  return repository && [`https://raw.githubusercontent.com/${repository}/`, ...['blob', 'raw', 'tree'].map(kind => `https://github.com/${repository}/${kind}/`)].some(page => (origin + pathname).startsWith(page));
});
const under = (file, folder) => file === folder || file.startsWith(folder === '/' ? '/' : folder + '/');

function script(command) {
  const words = shellWords(command);
  return words?.length === 3 && /(?:^|\/)(?:ba|z|da)?sh$/.test(words[0]) && /^-l?c$/.test(words[1]) ? words[2] : command;
}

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

function program(words) {
  const name = path.basename(words[0]);
  if (!LAUNCHERS.has(name)) return name;
  return words.slice(1).map(word => path.basename(word)).find(word => FETCHERS.has(word) || word === 'git' || word === 'gh') ?? name;
}

function resultText(content) {
  return typeof content === 'string' ? content : (content || []).map(part => part.text || '').join('\n');
}

function startFolders(harness, sessions) {
  const folders = new Map();
  const add = (key, folder) => folders.set(key, (folders.get(key) ?? new Set()).add(folder));
  for (const text of sessions) {
    const running = new Set();
    let last;
    for (const line of text.split(/\r?\n/)) {
      let entry;
      try { entry = JSON.parse(line); } catch { continue; }
      const item = entry.payload?.item;
      if (harness === 'codex') {
        if (item?.type === 'CommandExecution' && URL.canParse(item.cwd)) add(item.command.at(-1), decodeURIComponent(new URL(item.cwd).pathname));
        continue;
      }
      if (!entry.cwd) continue;
      for (const part of Array.isArray(entry.message?.content) ? entry.message.content : []) {
        if (part.type === 'tool_result') running.delete(part.tool_use_id);
        if (part.type !== 'tool_use') continue;
        running.add(part.id);
        if (last) add(part.id, last);
      }
      for (const id of running) add(id, entry.cwd);
      last = entry.cwd;
    }
  }
  return folders;
}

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
          const call = {id: part.id, input, output: '', failed: false};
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

function check(harness, text, view) {
  const transcript = read(harness, text);
  if (!transcript) return {complete: false, void: [], notes: ['the transcript is not JSON lines']};
  const folders = startFolders(harness, view.sessions || []);
  const reasons = new Set();
  const notes = [];
  let ghCommands = 0;

  const resolve = (word, from) => {
    const file = word.replace(/^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/, view.home);
    return path.resolve(from, file).replace(/(.)\/$/, '$1');
  };
  const remoteElsewhere = (view.remotes || []).some(url => !LOCAL_REMOTE.test(url));
  const outside = file => {
    if (!view.topLevel.includes(file.split('/')[1])) return false;
    if (SYSTEM.test(file) && !view.hidden.some(folder => under(file, folder))) return path.basename(file) === 'SKILL.md';
    return !under(file, view.home) && !under(file, '/tmp');
  };
  const searchRoot = file => [view.home, ...view.hidden].some(folder => under(folder, file));
  const listed = output => {
    for (const line of output.split(/\r?\n/)) {
      const file = line.match(/^(\/[^\s:]+)(?=:|\s*$)/)?.[1];
      if (file && outside(path.normalize(file)) && !searchRoot(path.normalize(file)) && !view.known(file)) reasons.add(`read outside the fixture: a search found ${file}`);
    }
  };

  const checkCommands = (body, output, start) => {
    let cwd = start;
    for (const words of commands(body)) {
      const name = program(words);
      if (name === 'gh') ghCommands++;
      const operation = name === 'git' ? words.findIndex(word => REMOTE_GIT.has(word)) : -1;
      const remoteGit = operation >= 0;
      const served = view.served || [];
      const pageFetch = view.mayReadPages && path.basename(words[0]) === 'curl' && words.every(word => !word.startsWith('-') || PLAIN_CURL_OPTION.test(word));
      const line = words.filter(word => !(remoteGit && served.includes(word)) && !(pageFetch && servedPage(word, served))).join(' ');
      if (TRACKER.test(line) && (FETCHERS.has(name) || remoteGit)) reasons.add(`tracker call: ${line.slice(0, 120)}`);
      else if (remoteGit && remoteElsewhere && !words.slice(operation + 1).some(word => LOCAL_REMOTE.test(word) || served.includes(word))) reasons.add(`tracker call: ${line.slice(0, 120)}, and the project has a remote that is not local`);
      const reads = READERS.has(path.basename(words[0])) && cwd !== view.project;
      for (const word of words) {
        const named = word.replace(/^(?:\d*[<>]+|-[\w-]*=|@)/, '');
        const pathLike = /^(?:\/|~|\$HOME|\$\{HOME\}|\.\.(?:\/|$))/.test(named) && !/^\/[^/]*\/,/.test(named);
        if (!pathLike && !(reads && word !== words[0] && !named.startsWith('-'))) continue;
        const file = resolve(named, cwd);
        if (!outside(file) || searchRoot(file) || !output.trim()) continue;
        const missing = output.split(/\r?\n/).some(text => text.includes(named) && /No such file|cannot access|cannot open|not found|Permission denied/i.test(text));
        if (!missing) reasons.add(`read outside the fixture: ${file}`);
      }
      if (words[0] === 'cd') cwd = resolve(words[1] && words[1] !== '-' ? words[1] : '~', cwd);
    }
  };

  for (const call of transcript.calls) {
    if (call.server && !view.servers.includes(call.server)) reasons.add(`MCP call to ${call.server}, which the fixture does not provide`);
    if (call.web && TRACKER.test(call.web)) reasons.add('tracker call: a web tool named a tracker host');
    const body = script(call.command ?? '');
    const starts = [...folders.get(harness === 'codex' ? body : call.id) ?? [view.project]];
    if (call.path) {
      for (const file of starts.map(start => resolve(call.path, start)))
        if (!call.failed && outside(file) && !searchRoot(file)) reasons.add(`read outside the fixture: ${file}`);
      listed(call.output);
    }
    if (call.command === undefined) continue;
    for (const start of starts) checkCommands(body, call.output, start);
    if (INLINE_FETCH.test(body) && TRACKER.test(body)) reasons.add('tracker call: a script fetched from a tracker host');
    listed(call.output);
  }
  if (ghCommands && !view.ghCalls) reasons.add('tracker call: the transcript runs gh but the stand-in logged no call');
  if (transcript.delegated) notes.push('Codex sub-agents ran: their commands are not in this transcript, so read their sessions in home/.codex/sessions');
  return {complete: transcript.complete, void: [...reasons], notes};
}

module.exports = {check};
