'use strict';
const {filesLeft, readLeft} = require('./left.js');

const FOLDERS = {claude: '.claude/projects', codex: '.codex/sessions'};
const STARTERS = new Set(['Agent', 'Task']);

function readLines(text) {
  const entries = [];
  let whole = true;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const entry = JSON.parse(line);
      if (entry && typeof entry === 'object') entries.push(entry);
    } catch { whole = false; }
  }
  return {entries, whole};
}

const parsed = text => readLines(text).entries;

function sessionTexts(home, harness) {
  return filesLeft(home, FOLDERS[harness]).filter(name => name.endsWith('.jsonl')).map(name => readLeft(home, name));
}

const parts = entry => Array.isArray(entry.message?.content) ? entry.message.content : [];

const HARNESS = {
  claude: {
    own: events => events.map(event => event.session_id),
    id: entries => entries.find(entry => entry.sessionId)?.sessionId,
    startedByAgent: entries => entries.some(entry => entry.isSidechain === true),
    helperId: entries => entries.find(entry => entry.agentId)?.agentId,
    counted: entries => entries.some(entry => entry.type === 'assistant' && entry.message?.usage),
    ended(entries) {
      const last = entries.findLast(entry => ['user', 'assistant'].includes(entry.type));
      return last?.type === 'assistant' && last.message?.stop_reason === 'end_turn' && last.message.model !== '<synthetic>';
    },
    starts(entries) {
      const calls = new Map();
      const named = new Set();
      for (const entry of entries) for (const part of parts(entry)) {
        if (part.type === 'tool_use' && STARTERS.has(part.name) && !calls.has(part.id)) calls.set(part.id, true);
        if (part.type !== 'tool_result') continue;
        const id = (entry.toolUseResult ?? entry.tool_use_result)?.agentId;
        if (id) named.add(id);
        if (id || part.is_error) calls.set(part.tool_use_id, false);
      }
      return {named, unnamed: [...calls.values()].filter(Boolean).length};
    },
  },
  codex: {
    own: events => events.map(event => event.thread_id),
    id: entries => entries.find(entry => entry.type === 'session_meta')?.payload?.id,
    startedByAgent: entries => Boolean(entries.find(entry => entry.type === 'session_meta')?.payload?.source?.subagent),
    helperId: entries => HARNESS.codex.id(entries),
    counted: entries => entries.some(({type, payload}) => type === 'token_usage_record' && payload.thread_id === HARNESS.codex.id(entries)),
    ended: entries => entries.findLast(({payload}) => ['task_started', 'task_complete', 'turn_aborted'].includes(payload?.type))?.payload.type === 'task_complete',
    starts(entries) {
      const items = entries.map(entry => entry.payload?.item ?? entry.item).filter(Boolean);
      const named = new Set(items.flatMap(item => item.type === 'SubAgentActivity' && item.kind === 'started' ? [item.agent_thread_id] : item.receiver_thread_ids || []));
      const calls = [...new Map(items.filter(item => item.type === 'collab_tool_call').map((item, i) => [item.id ?? i, item])).values()];
      const spawns = calls.filter(item => item.tool === 'spawn_agent');
      const nameless = spawns.filter(item => item.status !== 'failed' && !item.receiver_thread_ids?.length).length;
      return {named, unnamed: spawns.length || named.size ? nameless : Math.min(calls.length, 1)};
    },
  },
};

function splitSessions(harness, events, texts) {
  const {own, id, startedByAgent, helperId, counted, ended, starts} = HARNESS[harness];
  const ownIds = new Set(own(events).filter(Boolean));
  const sessions = texts.map(readLines).map(({entries, whole}) => {
    const byAgent = startedByAgent(entries);
    const byCommand = !byAgent && ownIds.size > 0 && Boolean(id(entries)) && !ownIds.has(id(entries));
    return {entries, byAgent, byCommand, complete: whole && ended(entries) && counted(entries)};
  });
  const helpers = sessions.filter(({byAgent, byCommand}) => byAgent || byCommand);
  const agents = helpers.filter(({byAgent}) => byAgent);
  const {named, unnamed} = starts([...events, ...sessions.flatMap(({entries}) => entries)]);
  const wanted = [...named].filter(one => !ownIds.has(one));
  const recorded = new Set(agents.map(({entries}) => helperId(entries)));
  const missing = Math.max(wanted.filter(one => !recorded.has(one)).length, wanted.length + unnamed - agents.length);
  return {own: sessions.filter(one => !helpers.includes(one)), helpers, incomplete: missing + helpers.filter(({complete}) => !complete).length};
}

module.exports = {parsed, sessionTexts, splitSessions};
