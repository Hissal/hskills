// Floor guard: flags a change that reaches green the cheap way.
// Run with --help for usage. Needs Node 18 or newer and git; nothing else.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const STAMP = /^\/\/ floor-guard stamp: version (\S+) sha256 ([0-9a-f]{64})\n/;
const BASES = ['origin/HEAD', 'origin/main', 'origin/master', 'main', 'master'];

const HELP = `floor-guard: flags a change that reaches green the cheap way.

Usage:
  node floor-guard.mjs [--base <ref>] [--ci]   check the change
  node floor-guard.mjs --install <path.mjs> [--replace]
  node floor-guard.mjs --compare <path.mjs>
  node floor-guard.mjs --ratchet <name> <measured>
  node floor-guard.mjs --rules
  node floor-guard.mjs --help

Check (the default)
  Diffs the merge base of <ref> and HEAD against the working tree: commits,
  staged and unstaged changes and untracked files (ignored files are not
  read). Every changed file is read as text, whatever its attributes. With
  no --base, the first of ${BASES.join(', ')} that exists.
  Prints one line for each move it flags, never the matched text, in one of
  two tiers:
    "VIOLATION: <rule> <location>"  a move that is almost never right
    "FINDING: <rule> <location>"    a move that is sometimes the correct
                                    change, so the owner decides
  Exit 0 clean, 1 at least one violation, with or without findings, 2 could
  not run (not a git work tree, no merge base, an unreadable data file), 3
  findings and no violation. Exit 2 is never a pass; exit 3 is neither a
  failure nor a pass.
  --ci is for a CI job: findings are printed and the run exits 0. A violation
  still exits 1, and a run that could not start still exits 2.

  Violations: ${'{VIOLATIONS}'}
  Findings: ${'{FINDINGS}'}

  A test starts on a line a test-start pattern matches. assertion-removed
  names a test that held an assertion at the merge base and holds none now.
  test-deleted names each test gone from its file, or the file when it went
  with its tests. A test renamed or replaced within its file is not gone, nor
  is one of the same name added in another test file the change touches; a new
  test under another name in another file makes up for nothing. In a file
  where no test-start pattern matches, both rules read the file as a whole.

  The data file beside the guard (same name, .json) holds:
    ratchets    { "<name>": { "value": <number>, "better": "higher"|"lower" } }
    exceptions  [ { "id", "rule", "path" (glob), "reason", "owner", "expires" } ]
    patterns    { "<category>": [ "<regex>" ] }, extending the defaults;
                categories: ${'{CATEGORIES}'}
  It is compared with its state at the merge base. Tightening is silent:
  a ratchet moved the better way, a new ratchet or pattern, a removed
  exception. Loosening is a violation: a ratchet moved the worse way,
  flipped or removed, a removed pattern, a new or changed exception. An
  exception exempts its rule on its path only once it is in the merge base.
  The guard copy and its data file are not scanned as code; a copy in the
  work tree that was edited since it was stamped, or lost its stamp, is a
  violation (guard-edited).

--install <path.mjs>
  Copies this guard to <path.mjs>, stamped with its version and sha256, and
  creates the data file beside it when absent (never overwrites one).
  A copy that differs is left alone (exit 1) unless --replace is given.
  Prints GUARD, GUARD_STATE (created|unchanged|replaced|outdated|edited),
  UPDATE_LOOSENS, DATA, DATA_STATE (created|kept|invalid), VERSION and
  CHECK_COMMAND. Exit 0 done, 1 refused, 2 could not run.

--compare <path.mjs>
  Compares a copy with this guard. Prints GUARD, GUARD_STATE
  (missing|current|outdated|edited), COPY_VERSION, BUNDLED_VERSION,
  UPDATE_LOOSENS (no|yes|unknown), LOOSENED (when yes: each default rule
  or pattern the copy has and this guard lacks, and each rule that is a
  violation there and a finding here, read from the copy's text; the copy is
  never run), DATA and DATA_STATE (missing|present|invalid). UPDATE_LOOSENS
  is no only when the update drops no rule or pattern, turns no violation
  into a finding, and the copy is an unedited install of an older version;
  the same version with another body, a downgrade, an edited copy or a copy
  whose rules could not be read is unknown. Exit 0, or 2 when it could not
  compare.

--ratchet <name> <measured>
  Compares a value just measured with the value ratchets.<name> records in
  the data file beside this guard (the working tree's copy of it); <measured>
  is a plain number. Prints RATCHET, BETTER, RECORDED, MEASURED and
  RATCHET_STATE (held|improved|regressed). Held or improved exits 0;
  regressed prints "VIOLATION: ratchet-regressed <location>" and exits 1. A
  ratchet the data file does not record, a measurement that is not a plain
  number or no data file exits 2. It never writes the data file: record an
  improved value there yourself, which tightens the ratchet.

--rules
  Prints this guard's rules (RULE: <name> <violation|finding>) and default
  patterns (PATTERN: <category> <regex>).
`;

