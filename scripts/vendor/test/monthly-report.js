'use strict';
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { publishReport, githubClient } = require('../monthly-report');

function client(issues = []) {
  return {
    issues, writes: [],
    listIssues() { return this.issues; },
    createIssue(fields) { this.writes.push({ action: 'create', ...fields }); return { number: 41 }; },
    updateIssue(number, fields) { this.writes.push({ action: 'update', number, ...fields }); }
  };
}
const github = client();
publishReport({ github, report: 'skills/core/example: local-drift\n', status: 0 });
assert.equal(github.writes.length, 1);
assert.equal(github.writes[0].action, 'create');
assert.match(github.writes[0].body, /skills\/core\/example: local-drift/);
console.log('ok: monthly report creates the first drift issue');
const existing = client([
  { number: 3, title: 'unrelated', body: 'ordinary issue' },
  { number: 9, body: github.writes[0].body, state: 'closed' }
]);
publishReport({ github: existing, report: 'skills/core/example: current\nskills/pack/other: current\n', status: 0 });
assert.equal(existing.writes[0].action, 'update');
assert.equal(existing.writes[0].number, 9);
assert.equal(existing.writes[0].state, 'open');
assert.match(existing.writes[0].body, /All vendored entries are current/);
assert.match(existing.writes[0].body, /skills\/pack\/other: current/);
const empty = client();
publishReport({ github: empty, report: '', status: 0 });
assert.match(empty.writes[0].body, /No vendored entries/);
const failed = client(existing.issues);
publishReport({ github: failed, report: 'skills/core/example: error\n', status: 2, errors: 'ERROR: source unavailable' });
assert.match(failed.writes[0].body, /incomplete/);
assert.match(failed.writes[0].body, /source unavailable/);
assert.throws(() => publishReport({ github: client(), report: '', status: null }), /did not complete/);
const denied = client();
denied.createIssue = () => { throw new Error('permission denied'); };
assert.throws(() => publishReport({ github: denied, report: '', status: 0 }), /permission denied/);
console.log('ok: monthly report reuses closed issues, lists all entries, and surfaces failures');
const classes = client();
publishReport({ github: classes, status: 0, report: [
  'skills/a: current', 'skills/b: local-drift', 'skills/c: update-available',
  'skills/d: both', 'skills/e: baseline-corrupt'
].join('\n') });
for (const line of ['skills/a: current', 'skills/b: local-drift', 'skills/c: update-available', 'skills/d: both', 'skills/e: baseline-corrupt']) {
  assert.ok(classes.writes[0].body.includes(line));
}
assert.doesNotMatch(classes.writes[0].body, /All vendored entries are current/);
const matchingPullRequest = client([{ number: 2, body: github.writes[0].body, pull_request: {} }]);
publishReport({ github: matchingPullRequest, report: '', status: 0 });
assert.equal(matchingPullRequest.writes[0].action, 'create');
console.log('ok: monthly report preserves every drift class and ignores pull requests');

// The real client against a stand-in gh on PATH: node itself under gh's name,
// because Windows cannot spawn a script without a shell. The preload answers
// and exits before node reads gh's arguments.
function withGh(preload, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-gh-'));
  const saved = { PATH: process.env.PATH, NODE_OPTIONS: process.env.NODE_OPTIONS };
  try {
    if (preload) {
      if (process.platform === 'win32') fs.copyFileSync(process.execPath, path.join(dir, 'gh.exe'));
      else fs.symlinkSync(process.execPath, path.join(dir, 'gh'));
      fs.writeFileSync(path.join(dir, 'preload.js'), preload);
      process.env.NODE_OPTIONS = '--require ' + JSON.stringify(path.join(dir, 'preload.js'));
    }
    process.env.PATH = dir;
    return fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}
const listIssues = () => githubClient('owner/repo').listIssues();
const large = withGh(`
  const page = (number) => [{ number, body: 'x'.repeat(2 * 1024 * 1024) }];
  require('fs').writeFileSync(1, JSON.stringify([page(1), page(2)]));
  process.exit(0);
`, listIssues);
assert.deepEqual(large.map((i) => [i.number, i.body.length]), [[1, 2097152], [2, 2097152]]);
console.log('ok: monthly report reads an issue list of several megabytes');
assert.throws(() => withGh(null, listIssues), /ENOENT/);
assert.throws(() => withGh("require('fs').writeFileSync(2, 'HTTP 403: denied'); process.exit(1);", listIssues), /HTTP 403: denied/);
console.log('ok: monthly report names why a GitHub request failed');
