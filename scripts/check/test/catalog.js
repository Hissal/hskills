'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { tempDir } = require('../../test-util');
const root = tempDir('catalog-test-');
const writer = path.resolve(__dirname, '../../catalog/generate.js');
const check = path.resolve(__dirname, '../check.js');
const SHA = '0123456789abcdef0123456789abcdef01234567';
function run(script) { return spawnSync(process.execPath, [script, root], { encoding: 'utf8' }); }
function read(file) { return fs.readFileSync(path.join(root, file), 'utf8'); }
function write(file, text) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
}
function skill(name, id, requires, { description = 'Test fixture.', user = false } = {}) {
  return '---\nname: ' + name + '\ndescription: ' + description + '\n' + (user ? 'disable-model-invocation: true\n' : '') + 'metadata:\n  opencode/autoinvoke: "' + !user + '"\n  agent-skills-sync.schema: "1"\n  agent-skills-sync.id: "hissal.hskills/' + id + '"\n  agent-skills-sync.requires: \'' + JSON.stringify(requires) + '\'\n---\n# Work\n' + requires.map((id) => 'Load ' + id + '.\n').join('');
}
function findings() {
  const res = run(check);
  const lines = res.stdout.split('\n').filter((l) => l.includes('[skill-catalog]'));
  for (const l of lines) assert.match(l, /node scripts\/catalog\/generate\.js/);
  return { status: res.status, files: lines.map((l) => l.split(' ')[1]) };
}
const fresh = () => assert.deepStrictEqual(findings(), { status: 0, files: [] });
const stale = (...files) => assert.deepStrictEqual(findings(), { status: 1, files });
function regenerate() { assert.strictEqual(run(writer).status, 0); }
function row(name) { return read('docs/skills.md').split('\n').find((l) => l.startsWith('| [`' + name + '`]')); }
try {
  assert.strictEqual(spawnSync('git', ['init', '-q', root]).status, 0);
  write('catalog.json', '{}\n');
  const alpha = { description: '"Say a|b and <tag>, not &lt;tag>."', user: true };
  write('skills/core/z-renamed/SKILL.md', skill('z-renamed', 'alpha', ['hissal.hskills/zeta'], alpha));
  write('skills/packs/web/a-renamed/SKILL.md', skill('a-renamed', 'zeta', []));
  write('skills/core/z-renamed/agents/openai.yaml', 'policy:\n  allow_implicit_invocation: false\n');
  write('skills/packs/web/a-renamed/agents/openai.yaml', 'policy:\n  allow_implicit_invocation: true\n');
  stale('catalog.json', 'docs/skills.md');

  regenerate();
  fresh();
  const json = read('catalog.json');
  assert.strictEqual(json, `{
  "hissal.hskills/alpha": {
    "path": "skills/core/z-renamed",
    "requires": [
      "hissal.hskills/zeta"
    ]
  },
  "hissal.hskills/zeta": {
    "path": "skills/packs/web/a-renamed",
    "requires": []
  }
}
`);
  const list = read('docs/skills.md');
  assert.strictEqual(list.slice(list.indexOf('## Core')), `## Core

| Skill | What it does | Started by | Requires | Copied from |
|---|---|---|---|---|
| [\`z-renamed\`](../skills/core/z-renamed/SKILL.md) | Say a\\|b and &lt;tag>, not &amp;lt;tag>. | You | [\`a-renamed\`](../skills/packs/web/a-renamed/SKILL.md) |  |

## Pack: web

| Skill | What it does | Started by | Requires | Copied from |
|---|---|---|---|---|
| [\`a-renamed\`](../skills/packs/web/a-renamed/SKILL.md) | Test fixture. | Agent |  |  |
`);
  regenerate();
  assert.strictEqual(read('catalog.json'), json);
  assert.strictEqual(read('docs/skills.md'), list);

  write('skills/core/z-renamed/SKILL.md', skill('z-renamed', 'alpha', ['hissal.hskills/zeta'], { description: 'Reworded.', user: true }));
  stale('docs/skills.md');
  regenerate();
  assert.match(row('z-renamed'), /\| Reworded\. \|/);
  fresh();

  fs.mkdirSync(path.join(root, 'skills/packs/study'), { recursive: true });
  fs.renameSync(path.join(root, 'skills/packs/web/a-renamed'), path.join(root, 'skills/packs/study/a-renamed'));
  stale('catalog.json', 'docs/skills.md');
  regenerate();
  assert.strictEqual(read('catalog.json'), json.replace('skills/packs/web/a-renamed', 'skills/packs/study/a-renamed'));
  assert.match(read('docs/skills.md'), /## Pack: study/);
  fresh();

  for (const file of ['catalog.json', 'docs/skills.md']) {
    fs.unlinkSync(path.join(root, file));
    stale(file);
    regenerate();
    write(file, '{}\n');
    stale(file);
    assert.strictEqual(read(file), '{}\n');
    regenerate();
  }

  write('vendor.lock.json', JSON.stringify({ skills: [{ skill: 'skills/core/z-renamed', source: 'owner/repo', path: 'skills/z', sha: SHA, license: 'MIT', changes: 'renamed' }] }));
  assert.ok(findings().files.includes('docs/skills.md'));
  regenerate();
  assert.ok(row('z-renamed').endsWith('| [owner/repo](https://github.com/owner/repo/tree/' + SHA + '/skills/z) |'));
  assert.ok(row('a-renamed').endsWith('|  |'));

  const before = [read('catalog.json'), read('docs/skills.md')];
  for (const broken of [skill('a-renamed', 'alpha', []), skill('a-renamed', 'zeta', ['hissal.hskills/absent'])]) {
    write('skills/packs/study/a-renamed/SKILL.md', broken);
    assert.strictEqual(run(writer).status, 1);
    assert.deepStrictEqual([read('catalog.json'), read('docs/skills.md')], before);
  }
  console.log('ok: catalog writer/check fixture');
} finally { fs.rmSync(root, { recursive: true, force: true }); }
