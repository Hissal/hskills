'use strict';
const fs = require('node:fs');
const path = require('node:path');

const FOLDERS = {claude: '.claude/projects', codex: '.codex/sessions'};

function parsed(text) {
  return text.split(/\r?\n/).flatMap(line => { try { return line.trim() ? [JSON.parse(line)] : []; } catch { return []; } }).filter(entry => entry && typeof entry === 'object');
}

// The session files a run left in its home: one for the agent it started, and one for each helper.
function sessionTexts(home, harness) {
  const folder = path.join(home, FOLDERS[harness]);
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder, {recursive: true}).filter(name => name.endsWith('.jsonl')).sort().map(name => fs.readFileSync(path.join(folder, name), 'utf8'));
}

function isHelper(harness, entries) {
  if (harness === 'claude') return entries.some(entry => entry.isSidechain === true);
  return Boolean(entries.find(entry => entry.type === 'session_meta')?.payload?.source?.subagent);
}

module.exports = {parsed, sessionTexts, isHelper};