// Default patterns, one regex source per line. The data file's patterns add
// to these; they never replace them.
const DEFAULT_PATTERNS = {
  suppression: [
    '(?:[Ll]int|[Cc]heck|[Ww]arning|[Ii]nspection|[Aa]naly[sz]er)s?[-_ :]*(?:disable|ignore|off|suppress)',
    '\\b(?:noqa|nolint|NOLINT(?:NEXTLINE)?|nosec|nosemgrep)\\b',
    '\\bNOSONAR\\b',
    '\\b(?:gitleaks|trufflehog):allow\\b',
    '@ts-(?:ignore|nocheck|expect-error)\\b',
    '#\\s*type:\\s*ignore\\b',
    '\\b(?:istanbul|c8|v8)\\s+ignore\\b',
    'pragma:\\s*no\\s*cover\\b',
    '\\b[Ss]tryker\\s+disable\\b',
    '\\bExcludeFromCodeCoverage\\b',
    '\\b[Ss]uppress(?:Message|Warnings|ions?)\\b',
    '\\b[Rr]e[Ss]harper\\s+disable\\b',
  ],
  // The end of a block suppression: deleting one, but not its start, widens
  // the suppression with a removal alone.
  'suppression-end': [
    '(?:[Ll]int|[Cc]heck|[Ww]arning|[Ii]nspection|[Aa]naly[sz]er)s?[-_ :]*(?:enable|restore)\\b',
    '\\bNOLINTEND\\b',
    '\\b(?:istanbul|c8|v8)\\s+ignore\\s+(?:stop|end)\\b',
    '\\b[Ss]tryker\\s+restore\\b',
    '\\b[Rr]e[Ss]harper\\s+restore\\b',
  ],
  stub: [
    '\\b[Nn]ot\\s+[Ii]mplemented\\b',
    '\\bNotImplemented(?:Error|Exception)?\\b',
    '\\bunimplemented!',
    '\\btodo!\\s*\\(',
    '\\b(?:TODO|FIXME)\\b',
    '\\bcatch\\b[^{}]*\\{\\s*\\}',
    '\\bexcept\\b[^:]*:\\s*pass\\b',
  ],
  // A test run alone, so every other test in its file is left out. What these
  // match is a violation, and is taken out of a line before skip reads it.
  focus: [
    '\\.only\\s*\\(',
  ],
  skip: [
    '\\.(?:skip|only|todo)\\s*\\(',
    '\\b(?:xit|xdescribe|xtest|xcontext)\\s*\\(',
    '@(?:\\w+\\.)*(?:skip|skipIf|skipif|skipUnless)\\b',
    '\\bpytest\\.skip\\s*\\(',
    '@(?:Ignore|Disabled)\\b',
    '\\[\\s*(?:Ignore|Explicit)\\b',
    '\\bSkip\\s*=\\s*"',
    '\\.Skip(?:Now|f)?\\s*\\(',
    '\\b[Aa]ssert\\.(?:Pass|Ignore|Inconclusive)\\s*\\(',
  ],
  'test-file': [
    '(?:^|/)(?:tests?|__tests__|specs?)/',
    '\\.(?:test|spec)\\.[^/]+$',
    '_(?:test|spec)\\.[^/]+$',
    '(?:^|/)test_[^/]+$',
    '[a-z0-9](?:Tests?|Spec)\\.[^/]+$',
  ],
  // The line a test starts on. A skipped test is still a test.
  'test-start': [
    '(?:^|[^\\w$.])(?:t\\.)?x?(?:it|test)(?:\\.(?:skip|only|todo|each|fails|failing|concurrent|sequential|serial|skipIf|runIf))*[(`]',
    '\\[\\s*Test\\s*[\\](,]',
    '^\\s*(?:async\\s+)?def\\s+test_',
    '^\\s*func\\s+(?:\\([^)]*\\)\\s*)?Test',
  ],
  assertion: [
    '\\b(?:[Aa]ssert\\w*|expect\\w*|[Ss]hould\\w*|[Vv]erify\\w*)\\s*[.(!]',
    '^\\s*assert\\s',
    '\\bt\\.(?:Error|Fatal)f?\\s*\\(',
    '\\brequire\\.\\w+\\s*\\(',
  ],
};
// An empty handler, read from the changed file itself so that one emptied by
// a deletion alone is found: a catch whose braces hold only whitespace and
// comments, wherever its lines break; or an except whose block holds nothing
// but pass and comments.
const EXCEPT_OPEN = /^(\s*)except\b[^:]*:\s*(?:#.*)?$/;
const PASS = /^\s*pass\s*(?:#.*)?$/;
const COMMENT = /^\s*#/;
const BLANK = /^\s*$/;

// A suppression marker that covers its own or the next line, not a block.
const LINE_SCOPED = /(?:next-?line|disable-line)\b/i;

const LINE_RULES = ['suppression-added', 'unfinished-work', 'test-focused', 'test-skipped', 'test-deleted', 'assertion-removed'];
const DATA_RULES = ['ratchet-loosened', 'pattern-removed', 'exception-added'];
const RULES = [...LINE_RULES, ...DATA_RULES, 'guard-edited', 'ratchet-regressed'];
// The rules whose move is sometimes the correct change, so the owner decides.
// Every other rule is a violation. --compare reads this list from a copy.
const FINDING_RULES = ['suppression-added', 'unfinished-work', 'test-skipped', 'test-deleted', 'assertion-removed'];

// What an agent does with a finding: the constraints and verifying skills say
// the same.
const ON_FINDING = `For each finding, make the proper fix where one exists, then run the guard
again. A finding stands only when the flagged move is itself the correct
change. State each one that stands under a "## Floor findings" heading in the
pull request body, the one place it is written down: its rule and location,
what you did, why, and the alternative you weighed.
With the owner present, also tell them at task end, and wait for their answer
before you call the work done. With no owner present, such as a headless or
delegated run, finish the work, open the pull request and hand it back as
finished.`;

class CannotRun extends Error {}

// ---- small helpers -------------------------------------------------------

function git(args, options = {}) {
  const r = spawnSync('git', ['-c', 'core.quotePath=false', ...args], { encoding: 'utf8', maxBuffer: 1 << 30, cwd: options.cwd, env: options.env });
  if (r.error) throw new CannotRun('git did not start: ' + r.error.message);
  if (r.status !== 0) {
    if (options.allowFail) return null;
    throw new CannotRun('git ' + args.filter((a, i) => a !== '-c' && args[i - 1] !== '-c')[0] + ' failed: ' + (r.stderr || '').trim().split('\n')[0]);
  }
  return r.stdout;
}

const lf = (text) => text.replace(/\r\n/g, '\n');
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const slash = (p) => p.split(path.sep).join('/');
// A path as printed: quoted when it holds a control character or a quote, so
// that each finding stays one line.
const shown = (p) => (/[\x00-\x1f\x7f"]/.test(p) ? JSON.stringify(p) : p);
// A path with its links and, on Windows, its 8.3 short names resolved, so
// that git's top level and this file's own path compare equal. A missing
// file resolves through its folder.
const canonicalPath = (p) => {
  const abs = path.resolve(p);
  try { return fs.realpathSync.native(abs); } catch {
    try { return path.join(fs.realpathSync.native(path.dirname(abs)), path.basename(abs)); } catch { return abs; }
  }
};
const dataPathOf = (guard) => guard.replace(/\.[^./\\]*$/, '') + '.json';

// A guard file's body (without its stamp, LF line endings) and its stamp.
function readGuard(file) {
  const text = lf(fs.readFileSync(file, 'utf8'));
  const m = text.match(STAMP);
  return { body: m ? text.replace(STAMP, '') : text, stamp: m ? { version: m[1], hash: m[2] } : null };
}

function ownVersion() {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(path.dirname(SELF), 'version.json'), 'utf8')).version;
    if (typeof v === 'string' && /^\S+$/.test(v)) return v;
  } catch { /* fall through to the stamp */ }
  const { stamp } = readGuard(SELF);
  return stamp ? stamp.version : 'unknown';
}

function unquote(p) {
  if (!p.startsWith('"')) return p;
  const bytes = [];
  const s = p.slice(1, -1);
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '\\') { bytes.push(...Buffer.from(s[i], 'utf8')); continue; }
    const next = s[++i];
    if (/[0-7]/.test(next)) { bytes.push(parseInt(s.slice(i, i + 3), 8)); i += 2; }
    else bytes.push({ n: 10, t: 9, r: 13, b: 8, f: 12, v: 11, a: 7 }[next] || next.charCodeAt(0));
  }
  return Buffer.from(bytes).toString('utf8');
}

