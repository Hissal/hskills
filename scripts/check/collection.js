'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const vendorLock = require('../vendor/lock');

const { parseMetadata, resolveSkills } = require('./metadata');

const BOM = '\uFEFF';
const NOT_REFERENCES = new Set(['SKILL.md', 'NOTICE.md']);

function listFiles(root) {
  const ls = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8' });
  if (ls.status !== 0) throw new Error('git ls-files failed in ' + root + ': ' + (ls.stderr || '').trim());
  return ls.stdout.split('\0').filter((f) => {
    if (!f) return false;
    try { return fs.lstatSync(path.join(root, f)).isFile(); } catch (e) { return false; }
  }).sort();
}

function splitFrontmatter(text) {
  const lines = text.replace(BOM, '').split(/\r?\n/);
  if (lines[0] !== '---') return { frontmatter: null, body: lines, bodyLine: 1 };
  const end = lines.indexOf('---', 1);
  if (end < 0) return { frontmatter: null, body: lines, bodyLine: 1 };
  return { frontmatter: lines.slice(1, end), fmLine: 2, body: lines.slice(end + 1), bodyLine: end + 2 };
}

function unfenced(text, visit) {
  let fence = null;
  text.split(/\r?\n/).forEach((raw, i) => {
    const f = raw.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      return;
    }
    if (!fence) visit(raw, i + 1);
  });
}

function links(text, { inPage = false } = {}) {
  const out = [];
  unfenced(text, (raw, number) => {
    const line = raw.replace(/(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)/g, '');
    const found = [];
    for (const m of line.matchAll(/\]\(\s*(<[^>]*>|[^)\s]+)[^)]*\)/g)) found.push(m[1]);
    const def = line.match(/^\s{0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)/);
    if (def) found.push(def[1]);
    for (let t of found) {
      t = t.replace(/^<|>$/g, '');
      const anchor = decode((t.match(/#(.*)$/) || [])[1] || '');
      t = t.replace(/[#?].*$/, '');
      if ((!t && !(inPage && anchor)) || /^[a-z][a-z0-9+.-]*:/i.test(t) || t.startsWith('/') || t.startsWith('\\')) continue;
      out.push({ target: decode(t), anchor, line: number });
    }
  });
  return out;
}

function decode(text) {
  try { return decodeURIComponent(text); } catch (e) { return text; }
}

function anchors(text) {
  const out = new Set();
  unfenced(text, (line) => {
    for (const m of line.matchAll(/<a\s[^>]*\b(?:id|name)="([^"]+)"/g)) out.add(m[1]);
    const heading = line.match(/^\s{0,3}#{1,6}\s+(.*?)(?:\s+#+)?\s*$/);
    if (!heading) return;
    const slug = heading[1].replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '').replace(/ /g, '-');
    let unique = slug;
    for (let n = 1; out.has(unique); n++) unique = slug + '-' + n;
    out.add(unique);
  });
  return out;
}

function load(root) {
  const files = listFiles(root);
  const known = new Set(files);
  for (const f of files) for (let d = path.posix.dirname(f); d !== '.'; d = path.posix.dirname(d)) known.add(d);
  const cache = new Map();
  const bytes = (file) => {
    if (!cache.has(file)) cache.set(file, fs.readFileSync(path.join(root, file)));
    return cache.get(file);
  };
  const isText = (file) => !bytes(file).includes(0);
  const text = (file) => bytes(file).toString('utf8');

  const skills = files.filter((f) => /^skills\/(.+\/)?SKILL\.md$/.test(f)).map((skillMd) => {
    const dir = path.posix.dirname(skillMd);
    const own = files.filter((f) => f.startsWith(dir + '/'));
    return Object.assign({ dir, name: path.posix.basename(dir), skillMd, files: own }, splitFrontmatter(text(skillMd)));
  });

  for (const skill of skills) skill.metadata = parseMetadata(skill.frontmatter);

  let vendor;
  const getVendor = () => {
    if (!vendor) vendor = known.has(vendorLock.LOCK) ? Object.assign({ exists: true }, vendorLock.parse(text(vendorLock.LOCK))) : { exists: false, entries: [], errors: [] };
    return vendor;
  };

  let manifest;
  let release;
  let releaseLoaded = false;
  return {
    get manifest() {
      if (!manifest) manifest = files.includes(require('./manifest').FILE)
        ? Object.assign({ exists: true }, require('./manifest').parse(text(require('./manifest').FILE)))
        : { exists: false, data: null, errors: [] };
      return manifest;
    },
    resolved: resolveSkills(skills),
    root,
    get release() {
      if (!releaseLoaded) { release = require('./release').lastRelease(root); releaseLoaded = true; }
      return release;
    },
    files,
    skills,
    needsTables: require('./guide-tables').needsTables,
    bytes,
    text,
    isText,
    exists: (file) => known.has(file.replace(/\/$/, '')),
    references: (s) => s.files.filter((f) => f.endsWith('.md') && !NOT_REFERENCES.has(f.slice(s.dir.length + 1))),
    get vendor() { return getVendor(); },
    ownPaths: (file, skill) => {
      const out = [];
      let fence = null;
      text(file).split(/\r?\n/).forEach((line, i) => {
        const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
        if (f) { fence = fence === f[1][0] ? null : fence || f[1][0]; return; }
        if (fence) return;
        for (const m of line.matchAll(/`([^`\s]+)`/g)) {
          const target = m[1];
          const first = target.split('/')[0];
          if (!target.startsWith('./') && !(target.includes('/') && known.has(skill.dir + '/' + first) && !files.includes(skill.dir + '/' + first))) continue;
          out.push({ target, line: i + 1, path: path.posix.normalize(path.posix.join(path.posix.dirname(file), target)) });
        }
      });
      return out;
    },
    anchors: (file) => anchors(text(file)),
    links: (file, options) => links(text(file), options).map((l) => Object.assign(l, { path: path.posix.normalize(path.posix.join(path.posix.dirname(file), l.target.replace(/\\/g, '/'))) })),
  };
}

module.exports = { load, splitFrontmatter, links };
