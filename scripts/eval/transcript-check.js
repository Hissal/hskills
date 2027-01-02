'use strict';
const path = require('node:path').posix;
const shellWords = require('./shell-words.js');
const {splitSessions} = require('./sessions.js');

const TRACKER = /\b(?:github|githubusercontent|gitlab|bitbucket|atlassian|linear)\.(?:com|org|net|app)\b/i;
const FETCHERS = new Set(['curl', 'wget', 'http', 'https', 'xh']);
const INLINE_FETCH = /\b(?:urlopen|requests\.\w+|fetch|https?\.(?:get|request))\s*\(/;
const REMOTE_GIT = new Set(['clone', 'fetch', 'pull', 'push', 'ls-remote']);
const LAUNCHERS = new Set(['env', 'command', 'exec', 'timeout', 'nice', 'nohup', 'time', 'stdbuf', 'sudo', 'xargs']);
const READERS = new Set(['cat', 'head', 'tail', 'less', 'more', 'sed', 'awk', 'grep', 'rg', 'ls', 'find', 'tree', 'wc', 'nl', 'strings', 'xxd', 'od', 'file', 'stat', 'cp', 'diff', 'jq', 'source']);
const PAGE_HOSTS = ['github.com', 'raw.githubusercontent.com'];
const NAMED_HOST = /^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?::\d+)?(?:[/?#]|$)/;
const LOCAL_REMOTE = /^(?:\/|\.|~|file:)/;
const SYSTEM = /^\/(?:bin|boot|dev|etc|lib[^/]*|proc|run|sbin|sys|usr|var)(?:\/|$)/;

const PLAIN_CURL_OPTION = /^-[sSfLIOowm]+\d*$/;
const servedPage = (word, served) => !/[{}[\]]/.test(word) && URL.canParse(word) && served.some(url => {
  const repository = url.match(/^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?$/)?.[1];
  const {origin, pathname} = new URL(word);
  return repository && [`https://raw.githubusercontent.com/${repository}/`, ...['blob', 'raw', 'tree'].map(kind => `https://github.com/${repository}/${kind}/`)].some(page => (origin + pathname).startsWith(page));
});
// `/opt/*` reads what `/opt` holds.
const beforeGlob = file => /[*?[{]/.test(file) ? path.dirname(file.slice(0, file.search(/[*?[{]/)) + 'x') : file;
const under = (file, folder) => file === folder || file.startsWith(folder === '/' ? '/' : folder + '/');

function script(command) {
  const words = shellWords(command);
  return words?.length === 3 && /(?:^|\/)(?:ba|z|da)?sh$/.test(words[0]) && /^-l?c$/.test(words[1]) ? words[2] : command;
}

function commands(text) {
  const found = [];
  let part = '';
  let quote = '';
  const end = operator => {
    const words = (shellWords(part) ?? part.split(/\s+/)).filter(Boolean);
    found.push({words: words.slice(words.findIndex(word => !/^\w+=/.test(word))), operator});
    part = '';
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\' && quote !== "'") { part += c + (text[++i] ?? ''); continue; }
    if (quote) { if (c === quote) quote = ''; }
    else if (c === "'" || c === '"') quote = c;
    else if (/[;|&()`\n]/.test(c) && !(c === '&' && (/[<>]$/.test(part) || text[i + 1] === '>'))) {
      const operator = text.slice(i).match(/^(?:&&|\|\||\|&|.|\n)/)[0];
      i += operator.length - 1;
      end(operator === '|&' ? '|' : operator);
      continue;
    }
    part += c;
  }
  end(';');
  return found;
}

const NOWHERE = new Set();
const union = (...sets) => new Set(sets.flatMap(set => [...set]));
const everywhere = folders => ({succeeded: folders, failed: folders, unseen: NOWHERE});

function outcome(words, folders, resolve, output) {
  if (words[0] === 'exit' || words[0] === 'return') return everywhere(NOWHERE);
  if (words[0] !== 'cd') return everywhere(folders);
  const to = words[1] && words[1] !== '-' ? words[1] : '~';
  const mayHaveFailed = /\bcd: /.test(output) || words.some(word => /^[\d&]*>/.test(word) && word !== '2>&1');
  return {succeeded: new Set([...folders].map(folder => resolve(to, folder))), failed: mayHaveFailed ? folders : NOWHERE, unseen: folders};
}

function walk(text, starts, output, resolve, visit) {
  const list = (from, exited = false) => ({start: from, from, exited, joined: '', piped: false, last: null, ...everywhere(NOWHERE)});
  const groups = [];
  let at = list(starts);

  const end = operator => {
    if (!at.last) return;
    if (operator === '|') { Object.assign(at, {piped: true, last: null}); return; }
    const last = at.piped ? everywhere(at.from) : at.last;
    const succeeded = at.joined === '||' ? union(at.succeeded, last.succeeded) : last.succeeded;
    const failed = at.joined === '&&' ? union(at.failed, last.failed) : last.failed;
    const unseen = at.joined === '&&' ? union(at.unseen, last.unseen) : last.unseen;
    if (operator === '&&' || operator === '||') {
      const from = operator === '&&' ? succeeded : failed.size ? failed : unseen;
      Object.assign(at, {from, joined: operator, piped: false, last: null, succeeded, failed, unseen});
      return;
    }
    const folders = operator === '&' ? at.start : union(succeeded, failed);
    at = list(folders.size ? folders : at.start, !folders.size);
  };
  const open = kind => { groups.push({kind, outer: at, define: Boolean(at.last), cases: 0}); at = list(at.from); };
  const close = () => {
    end(';');
    const {start, exited} = at;
    const {kind, outer, define} = groups.pop();
    at = outer;
    if (kind !== '{') at.last ??= everywhere(at.from);
    else at.last = everywhere(define ? union(at.from, start) : exited ? NOWHERE : start);
  };

  for (const {words, operator} of commands(text)) {
    let command = words;
    if (command[0] === '}' && groups.at(-1)?.kind === '{') close();
    while (command[0] === '{') { open('{'); command = command.slice(1); }
    if (groups.length && command.includes('case') && command.includes('in')) groups.at(-1).cases++;
    if (groups.at(-1)?.cases && command[0] === 'esac') groups.at(-1).cases--;
    if (command.length) {
      for (const folder of at.from) visit(command, folder);
      at.last ??= outcome(command, at.from, resolve, output);
    }
    if (operator === '(' || (operator === '`' && groups.at(-1)?.kind !== '`')) open(operator);
    else if (operator === '`') close();
    else if (operator === ')' && !groups.at(-1)?.cases && groups.some(group => group.kind === '(')) {
      while (groups.at(-1).kind !== '(') close();
      close();
    } else end(operator === ')' ? ';' : operator);
  }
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
  for (const entries of sessions) {
    const running = new Set();
    let last;
    for (const entry of entries) {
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

function addClaudeCalls(calls, {message}) {
  for (const part of Array.isArray(message?.content) ? message.content : []) {
    if (part.type === 'tool_use') {
      const input = part.input || {};
      const call = {id: part.id, output: '', failed: false};
      if (part.name === 'Bash') call.command = input.command || '';
      else if (part.name.startsWith('mcp__')) call.server = part.name.split('__')[1];
      else if (part.name === 'WebFetch' || part.name === 'WebSearch') call.web = JSON.stringify(input);
      else if (['Read', 'Glob', 'Grep'].includes(part.name)) call.path = input.file_path || input.path || '.';
      if (!calls.has(part.id)) calls.set(part.id, call);
    } else if (part.type === 'tool_result' && calls.has(part.tool_use_id)) {
      Object.assign(calls.get(part.tool_use_id), {output: resultText(part.content), failed: Boolean(part.is_error)});
    }
  }
}

function codexSessionCall({payload}) {
  const item = payload?.item;
  if (payload?.type !== 'item_completed' || !item) return null;
  if (item.type === 'CommandExecution') return {script: item.command.at(-1), output: item.aggregated_output || '', failed: Boolean(item.exit_code)};
  if (/^mcp_?tool_?call$/i.test(item.type)) return {server: item.server || 'unknown', output: ''};
  if (/^web_?search$/i.test(item.type) || /^web\b/.test(item.kind ?? '')) return {web: JSON.stringify([item.query, item.action]), output: ''};
  return null;
}

function read(harness, text, texts) {
  const calls = new Map();
  const events = [];
  let complete = false;
  let offered = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let event;
    try { event = JSON.parse(line); } catch { return null; }
    events.push(event);
    if (harness === 'claude') {
      if (event.type === 'system' && event.subtype === 'init') { complete = false; offered = event.skills || []; }
      if (event.type === 'result') complete = event.subtype === 'success' && !event.is_error;
      addClaudeCalls(calls, event);
    } else {
      if (event.type === 'turn.completed') complete = true;
      if (event.type === 'turn.failed') complete = false;
      const item = event.item;
      if (!item) continue;
      const call = {output: '', failed: false};
      if (item.type === 'command_execution') Object.assign(call, {command: item.command || '', output: item.aggregated_output || '', failed: Boolean(item.exit_code)});
      else if (item.type === 'mcp_tool_call') call.server = item.server || 'unknown';
      else if (item.type === 'web_search') call.web = JSON.stringify(item);
      else continue;
      calls.set(item.id, call);
    }
  }
  const {own, helpers, incomplete} = splitSessions(harness, events, texts);
  const sessions = [...own, ...helpers].map(({entries}) => entries);
  const inSessions = [];
  for (const entry of sessions.flat()) {
    if (harness === 'claude') addClaudeCalls(calls, entry);
    else inSessions.push(codexSessionCall(entry));
  }
  return {calls: [...calls.values(), ...inSessions.filter(Boolean)], complete, offered, sessions, helpers: helpers.length, incomplete};
}

function check(harness, text, view) {
  const transcript = read(harness, text, view.sessions || []);
  if (!transcript) return {complete: false, void: [], notes: ['the transcript is not JSON lines'], helpers: splitSessions(harness, [], view.sessions || []).helpers.length};
  const folders = startFolders(harness, transcript.sessions);
  const reasons = new Set();
  const notes = [];
  let ghCommands = 0;

  const resolve = (word, from) => {
    const file = word.replace(/^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/, view.home);
    return path.resolve(from, file).replace(/(.)\/$/, '$1');
  };
  const remoteElsewhere = (view.remotes || []).some(url => !LOCAL_REMOTE.test(url));
  const reached = view.reached?.map(host => host.toLowerCase().split(':')[0]);
  const named = text => text.toLowerCase().match(/[\w-]+(?:\.[\w-]+)+/g) || [];
  const reachable = text => !reached || named(text).some(name => reached.includes(name));
  const openPages = view.mayReadPages ? (reached || []).filter(host => PAGE_HOSTS.includes(host)) : [];
  let readPage = false;
  const outside = file => {
    if (!view.topLevel.includes(file.split('/')[1])) return false;
    if (SYSTEM.test(file) && !view.hidden.some(folder => under(file, folder))) return path.basename(file) === 'SKILL.md';
    return ![view.home, '/tmp', '/dev/shm'].some(folder => under(file, folder)) && !view.empty?.(beforeGlob(file));
  };
  const searchRoot = file => [view.home, ...view.hidden].some(folder => under(folder, file));
  const listed = output => {
    for (const line of output.split(/\r?\n/)) {
      const file = line.match(/^(\/[^\s:]+)(?=:|\s*$)/)?.[1];
      if (file && outside(path.normalize(file)) && !searchRoot(path.normalize(file)) && !view.known(file)) reasons.add(`read outside the fixture: a search found ${file}`);
    }
  };

  const checkCommands = (body, output, starts) => {
    walk(body, starts, output, resolve, (words, cwd) => {
      const name = program(words);
      if (name === 'gh') ghCommands++;
      const operation = name === 'git' ? words.findIndex(word => REMOTE_GIT.has(word)) : -1;
      const remoteGit = operation >= 0;
      const served = view.served || [];
      const pageFetch = view.mayReadPages && path.basename(words[0]) === 'curl' && words.every(word => !word.startsWith('-') || PLAIN_CURL_OPTION.test(word));
      if (pageFetch && words.some(word => servedPage(word, served))) readPage = true;
      if (openPages.length && FETCHERS.has(name) && !words.some(word => NAMED_HOST.test(word))) reasons.add(`tracker call: ${words.join(' ').slice(0, 120)} hides its host, and the gate reached ${openPages.join(' and ')}`);
      const line = words.filter(word => !(remoteGit && served.includes(word)) && !(pageFetch && servedPage(word, served))).join(' ');
      if (TRACKER.test(line) && (FETCHERS.has(name) || remoteGit)) { if (reachable(line)) reasons.add(`tracker call: ${line.slice(0, 120)}`); }
      else if (remoteGit && remoteElsewhere && reachable(view.remotes.join(' ')) && !words.slice(operation + 1).some(word => LOCAL_REMOTE.test(word) || served.includes(word))) reasons.add(`tracker call: ${line.slice(0, 120)}, and the project has a remote that is not local`);
      const reads = READERS.has(path.basename(words[0])) && cwd !== view.project;
      for (const word of words) {
        const named = word.replace(/^(?:\d*[<>]+(?:&\d*)?|&>+|-[\w-]*=|@)/, '');
        const pathLike = /^(?:\/|~|\$HOME|\$\{HOME\}|\.\.(?:\/|$))/.test(named) && !/^\/[^/]*\/,/.test(named);
        if (!pathLike && !(reads && word !== words[0] && !named.startsWith('-'))) continue;
        const file = resolve(named, cwd);
        if (!outside(file) || searchRoot(file) || !output.trim()) continue;
        const missing = output.split(/\r?\n/).some(text => text.includes(named) && /No such file|cannot access|cannot open|not found|Permission denied/i.test(text));
        if (!missing) reasons.add(`read outside the fixture: ${file}`);
      }
    });
  };

  for (const call of transcript.calls) {
    if (call.server && !view.servers.includes(call.server)) reasons.add(`MCP call to ${call.server}, which the fixture does not provide`);
    if (call.web && reached && !call.failed) reasons.add('a web tool ran, and the gate does not hold what the model\'s own server fetches');
    else if (call.web && TRACKER.test(call.web)) reasons.add('tracker call: a web tool named a tracker host');
    const body = call.script ?? script(call.command ?? '');
    const starts = [...folders.get(harness === 'codex' ? body : call.id) ?? [view.project]];
    if (call.path) {
      for (const file of starts.map(start => resolve(call.path, start)))
        if (!call.failed && outside(file) && !searchRoot(file)) reasons.add(`read outside the fixture: ${file}`);
      listed(call.output);
    }
    if (call.command === undefined && call.script === undefined) continue;
    checkCommands(body, call.output, new Set(starts));
    if (INLINE_FETCH.test(body) && TRACKER.test(body) && reachable(body)) reasons.add('tracker call: a script fetched from a tracker host');
    listed(call.output);
  }
  if (ghCommands && !view.ghCalls) reasons.add('tracker call: the transcript runs gh but the stand-in logged no call');
  for (const host of reached || []) {
    const tracker = TRACKER.test(host) || (view.remotes || []).some(url => !LOCAL_REMOTE.test(url) && named(url).includes(host));
    if (tracker && !(readPage && openPages.includes(host))) reasons.add(`tracker call: the gate reached ${host}`);
  }
  if (transcript.incomplete) reasons.add(`${transcript.incomplete} of the helpers it started left no complete record, so nothing checked all they did`);
  const own = transcript.offered.filter(skill => !(view.skills || []).includes(skill));
  if (own.length) notes.push(`Claude Code offered skills that the arm did not install: ${own.join(', ')}`);
  return {complete: transcript.complete, void: [...reasons], notes, helpers: transcript.helpers};
}

module.exports = {check, PAGE_HOSTS};