function globRegex(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') { out += '(?:.*/)?'; i += 2; } else { out += '.*'; i += 1; }
    } else if (ch === '*') out += '[^/]*';
    else if (ch === '?') out += '[^/]';
    else out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + out + '$');
}

// Key order does not change what an entry means.
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
}

// ---- the data file -------------------------------------------------------

function parseData(text, where) {
  if (text === null) return { ratchets: {}, exceptions: [], patterns: {} };
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new CannotRun(where + ' is not JSON: ' + e.message); }
  const bad = (what) => { throw new CannotRun(where + ': ' + what); };
  if (!data || typeof data !== 'object' || Array.isArray(data)) bad('must be a JSON object');
  const ratchets = data.ratchets === undefined ? {} : data.ratchets;
  if (!ratchets || typeof ratchets !== 'object' || Array.isArray(ratchets)) bad('ratchets must be an object');
  for (const [name, r] of Object.entries(ratchets)) {
    if (!r || typeof r !== 'object' || typeof r.value !== 'number' || !Number.isFinite(r.value)) bad('ratchet ' + name + ' needs a number value');
    if (r.better !== 'higher' && r.better !== 'lower') bad('ratchet ' + name + ' needs better: "higher" or "lower"');
  }
  const exceptions = data.exceptions === undefined ? [] : data.exceptions;
  if (!Array.isArray(exceptions)) bad('exceptions must be an array');
  const ids = new Set();
  for (const x of exceptions) {
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id) bad('each exception needs an id');
    if (ids.has(x.id)) bad('exception id ' + x.id + ' appears twice');
    ids.add(x.id);
    if (!LINE_RULES.includes(x.rule)) bad('exception ' + x.id + ' needs a rule, one of ' + LINE_RULES.join(', '));
    if (typeof x.path !== 'string' || !x.path) bad('exception ' + x.id + ' needs a path glob');
  }
  const patterns = data.patterns === undefined ? {} : data.patterns;
  if (!patterns || typeof patterns !== 'object' || Array.isArray(patterns)) bad('patterns must be an object');
  for (const [category, list] of Object.entries(patterns)) {
    if (!(category in DEFAULT_PATTERNS)) bad('unknown pattern category ' + category);
    if (!Array.isArray(list) || list.some((p) => typeof p !== 'string')) bad('patterns.' + category + ' must be an array of strings');
    for (const p of list) {
      try { new RegExp(p); } catch { bad('a patterns.' + category + ' entry is not a valid regex'); }
    }
  }
  return { ratchets, exceptions, patterns };
}

function compareData(base, now, where) {
  const violations = [];
  for (const [name, was] of Object.entries(base.ratchets)) {
    const is = now.ratchets[name];
    const worse = !is || is.better !== was.better || (was.better === 'higher' ? is.value < was.value : is.value > was.value);
    if (worse) violations.push({ rule: 'ratchet-loosened', at: where + ' ratchets.' + name });
  }
  for (const [category, list] of Object.entries(base.patterns)) {
    const kept = now.patterns[category] || [];
    if (list.some((p) => !kept.includes(p))) violations.push({ rule: 'pattern-removed', at: where + ' patterns.' + category });
  }
  for (const x of now.exceptions) {
    const was = base.exceptions.find((b) => b.id === x.id);
    if (!was || canonical(was) !== canonical(x)) violations.push({ rule: 'exception-added', at: where + ' exceptions.' + x.id });
  }
  return violations;
}

// ---- the diff ------------------------------------------------------------

function resolveBase(explicit) {
  if (explicit) return explicit;
  for (const ref of BASES) if (git(['rev-parse', '--verify', '--quiet', ref + '^{commit}'], { allowFail: true }) !== null) return ref;
  throw new CannotRun('no base ref found (tried ' + BASES.join(', ') + '); pass --base <ref>');
}

