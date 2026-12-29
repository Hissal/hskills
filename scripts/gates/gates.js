'use strict';

const SOURCE = 'disable-model-invocation';
const WRITER = 'node scripts/gates/write-gates.js';
const CODEX_FILE = 'agents/openai.yaml';

const CODEX = { harness: 'Codex', parent: 'policy', key: 'allow_implicit_invocation' };
const OPENCODE = { harness: 'OpenCode', parent: 'metadata', key: 'opencode/autoinvoke' };

const stripComment = (v) => v.replace(/(^|\s+)#.*$/, '').trim();
const keyPattern = (key) => new RegExp('^(\\s*)(?:' + key.replace(/[/]/g, '\\/') + '|"' + key + '"|\'' + key + '\'):(.*)$');

// OpenCode documents the quoted string as the portable form and also accepts a
// YAML boolean:
// https://github.com/anomalyco/opencode/blob/582c974ee362683f5dd5c7f9741cae207581c6b5/packages/web/src/content/docs/skills.mdx#L52-L53
CODEX.parse = (v) => ({ true: true, false: false })[v];
CODEX.format = (b) => String(b);
OPENCODE.parse = (v) => ({ true: true, false: false, '"true"': true, '"false"': false, "'true'": true, "'false'": false })[v];
OPENCODE.format = (b) => '"' + b + '"';

function source(fm) {
  const at = fm.findIndex((l) => l.startsWith(SOURCE + ':'));
  if (at < 0) return { userInvoked: false };
  const v = stripComment(fm[at].slice(SOURCE.length + 1));
  if (v === 'true') return { userInvoked: true, line: at };
  if (v === 'false') return { userInvoked: false, line: at };
  return { error: SOURCE + ' is "' + v + '"; set it to true or false', line: at };
}

const expected = (src) => !src.userInvoked;

function find(lines, gate) {
  const p = lines.findIndex((l) => l.startsWith(gate.parent + ':'));
  if (p < 0) return { state: 'noparent' };
  if (stripComment(lines[p].slice(gate.parent.length + 1)) !== '') return { state: 'flow', line: p };
  let end = p + 1;
  while (end < lines.length && (lines[end].trim() === '' || /^\s/.test(lines[end]))) end++;
  const children = lines.slice(p + 1, end);
  const first = children.find((l) => l.trim() !== '' && !/^\s*#/.test(l));
  const indent = first ? first.match(/^\s*/)[0] : '  ';
  const re = keyPattern(gate.key);
  for (let i = p + 1; i < end; i++) {
    const m = lines[i].match(re);
    if (!m || m[1] !== indent) continue;
    const raw = stripComment(m[2]);
    const value = gate.parse(raw);
    return value === undefined ? { state: 'invalid', raw, line: i } : { state: 'ok', value, line: i };
  }
  while (end > p + 1 && lines[end - 1].trim() === '') end--;
  return { state: 'nokey', parentLine: p, end, indent };
}

function set(lines, gate, value, where) {
  const f = find(lines, gate);
  const out = lines.slice();
  const formatted = gate.format(value);
  if (f.state === 'flow') throw new Error(where + ': `' + gate.parent + ':` is not a block mapping; rewrite it as one, then rerun');
  if (f.state === 'ok' || f.state === 'invalid') {
    const m = out[f.line].match(keyPattern(gate.key));
    const comment = (m[2].match(/\s+#.*$/) || [''])[0];
    out[f.line] = out[f.line].slice(0, out[f.line].length - m[2].length) + ' ' + formatted + comment;
  } else if (f.state === 'nokey') {
    out.splice(f.end, 0, f.indent + gate.key + ': ' + formatted);
  } else {
    out.push(gate.parent + ':', '  ' + gate.key + ': ' + formatted);
  }
  return out;
}

function splitFile(text) {
  const bom = text.startsWith('﻿') ? '﻿' : '';
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const body = text.slice(bom.length);
  const final = body === '' || body.endsWith('\n');
  const lines = body.split(/\r?\n/);
  if (final) lines.pop();
  return { bom, eol, lines, final };
}
const joinFile = (f) => f.bom + f.lines.join(f.eol) + (f.final || !f.lines.length ? f.eol : '');

function generate(skillText, codexText, where) {
  const md = splitFile(skillText);
  const end = md.lines[0] === '---' ? md.lines.indexOf('---', 1) : -1;
  if (end < 0) throw new Error(where + ': SKILL.md has no frontmatter');
  const fm = md.lines.slice(1, end);
  const src = source(fm);
  if (src.error) throw new Error(where + ': ' + src.error);
  const value = expected(src);
  md.lines = [md.lines[0], ...set(fm, OPENCODE, value, where + ' SKILL.md'), ...md.lines.slice(end)];
  const cx = codexText === null ? { bom: '', eol: '\n', lines: [], final: true } : splitFile(codexText);
  cx.lines = set(cx.lines, CODEX, value, where + ' ' + CODEX_FILE);
  return { skillMd: joinFile(md), codex: joinFile(cx) };
}

module.exports = { SOURCE, WRITER, CODEX_FILE, CODEX, OPENCODE, source, expected, find, generate, splitFile };