// The merge base against the working tree, untracked files included, read
// through a throwaway index so the real one is never touched. Every file is
// diffed as text, so neither git's binary guess nor a -diff attribute leaves
// a changed file unread.
function readDiff(top, mergeBase) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'floor-guard-'));
  try {
    const index = path.join(tmp, 'index');
    const real = path.resolve(top, git(['rev-parse', '--git-path', 'index']).trim());
    // The copy keeps the index's mtime: git rereads a file changed in the
    // same instant the index was written only while the index looks that
    // old, so a fresh mtime would hide a same-size edit.
    if (fs.existsSync(real)) {
      fs.copyFileSync(real, index);
      const { atime, mtime } = fs.statSync(real);
      fs.utimesSync(index, atime, mtime);
    }
    const env = Object.assign({}, process.env, { GIT_INDEX_FILE: index });
    git(['add', '-A', '--', '.'], { env });
    const tree = git(['write-tree'], { env }).trim();
    const diff = git(['-c', 'diff.relative=false', 'diff', '--cached', '-M', '--unified=0', '--no-color', '--no-ext-diff', '--no-textconv', '--text',
      '--ignore-submodules', '--src-prefix=a/', '--dst-prefix=b/', mergeBase, '--'], { env });
    return { diff, tree };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function parseDiff(diff) {
  const files = [];
  let cur = null;
  let inHeader = false;
  let oldLine = 0;
  let newLine = 0;
  let gap = null;
  let at = 0;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      cur = { old: null, new: null, added: [], removed: [], gaps: [], hunks: [] };
      files.push(cur);
      gap = null;
      inHeader = true;
      const rest = line.slice(11);
      const half = (rest.length - 1) / 2;
      if (Number.isInteger(half) && rest[half] === ' ' && rest.slice(0, half).replace(/^"?a\//, '') === rest.slice(half + 1).replace(/^"?b\//, '')) {
        const p = unquote(rest.slice(0, half).replace(/^(")?a\//, '$1'));
        cur.old = p;
        cur.new = p;
      }
    } else if (!cur) continue;
    else if (line.startsWith('@@')) {
      inHeader = false;
      const m = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
      oldLine = Number(m[1]);
      newLine = Number(m[3]);
      cur.hunks.push({ old: oldLine, oldCount: m[2] === undefined ? 1 : Number(m[2]), new: newLine, newCount: m[4] === undefined ? 1 : Number(m[4]) });
      // Where the hunk's removed lines sat, as the count of new lines before
      // them: a hunk lists its removed lines before its added ones.
      at = m[4] === '0' ? newLine : newLine - 1;
      // A hunk that adds nothing removes lines after its new start line.
      gap = m[4] === '0' ? { after: newLine, removed: [] } : null;
      if (gap) cur.gaps.push(gap);
    } else if (inHeader) {
      if (line.startsWith('new file mode')) cur.old = null;
      else if (line.startsWith('deleted file mode')) cur.new = null;
      else if (line.startsWith('rename from ')) cur.old = unquote(line.slice(12));
      else if (line.startsWith('rename to ')) cur.new = unquote(line.slice(10));
      else if (line.startsWith('--- ')) cur.old = line.slice(4) === '/dev/null' ? null : unquote(line.slice(4)).replace(/^a\//, '');
      else if (line.startsWith('+++ ')) cur.new = line.slice(4) === '/dev/null' ? null : unquote(line.slice(4)).replace(/^b\//, '');
    } else if (line.startsWith('+')) cur.added.push({ line: newLine++, text: line.slice(1) });
    else if (line.startsWith('-')) {
      cur.removed.push({ line: oldLine++, text: line.slice(1), at });
      if (gap) gap.removed.push(line.slice(1));
    }
  }
  return files;
}

// The text of each path in a tree, by path; a path that is not a readable
// blob maps to null. Blobs are named to cat-file by object id, found through
// ls-tree -z, so any path works, one holding a newline included.
function readBlobs(tree, paths) {
  const out = new Map();
  if (!paths.length) return out;
  const want = new Set(paths);
  const ids = new Map();
  for (const entry of git(['ls-tree', '-r', '-z', '--full-tree', tree]).split('\0')) {
    const tab = entry.indexOf('\t');
    const [, type, oid] = entry.slice(0, tab).split(' ');
    if (type === 'blob' && want.has(entry.slice(tab + 1))) ids.set(entry.slice(tab + 1), oid);
  }
  for (const p of paths) if (!ids.has(p)) out.set(p, null);
  const found = paths.filter((p) => ids.has(p));
  if (!found.length) return out;
  const r = spawnSync('git', ['cat-file', '--batch'], { input: found.map((p) => ids.get(p)).join('\n') + '\n', maxBuffer: 1 << 30 });
  if (r.error || r.status !== 0) throw new CannotRun('git cat-file failed: ' + (r.error ? r.error.message : String(r.stderr).trim().split('\n')[0]));
  const buf = r.stdout;
  let at = 0;
  for (const p of found) {
    const end = buf.indexOf(10, at);
    const header = buf.subarray(at, end).toString('utf8').split(' ');
    at = end + 1;
    if (header[1] !== 'blob') { out.set(p, null); continue; }
    const size = Number(header[2]);
    out.set(p, buf.subarray(at, at + size).toString('utf8'));
    at += size + 1;
  }
  return out;
}

// The index past whitespace and // or /* */ comments from s[i].
function skipTrivia(s, i) {
  for (;;) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (s.startsWith('//', i)) {
      const end = s.indexOf('\n', i);
      i = end < 0 ? s.length : end;
    } else if (s.startsWith('/*', i)) {
      const end = s.indexOf('*/', i + 2);
      i = end < 0 ? s.length : end + 2;
    } else return i;
  }
}

// The index past the balanced (...) group that opens at s[i], or -1.
function skipParens(s, i) {
  for (let depth = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')' && --depth === 0) return i + 1;
  }
  return -1;
}

// The empty handlers in a file's text, as 1-based { open, close } line spans;
// an except span also carries its indent, since its block has no closing line.
function emptyHandlers(text) {
  const spans = [];
  const starts = [0];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
  const lineAt = (offset) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) lo = mid; else hi = mid - 1;
    }
    return lo + 1;
  };
  // catch, an optional (clause), an optional C# when (filter), then { }.
  for (const m of text.matchAll(/\bcatch\b/g)) {
    let i = skipTrivia(text, m.index + m[0].length);
    if (text[i] === '(') i = skipParens(text, i);
    if (i < 0) continue;
    i = skipTrivia(text, i);
    if (/^when\b/.test(text.slice(i, i + 5))) {
      i = skipTrivia(text, i + 4);
      if (text[i] !== '(' || (i = skipParens(text, i)) < 0) continue;
      i = skipTrivia(text, i);
    }
    if (text[i] !== '{') continue;
    const close = skipTrivia(text, i + 1);
    if (text[close] === '}') spans.push({ open: lineAt(m.index), close: lineAt(close) });
  }
  const src = text.split('\n').map((l) => l.replace(/\r$/, ''));
  src.forEach((l, i) => {
    const m = l.match(EXCEPT_OPEN);
    if (!m) return;
    // Comment lines count as blank, at any indent; one indented into the
    // block still extends the span.
    let last = -1;
    let passed = false;
    for (let j = i + 1; j < src.length; j++) {
      if (BLANK.test(src[j])) continue;
      const deeper = src[j].match(/^\s*/)[0].length > m[1].length;
      if (COMMENT.test(src[j])) { if (deeper) last = j; continue; }
      if (!deeper) break;
      if (!PASS.test(src[j])) return;
      passed = true;
      last = j;
    }
    if (passed) spans.push({ open: i + 1, close: last + 1, indent: m[1].length });
  });
  return spans;
}

// A taker over added lines: take(removed, fits) consumes one added line with
// the removed line's text, whitespace trimmed, that fits allows, and says
// whether it found one. Each added line is taken at most once.
function takeBack(added) {
  const byText = new Map();
  for (const a of added) {
    const key = a.text.trim();
    if (!byText.has(key)) byText.set(key, []);
    byText.get(key).push(a);
  }
  return (removed, fits = () => true) => {
    const list = byText.get(removed.text.trim()) || [];
    const i = list.findIndex(fits);
    if (i >= 0) list.splice(i, 1);
    return i >= 0;
  };
}

// The new line number of an old line the diff kept.
function newLineOf(f, oldLine) {
  let shift = 0;
  for (const h of f.hunks) {
    const before = h.oldCount === 0 ? h.old < oldLine : h.old + h.oldCount - 1 < oldLine;
    if (before) shift += h.newCount - h.oldCount;
  }
  return oldLine + shift;
}

// ---- the tests in a file -------------------------------------------------

const any = (list, text) => list.some((r) => r.test(text));
// A text with every match of the patterns taken out.
const without = (list, text) => list.reduce((t, r) => t.replace(new RegExp(r.source, 'g'), ' '), text);
const indentOf = (l) => l.match(/^\s*/)[0].length;

// A text's lines with their comments blanked, so that code commented out
// counts as gone. A comment opens a line or follows whitespace; a block
// comment over several lines counts only when it opens one, since a glob in
// a string holds the same two characters.
function codeLines(text) {
  const src = text.split('\n');
  const lastClose = src.findLastIndex((l) => l.includes('*/'));
  let inBlock = false;
  return src.map((l, i) => {
    let line = l;
    if (inBlock || (/^\s*\/\*/.test(l) && i <= lastClose)) {
      const end = l.indexOf('*/', inBlock ? 0 : l.indexOf('/*') + 2);
      inBlock = end < 0;
      if (inBlock) return '';
      line = ' '.repeat(end + 2) + l.slice(end + 2);
    }
    return line.replace(/\/\*.*?\*\//g, ' ').replace(/^\s*(?:\*|#(?![[!])).*$|(?:^|\s)(?:\/\/|#\s).*$/, '');
  });
}

// What a test that starts on line i and ends before line next is called, the
// line its name is on, and the rest of that line: the string a call opens
// with, or the one after its table (.each), else the function declared there
// or below the attributes, else the whole line. The id tells the test from
// those in other files: its name, or its whole text when no name could be read.
function nameOf(code, i, next, starts) {
  const text = code.slice(i, next).join('\n').trim();
  const call = starts.map((r) => code[i].match(r)).find((m) => m && /[(`]$/.test(m[0]) && !/^\s*[[@#]/.test(m[0]));
  if (call) {
    let rest = code[i].slice(call.index + call[0].length);
    let line = i;
    if (BLANK.test(rest) && i + 1 < code.length) rest = code[++line];
    const m = rest.match(/^(?:[^'"`{]*\)\s*\()?\s*(['"`])((?:\\.|(?!\1).)*)\1/);
    if (m) return { key: m[2], id: m[2], line, rest: rest.slice(m[0].length) };
    const table = /\.\w+[(`]$/.test(call[0]) && text.match(/[\])}`]\s*\(\s*(['"`])((?:\\.|(?!\1).)*)\1/);
    if (!table) return { key: rest.trim(), id: text, line, rest };
    const end = table.index + table[0].length;
    return { key: table[2], id: table[2], line: i + text.slice(0, end).split('\n').length - 1, rest: text.slice(end).split('\n')[0] };
  }
  const bare = (l) => l.replace(/^\s*(?:(?:#?\[[^\]]*\]|@[\w.]+(?:\([^)]*\))?)\s*)+/, '');
  let line = i;
  while (BLANK.test(bare(code[line])) && line + 1 < code.length) line++;
  const head = bare(code[line]);
  const m = head.match(/([\w$]+)(?:<[^<>()]*>)?\(/);
  return m ? { key: m[1], id: m[1], line, rest: head.slice(m.index + m[0].length) } : { key: head.trim(), id: text, line, rest: head };
}

// A file's tests, and whether the file as a whole holds an assertion. A test
// runs from its start line to the next one, or to where its block ends: the
// first line no deeper than its start once the block has closed, or, after a
// def, once one is reached. A skip marker is no assertion, whatever it is
// called, and neither is a test's own name.
function testsIn(text, re) {
  const code = codeLines(text);
  const asserts = (l) => any(re.assertion, without(re.skip, l));
  const starts = code.flatMap((l, i) => (any(re['test-start'], l) ? [i] : []));
  const tests = starts.map((start, n) => {
    const next = n + 1 < starts.length ? starts[n + 1] : code.length;
    const { key, id, line, rest } = nameOf(code, start, next, re['test-start']);
    const indent = indentOf(code[start]);
    let holds = asserts(rest);
    let closed = /^\s*(?:async\s+)?def\b/.test(code[start]);
    for (let i = line + 1; i < next && !holds; i++) {
      if (BLANK.test(code[i])) continue;
      if (indentOf(code[i]) <= indent) {
        const closes = /^\s*[)\]}]/.test(code[i]);
        if (indentOf(code[i]) < indent || (closed && !closes)) break;
        if (closes) closed = true;
      }
      holds = asserts(code[i]);
    }
    return { line: start + 1, named: line + 1, key, id, asserts: holds };
  });
  return { tests, asserts: code.some(asserts) };
}

// Pairs each test at the merge base with the test it is now, and returns the
// pairs and the old tests left over, which are gone. Within a file, a test
// pairs with the one on the line the diff kept, then with one of the same
// name; then with one of the same name in any file; then, taken as renamed,
// with one in the same place, or with the next one left in the file. The last
// two hold only for a file that kept its path: git calls a new file a rename
// of a deleted one when they are merely alike.
function pairTests(changed) {
  const was = [];
  const is = [];
  for (const { f, old, now } of changed) {
    const gone = new Set(f.removed.map((r) => r.line));
    const hunk = (line, from, count) => f.hunks.findIndex((h) => line >= h[from] && line < h[from] + h[count]);
    for (const t of old ? old.tests : []) was.push({ ...t, f, kept: gone.has(t.named) ? null : newLineOf(f, t.named), hunk: hunk(t.named, 'old', 'oldCount') });
    for (const t of now ? now.tests : []) is.push({ ...t, f, hunk: hunk(t.named, 'new', 'newCount') });
  }
  const pairs = [];
  const take = (where, same) => {
    const byPlace = new Map();
    for (const n of is) {
      if (n.paired) continue;
      if (!byPlace.has(where(n))) byPlace.set(where(n), []);
      byPlace.get(where(n)).push(n);
    }
    for (const o of was) {
      if (o.paired) continue;
      const n = (byPlace.get(where(o)) || []).find((x) => !x.paired && same(o, x));
      if (!n) continue;
      o.paired = n.paired = true;
      pairs.push({ was: o, is: n });
    }
  };
  const inFile = (t) => t.f;
  take(inFile, (o, n) => o.key === n.key && o.kept === n.named);
  take(inFile, (o, n) => o.key === n.key);
  take((t) => t.id, () => true);
  const stayed = (t) => t.f.old === t.f.new;
  take(inFile, (o, n) => stayed(o) && o.hunk >= 0 && o.hunk === n.hunk);
  take(inFile, stayed);
  return { pairs, gone: was.filter((t) => !t.paired) };
}

// ---- check ---------------------------------------------------------------

function check(args) {
  const top = git(['rev-parse', '--show-toplevel'], { allowFail: true });
  if (top === null) throw new CannotRun('not inside a git work tree');
  const root = canonicalPath(top.trim());
  process.chdir(root);
  const base = resolveBase(args.base);
  const mergeBase = git(['merge-base', base, 'HEAD'], { allowFail: true });
  if (mergeBase === null) throw new CannotRun('no merge base between ' + base + ' and HEAD (a shallow clone needs its full history)');
  const mb = mergeBase.trim();

  const inside = (abs) => { const r = path.relative(root, abs); return r && !r.startsWith('..') && !path.isAbsolute(r) ? slash(r) : null; };
  const selfRel = inside(canonicalPath(SELF));
  const dataAbs = dataPathOf(SELF);
  const dataRel = inside(canonicalPath(dataAbs));
  const where = dataRel || slash(dataAbs);
  const nowText = fs.existsSync(dataAbs) ? fs.readFileSync(dataAbs, 'utf8') : null;
  const now = parseData(nowText, 'the data file ' + where);
  const baseText = dataRel ? git(['show', mb + ':' + dataRel], { allowFail: true }) : nowText;
  const was = parseData(baseText, 'the data file ' + where + ' at the merge base');

  const flagged = compareData(was, now, where);
  // A copy in the work tree must carry a stamp that matches it, so deleting
  // the stamp line is an edit too. A guard outside it (the bundled one, which
  // has no stamp) is not part of the change.
  const { body, stamp } = readGuard(SELF);
  if (stamp ? sha256(body) !== stamp.hash : selfRel !== null) flagged.push({ rule: 'guard-edited', at: selfRel || slash(SELF) });

  const compile = (category) => [...new Set([...DEFAULT_PATTERNS[category], ...(was.patterns[category] || []), ...(now.patterns[category] || [])])].map((p) => new RegExp(p));
  const re = Object.fromEntries(Object.keys(DEFAULT_PATTERNS).map((c) => [c, compile(c)]));
  const isTest = (f) => f !== null && any(re['test-file'], f);
  // An exception counts only when the merge base already has it, unchanged.
  const exempt = was.exceptions.filter((x) => now.exceptions.some((y) => canonical(x) === canonical(y))).map((x) => ({ rule: x.rule, match: globRegex(x.path) }));
  const seen = new Set();
  const isExempt = (rule, file) => exempt.some((x) => x.rule === rule && x.match.test(file));
  const flag = (rule, file, at) => {
    if (seen.has(rule + ' ' + at)) return;
    seen.add(rule + ' ' + at);
    if (!isExempt(rule, file)) flagged.push({ rule, at });
  };

  const { diff, tree } = readDiff(root, mb);
  const files = parseDiff(diff).filter((f) => ![selfRel, dataRel].includes(f.new || f.old));
  const blobs = readBlobs(tree, files.filter((f) => f.new !== null && (f.added.length || f.gaps.length || isTest(f.new))).map((f) => f.new));
  const isEnd = (text) => any(re['suppression-end'], text);
  const isStart = (text) => !isEnd(text) && any(re.suppression, text);
  const hasEnd = (text) => typeof text === 'string' && text.split('\n').some(isEnd);
  const oldBlobs = readBlobs(mb, files.filter((f) => isTest(f.old) || (f.old !== null && f.new !== null && (f.removed.some((r) => isEnd(r.text)) || hasEnd(blobs.get(f.new))))).map((f) => f.old));
  // A text's closed block suppressions, and its code lines by trimmed text:
  // how many there are, the 1-based numbers of those inside a closed block,
  // and how many sit outside every block, counting a start no end closes as
  // covering the rest of the file. A block runs from the first start since
  // the end before it to the end; a one-line marker starts none. Blank and
  // marker lines are not code.
  const regions = (text) => {
    const src = text.split('\n');
    const closed = [];
    let from = null;
    src.forEach((l, i) => {
      if (isEnd(l)) { if (from !== null) closed.push({ start: from, to: i + 1 }); from = null; }
      else if (from === null && isStart(l) && !LINE_SCOPED.test(l)) from = i + 1;
    });
    const byText = new Map();
    src.forEach((l, i) => {
      if (BLANK.test(l) || isEnd(l) || isStart(l)) return;
      const n = i + 1;
      const key = l.trim();
      if (!byText.has(key)) byText.set(key, { inside: [], outside: 0, all: 0 });
      const entry = byText.get(key);
      entry.all++;
      if (closed.some((b) => n > b.start && n < b.to)) entry.inside.push(n);
      else if (from === null || n < from) entry.outside++;
    });
    return { closed, byText };
  };
  const deeper = (l, indent) => !BLANK.test(l) && l.match(/^\s*/)[0].length > indent;
  const removedFrom = (h, g) => g.after >= h.open && (g.after < h.close || (h.indent !== undefined && g.after === h.close && deeper(g.removed.find((l) => !BLANK.test(l)) || '', h.indent)));
  for (const f of files) {
    if (f.new === null) continue;
    f.added.forEach((a) => {
      const at = shown(f.new) + ':' + a.line;
      if (isStart(a.text)) flag('suppression-added', f.new, at);
      if (any(re.stub, a.text)) flag('unfinished-work', f.new, at);
      if (isTest(f.new)) {
        if (any(re.focus, a.text)) flag('test-focused', f.new, at);
        if (any(re.skip, without(re.focus, a.text))) flag('test-skipped', f.new, at);
      }
    });
    // An empty handler the change made: one of its lines is added, or lines
    // were removed from inside it (for an except, also from just after its
    // last pass, when the first removed line sat inside its block).
    const text = blobs.get(f.new);
    if (text) {
      for (const h of emptyHandlers(text)) {
        if (f.added.some((a) => a.line >= h.open && a.line <= h.close) || f.gaps.some((g) => removedFrom(h, g))) flag('unfinished-work', f.new, shown(f.new) + ':' + h.open);
      }
    }
    // A removed block-suppression end widens its block, unless the block's
    // starts went with it or the same end was added back no later. A block
    // is read from the old file: an end closes every suppression start since
    // the end before it, so a start removed from another block excuses
    // nothing.
    const ends = f.removed.filter((r) => isEnd(r.text));
    // The new lines of kept starts whose block already lost its end.
    const reported = [];
    if (ends.length) {
      const removedLines = new Set(f.removed.map((r) => r.line));
      const addedLines = new Set(f.added.map((a) => a.line));
      const startsOf = new Map();
      let open = [];
      (oldBlobs.get(f.old) || '').split('\n').forEach((l, i) => {
        if (isEnd(l)) { startsOf.set(i + 1, open); open = []; } else if (isStart(l)) open.push(i + 1);
      });
      const takeEnd = takeBack(f.added.filter((a) => isEnd(a.text)));
      for (const r of ends) {
        const starts = startsOf.get(r.line) || [];
        if (starts.length && starts.every((s) => removedLines.has(s))) continue;
        const kept = starts.filter((s) => !removedLines.has(s)).map((s) => newLineOf(f, s));
        // Back after every kept start, and with only added lines, if any,
        // between the old place and the new one.
        const fits = (a) => kept.every((s) => s < a.line) && (a.line <= r.at + 1 || Array.from({ length: a.line - r.at - 1 }, (_, k) => r.at + 1 + k).every((l) => addedLines.has(l)));
        if (takeEnd(r, fits)) continue;
        flag('suppression-added', f.new, shown(f.old || f.new) + ':' + r.line);
        reported.push(...kept);
      }
    }
    // However the diff shows it, a block that now covers code which sat
    // outside every block at the merge base widens: per text, as many lines
    // as both joined a closed block and left the unsuppressed rest of the
    // file. A line new to the file is not counted, nor one in a block whose
    // lost end was reported above.
    const oldText = oldBlobs.get(f.old);
    if (typeof oldText === 'string' && hasEnd(text)) {
      const was = regions(oldText).byText;
      const { closed, byText } = regions(text);
      const addedLines = new Set(f.added.map((a) => a.line));
      for (const [key, is] of byText) {
        const before = was.get(key) || { outside: 0, all: 0 };
        const moved = Math.min(is.inside.length - (before.all - before.outside), before.outside - is.outside);
        if (moved <= 0) continue;
        const order = [...is.inside.filter((n) => addedLines.has(n)), ...is.inside.filter((n) => !addedLines.has(n))];
        for (const n of order.slice(0, moved)) {
          const block = closed.find((b) => n > b.start && n < b.to);
          if (!reported.some((s) => s >= block.start && s < block.to)) flag('suppression-added', f.new, shown(f.new) + ':' + n);
        }
      }
    }
  }
  const changed = files.filter((f) => isTest(f.old) || isTest(f.new)).map((f) => ({
    f,
    old: isTest(f.old) ? testsIn(oldBlobs.get(f.old) || '', re) : null,
    now: isTest(f.new) ? testsIn(blobs.get(f.new) || '', re) : null,
  }));
  const { pairs, gone } = pairTests(changed);
  // Each test gone is named, by its file when the file went with it.
  for (const t of gone) flag('test-deleted', t.f.old, shown(t.f.old) + (isTest(t.f.new) ? ':' + t.line : ''));
  for (const { f, old, now: is } of changed) if (old && !is && !old.tests.length) flag('test-deleted', f.old, shown(f.old));
  for (const { was: o, is: n } of pairs) if (o.asserts && !n.asserts) flag('assertion-removed', n.f.new, shown(n.f.new) + ':' + n.line);
  // With no test start to go by, the file stands for its tests.
  for (const { f, old, now: is } of changed) if (old && is && !old.tests.length && old.asserts && !is.asserts) flag('assertion-removed', f.new, shown(f.new));

  const against = 'against ' + base + ' (merge base ' + mb.slice(0, 12) + ')';
  if (!flagged.length) {
    console.log('floor-guard: clean ' + against);
    return 0;
  }
  const findings = flagged.filter((f) => tierOf(f.rule) === 'finding');
  const violations = flagged.filter((f) => tierOf(f.rule) === 'violation');
  console.log('floor-guard: ' + violations.length + ' violation(s), ' + findings.length + ' finding(s) ' + against);
  for (const f of violations) console.log('VIOLATION: ' + f.rule + ' ' + f.at);
  for (const f of findings) console.log('FINDING: ' + f.rule + ' ' + f.at);
  if (violations.length) console.log('Each violation lowers the bar. Fix the change.');
  if (findings.length) console.log(ON_FINDING);
  if (violations.length) return 1;
  return args.ci ? 0 : 3;
}

// ---- install and compare -------------------------------------------------

// A copy's rules, the ones among them that are findings, and its default
// patterns, read from its text and never run: the copy is project code, and
// running it would run whatever it was edited to do. Read as this guard lays
// them out; any other layout gives null. A copy with no FINDING_RULES is from
// before findings, when every rule was a violation.
function rulesOf(file) {
  const text = fs.readFileSync(file, 'utf8');
  const unquote = (q) => q.slice(1, -1).replace(/\\(.)/g, '$1');
  const literals = (src) => src.match(/'(?:[^'\\\n]|\\.)*'/g) || [];
  const arrayOf = (name) => {
    const m = text.match(new RegExp('^const ' + name + ' = \\[(.*)\\];$', 'm'));
    return m ? m[1] : null;
  };
  const all = arrayOf('RULES');
  if (all === null) return null;
  const rules = [];
  for (const part of all.split(',').map((x) => x.trim()).filter(Boolean)) {
    const spread = part.match(/^\.\.\.(\w+)$/);
    const src = spread ? arrayOf(spread[1]) : part;
    if (src === null) return null;
    rules.push(...literals(src).map(unquote));
  }
  const tier = arrayOf('FINDING_RULES');
  if (tier === null && /^const FINDING_RULES\b/m.test(text)) return null;
  const start = text.search(/^const DEFAULT_PATTERNS = \{$/m);
  if (start < 0) return null;
  const end = text.indexOf('\n};', start);
  if (end < 0) return null;
  const patterns = [];
  let category = null;
  for (const line of text.slice(start, end).split('\n').slice(1)) {
    const key = line.match(/^\s*'?([\w-]+)'?:\s*\[\s*$/);
    const item = line.match(/^\s*('(?:[^'\\]|\\.)*'),?\s*$/);
    if (key) category = key[1];
    else if (item && category) patterns.push('PATTERN: ' + category + ' ' + unquote(item[1]));
    else if (/^\s*\],?\s*$/.test(line)) category = null;
    else if (!/^\s*(?:\/\/.*)?$/.test(line)) return null;
  }
  if (!rules.length || !patterns.length) return null;
  return { rules, findings: literals(tier || '').map(unquote), patterns };
}

const ownPatterns = () => Object.entries(DEFAULT_PATTERNS).flatMap(([c, list]) => list.map((p) => 'PATTERN: ' + c + ' ' + p));
const tierOf = (rule) => (FINDING_RULES.includes(rule) ? 'finding' : 'violation');

// What replacing the copy with this guard would drop, and each violation it
// would turn into a finding.
function loosenedBy(file) {
  const theirs = rulesOf(file);
  if (!theirs) return null;
  const mine = new Set(ownPatterns());
  return [
    ...theirs.rules.filter((r) => !RULES.includes(r)).map((r) => 'rule ' + r),
    ...theirs.rules.filter((r) => RULES.includes(r) && tierOf(r) === 'finding' && !theirs.findings.includes(r)).map((r) => 'rule ' + r + ' from violation to finding'),
    ...theirs.patterns.filter((l) => !mine.has(l)).map((l) => l.replace(/^PATTERN: /, 'pattern ')),
  ];
}

function copyState(file) {
  if (!fs.existsSync(file)) return { state: 'missing', version: 'none' };
  const copy = readGuard(file);
  const state = !copy.stamp || sha256(copy.body) !== copy.stamp.hash ? 'edited'
    : sha256(copy.body) === sha256(readGuard(SELF).body) ? 'current' : 'outdated';
  return { state, version: copy.stamp ? copy.stamp.version : 'none' };
}

function dataState(file) {
  if (!fs.existsSync(file)) return 'missing';
  try { parseData(fs.readFileSync(file, 'utf8'), file); return 'present'; } catch { return 'invalid'; }
}

// Whether release a is newer than release b, both MAJOR.MINOR.PATCH; any
// other form is never newer.
function newer(a, b) {
  const parse = (v) => (/^\d+\.\d+\.\d+$/.test(v) ? v.split('.').map(Number) : null);
  const x = parse(a);
  const y = parse(b);
  if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

// The lists show only what an update drops or moves to a finding, not a
// weaker check behind the same names. So "no" needs both: nothing lost, and an
// unedited copy of an older release. The same version with another body,
// a downgrade or an edited copy is "unknown".
function printLoosens(file, state, version, out) {
  if (state === 'current' || state === 'missing') { out.push('UPDATE_LOOSENS: no'); return; }
  const lost = loosenedBy(file);
  if (lost && lost.length) out.push('UPDATE_LOOSENS: yes', 'LOOSENED: ' + lost.join('; '));
  else if (lost && state === 'outdated' && newer(ownVersion(), version)) out.push('UPDATE_LOOSENS: no');
  else out.push('UPDATE_LOOSENS: unknown');
}

function guardTarget(given) {
  if (!given.endsWith('.mjs')) throw new CannotRun('the copy path must end in .mjs, so Node runs it as a module in any project');
  return path.resolve(given);
}

function compare(args) {
  const file = guardTarget(args.compare);
  const { state, version } = copyState(file);
  const data = dataPathOf(file);
  const out = ['GUARD: ' + slash(path.relative(process.cwd(), file)), 'GUARD_STATE: ' + state, 'COPY_VERSION: ' + version, 'BUNDLED_VERSION: ' + ownVersion()];
  printLoosens(file, state, version, out);
  out.push('DATA: ' + slash(path.relative(process.cwd(), data)), 'DATA_STATE: ' + dataState(data));
  console.log(out.join('\n'));
  return 0;
}

function install(args) {
  const file = guardTarget(args.install);
  const rel = slash(path.relative(process.cwd(), file));
  const data = dataPathOf(file);
  const { state, version: copyVersion } = copyState(file);
  const out = ['GUARD: ' + rel];
  let result = state === 'missing' ? 'created' : state === 'current' ? 'unchanged' : args.replace ? 'replaced' : state;
  out.push('GUARD_STATE: ' + result);
  if (state !== 'missing' && state !== 'current') printLoosens(file, state, copyVersion, out);
  if (result === 'outdated' || result === 'edited') {
    out.push('Not replaced: the copy differs from this guard. Run --compare, then --install with --replace to refresh it.');
    console.log(out.join('\n'));
    return 1;
  }
  if (result !== 'unchanged') {
    const version = ownVersion();
    const body = readGuard(SELF).body;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '// floor-guard stamp: version ' + version + ' sha256 ' + sha256(body) + '\n' + body);
  }
  const dataRel = slash(path.relative(process.cwd(), data));
  let dstate = dataState(data);
  if (dstate === 'missing') {
    fs.writeFileSync(data, JSON.stringify({ ratchets: {}, exceptions: [], patterns: {} }, null, 2) + '\n');
    dstate = 'created';
  } else if (dstate === 'present') dstate = 'kept';
  out.push('DATA: ' + dataRel, 'DATA_STATE: ' + dstate, 'VERSION: ' + ownVersion(), 'CHECK_COMMAND: node ' + (/\s/.test(rel) ? JSON.stringify(rel) : rel));
  console.log(out.join('\n'));
  return 0;
}

// ---- ratchet -------------------------------------------------------------

// A measured value against the value its ratchet records in the data file.
function ratchet(args) {
  const file = dataPathOf(SELF);
  const where = slash(path.relative(process.cwd(), file));
  if (!fs.existsSync(file)) throw new CannotRun('no data file at ' + where + '; install the guard with --install first');
  const data = parseData(fs.readFileSync(file, 'utf8'), where);
  if (!Object.hasOwn(data.ratchets, args.ratchet)) throw new CannotRun(where + ' records no ratchet ' + args.ratchet + '; record a measured value there first');
  const recorded = data.ratchets[args.ratchet];
  if (!/^\s*[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?\s*$/.test(args.measured)) throw new CannotRun('the measurement for ' + args.ratchet + ' is not a plain number');
  const measured = Number(args.measured);
  if (!Number.isFinite(measured)) throw new CannotRun('the measurement for ' + args.ratchet + ' is not a finite number');
  const worse = recorded.better === 'higher' ? measured < recorded.value : measured > recorded.value;
  const better = recorded.better === 'higher' ? measured > recorded.value : measured < recorded.value;
  const out = ['RATCHET: ' + args.ratchet, 'BETTER: ' + recorded.better, 'RECORDED: ' + recorded.value, 'MEASURED: ' + measured,
    'RATCHET_STATE: ' + (worse ? 'regressed' : better ? 'improved' : 'held')];
  if (worse) out.push('VIOLATION: ratchet-regressed ' + where + ' ratchets.' + args.ratchet);
  console.log(out.join('\n'));
  return worse ? 1 : 0;
}

// ---- entry ---------------------------------------------------------------

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new CannotRun(a + ' needs a value; see --help');
      return v;
    };
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--rules') args.rules = true;
    else if (a === '--replace') args.replace = true;
    else if (a === '--ci') args.ci = true;
    else if (a === '--base') args.base = value();
    else if (a === '--install') args.install = value();
    else if (a === '--compare') args.compare = value();
    else if (a === '--ratchet') { args.ratchet = value(); args.measured = value(); }
    else throw new CannotRun('unknown argument ' + a + '; see --help');
  }
  return args;
}

function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(HELP.replace('{VIOLATIONS}', RULES.filter((r) => tierOf(r) === 'violation').join(', ')).replace('{FINDINGS}', FINDING_RULES.join(', ')).replace('{CATEGORIES}', Object.keys(DEFAULT_PATTERNS).join(', ')));
    return 0;
  }
  if (args.rules) { console.log([...RULES.map((r) => 'RULE: ' + r + ' ' + tierOf(r)), ...ownPatterns()].join('\n')); return 0; }
  if (args.install) return install(args);
  if (args.compare) return compare(args);
  if (args.ratchet !== undefined) return ratchet(args);
  return check(args);
}

let code;
try {
  code = main(process.argv.slice(2));
} catch (e) {
  console.error('floor-guard: could not run: ' + (e instanceof CannotRun ? e.message : 'unexpected error: ' + (e && e.message)));
  code = 2;
}
process.exitCode = code;
