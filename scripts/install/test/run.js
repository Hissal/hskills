'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { tempDir, testRunDir } = require('../../test-util');
const { guardCheckout } = require('./doubles');
const cli = path.resolve(__dirname, '../install.js');
const cases = [
  ...(process.platform === 'win32' ? [false, true].map(deny => [
    `Windows installer ${deny ? 'junction fallback' : 'directory symlink'} loads reference`, f => {
      const target = path.join(f.repo, 'skills/core/alpha');
      fs.mkdirSync(path.join(target, 'references'));
      fs.writeFileSync(path.join(target, 'references/token.md'), 'WINDOWS-REFERENCE');
      if (deny) {
        const preload = path.join(f.repo, 'deny-directory-links.cjs');
        fs.writeFileSync(preload, `const fs = require('fs');
const original = fs.symlinkSync;
fs.symlinkSync = function(target, dest, type) {
  if (type === 'dir') throw Object.assign(new Error('permission denied'), { code: 'EPERM' });
  return original.apply(this, arguments);
};
`);
        f.nodeArgs = ['--require', preload];
      }
      f.run(0);
      const links = JSON.parse(fs.readFileSync(f.record)).links;
      assert.equal(links.length, 2);
      for (const entry of links) {
        assert.equal(entry.type, deny ? 'junction' : 'symlink');
        assert.ok(fs.lstatSync(entry.path).isSymbolicLink());
        const inspected = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
          '(Get-Item -LiteralPath $env:SCOPE_LINK).LinkType'], {
          encoding: 'utf8', env: { ...process.env, SCOPE_LINK: entry.path }
        });
        assert.equal(inspected.status, 0, inspected.stderr);
        assert.equal(inspected.stdout.trim(), deny ? 'Junction' : 'SymbolicLink');
        assert.equal(fs.realpathSync(entry.path), fs.realpathSync(target));
        assert.equal(fs.readFileSync(path.join(entry.path, 'references/token.md'), 'utf8'), 'WINDOWS-REFERENCE');
      }
      f.run(0, 'doctor');
    }
  ]) : []),
  ['preserves an unrecorded dangling guard symlink', f => {
    const dest = path.join(f.home, '.agents/command-guard/engine/index.js');
    const outside = path.join(f.repo, 'outside-missing');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.symlinkSync(outside, dest, 'file');
    f.run(1);
    assert.match(f.last.stderr, /CONFLICT/);
    assert.equal(fs.readlinkSync(dest), outside);
    assert.equal(fs.existsSync(outside), false);
  }],
  ['preserves a recorded guard file replaced by a matching symlink', f => {
    f.run(0);
    const record = path.join(f.home, '.hskills/guard.json');
    const dest = path.join(f.home, '.agents/command-guard/engine/index.js');
    const outside = path.join(f.repo, 'outside');
    const content = fs.readFileSync(dest);
    fs.writeFileSync(outside, content);
    fs.unlinkSync(dest);
    fs.symlinkSync(outside, dest, 'file');
    f.run(1);
    assert.match(f.last.stderr, /CONFLICT/);
    assert.deepEqual(fs.readFileSync(outside), content);
    assert.equal(fs.readlinkSync(dest), outside);
    f.run(1, 'uninstall');
    assert.match(f.last.stderr, /overridden installed file preserved/);
    assert.equal(fs.readlinkSync(dest), outside);
    assert.deepEqual(fs.readFileSync(outside), content);
    assert.ok(JSON.parse(fs.readFileSync(record)).files.some(e => e.path === dest));
  }],
  ['doctor reports broken skills and guard independently without writes', f => {
    f.run(0);
    fs.rmSync(path.join(f.repo, 'skills/core/alpha'), { recursive: true });
    const settings = path.join(f.home, '.claude/settings.json');
    fs.writeFileSync(settings, '{}');
    const record = fs.readFileSync(f.record, 'utf8');
    f.run(1, 'doctor');
    assert.match(f.last.stdout, /DOCTOR dangling/);
    assert.match(f.last.stdout, /FAIL missing registration/);
    assert.equal(fs.readFileSync(settings, 'utf8'), '{}');
    assert.equal(fs.readFileSync(f.record, 'utf8'), record);
  }],
  ['install conflicts still diagnose guard without installing it', f => {
    fs.mkdirSync(f.targets[0], { recursive: true });
    fs.writeFileSync(path.join(f.targets[0], 'alpha'), 'personal');
    f.run(1);
    assert.match(f.last.stdout, /CONFLICT unrecorded/);
    assert.match(f.last.stdout, /FAIL missing registration/);
    assert.equal(fs.existsSync(path.join(f.home, '.agents/command-guard')), false);
    assert.equal(fs.existsSync(path.join(f.home, '.claude/settings.json')), false);
  }],
  ['a failed guard registration preserves working registration', (f) => {
    f.run(0);
    const settings = path.join(f.home, '.claude/settings.json');
    const before = fs.readFileSync(settings, 'utf8');
    f.env = { ...process.env, COMMAND_GUARD_CLAUDE: '/does-not-exist' };
    guardCheckout(f.repo);
    for (let run = 0; run < 2; run++) {
      f.run(1, 'register-guard');
      assert.match(f.last.stderr, /FAIL register-guard/);
      assert.equal(fs.readFileSync(settings, 'utf8'), before);
      assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.home, '.hskills/plugins.json'))).hosts, []);
    }
  }],
  ['combined selections survive guard uninstall', f => {
    const project = path.join(f.home, 'project');
    fs.mkdirSync(project, { recursive: true });
    assert.equal(spawnSync('git', ['-C', project, 'init']).status, 0);
    fs.mkdirSync(path.join(f.repo, 'skills/packs/study/beta'), { recursive: true });
    f.manifest(['skills/core/alpha'], { study: ['skills/packs/study/beta'] });
    const settings = path.join(f.home, '.claude/settings.json');
    fs.mkdirSync(path.dirname(settings), { recursive: true });
    fs.writeFileSync(settings, '{}');
    f.run(0, 'install', ['--pack', 'study', '--skill', 'beta', '--project', project]);
    const before = fs.readFileSync(f.record, 'utf8');
    const guard = JSON.parse(fs.readFileSync(path.join(f.home, '.hskills/guard.json')));
    assert.ok(guard.settings.some(s => s.path === settings && s.backup === settings + '.before-command-guard'));
    f.run(0); f.run(0, 'doctor');
    assert.equal(fs.readFileSync(f.record, 'utf8'), before);
    f.run(0, 'uninstall');
    assert.equal(fs.readFileSync(f.record, 'utf8'), before);
    const record = JSON.parse(before);
    for (const entry of record.links)
      assert.equal(fs.realpathSync(entry.path), fs.realpathSync(entry.target));
    assert.equal(fs.readFileSync(settings + '.before-command-guard', 'utf8'), '{}');
    assert.equal(fs.existsSync(path.join(f.home, '.agents/command-guard/adapters/codex.js')), false);
  }],
  ...['.claude', '.agents'].map(folder => ['preserves unrecorded project entry and exclude rules in ' + folder, (f) => {
    const project = path.join(f.home, 'project');
    const dest = path.join(project, folder, 'skills/alpha');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, 'personal');
    spawnSync('git', ['-C', project, 'init']);
    const exclude = path.join(project, '.git/info/exclude');
    fs.writeFileSync(exclude, '# personal rules\nother-file\n');
    f.run(1, 'install', ['--skill', 'alpha', '--project', project]);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'personal');
    const text = fs.readFileSync(exclude, 'utf8');
    assert.ok(text.startsWith('# personal rules\nother-file\n'));
    assert.ok(!text.includes('/' + folder + '/skills/alpha'));
    f.run(1);
    assert.equal(fs.readFileSync(exclude, 'utf8'), text);
  }]),

  ['project alias installs nested extras and preserves tracked missing targets', f => {
    f.run(0);
    const root = path.join(f.home, 'worktree');
    const nested = path.join(root, 'nested project');
    const alias = path.join(f.home, 'project-alias');
    fs.mkdirSync(nested, { recursive: true });
    const git = (...args) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
    assert.equal(git('init').status, 0);
    fs.symlinkSync(nested, alias, process.platform === 'win32' ? 'junction' : 'dir');
    const tracked = path.join(nested, '.claude/skills/alpha');
    fs.mkdirSync(path.dirname(tracked), { recursive: true });
    fs.writeFileSync(tracked, 'tracked content');
    assert.equal(git('add', '.').status, 0);
    fs.unlinkSync(tracked);
    f.run(1, 'install', ['--skill', 'alpha', '--project', alias]);
    assert.match(f.last.stdout, /CONFLICT tracked project target/);
    assert.equal(fs.existsSync(tracked), false);
    assert.equal(git('show', ':nested project/.claude/skills/alpha').stdout, 'tracked content');
    assert.equal(git('check-ignore', '--no-index', 'nested project/.claude/skills/alpha').status, 1);
    const link = path.join(nested, '.agents/skills/alpha');
    assert.equal(fs.realpathSync(link), fs.realpathSync(path.join(f.repo, 'skills/core/alpha')));
    assert.equal(git('check-ignore', 'nested project/.agents/skills/alpha').status, 0);
    const record = fs.readFileSync(f.record, 'utf8');
    const exclude = fs.readFileSync(path.join(root, '.git/info/exclude'), 'utf8');
    f.run(1);
    assert.match(f.last.stdout, /CONFLICT tracked project target/);
    assert.equal(fs.readFileSync(f.record, 'utf8'), record);
    assert.equal(fs.readFileSync(path.join(root, '.git/info/exclude'), 'utf8'), exclude);
    f.run(0, 'doctor');
  }],

  ['project extras are recorded, ignored and preserved on rerun', (f) => {
    const project = path.join(f.home, 'project');
    fs.mkdirSync(project, { recursive: true });
    const git = (...args) => spawnSync('git', ['-C', project, ...args], { encoding: 'utf8' });
    assert.equal(git('init').status, 0);
    fs.writeFileSync(path.join(project, 'skills-lock.json'), 'personal lock');
    f.run(0, 'install', ['--skill', 'alpha', '--project', project]);
    for (const folder of ['.claude', '.agents']) {
      const link = path.join(project, folder, 'skills/alpha');
      assert.equal(fs.realpathSync(link), path.join(f.repo, 'skills/core/alpha'));
      assert.equal(git('check-ignore', link).status, 0);
      assert.ok(JSON.parse(fs.readFileSync(f.record)).links.some(l => l.path === link));
    }
    const record = fs.readFileSync(f.record, 'utf8');
    f.run(0);
    assert.equal(fs.readFileSync(f.record, 'utf8'), record);
    assert.equal(fs.readFileSync(path.join(project, 'skills-lock.json'), 'utf8'), 'personal lock');
    assert.equal(git('ls-files').stdout, '');
  }],
  ...['.claude', '.agents'].map(folder => ['preserves tracked project entries in ' + folder, (f) => {
    const project = path.join(f.home, 'project');
    const dest = path.join(project, folder, 'skills/alpha');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, 'tracked');
    const git = (...args) => spawnSync('git', ['-C', project, ...args], { encoding: 'utf8' });
    git('init'); git('add', '.');
    f.run(1, 'install', ['--skill', 'alpha', '--project', project]);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'tracked');
    assert.equal(git('check-ignore', '--no-index', dest).status, 1);
  }]),

  ['remembers packs and reconciles membership without losing core', (f) => {
    fs.mkdirSync(path.join(f.repo, 'skills/packs/study/beta'), { recursive: true });
    f.manifest(['skills/core/alpha'], { study: ['skills/packs/study/beta'] });
    f.run(0, 'install', ['--pack', 'study']);
    for (const root of f.targets) assert.deepEqual(fs.readdirSync(root).sort(), ['alpha', 'beta']);
    fs.mkdirSync(path.join(f.repo, 'skills/packs/study/gamma'));
    f.manifest(['skills/core/alpha'], { study: ['skills/packs/study/gamma'] });
    f.run(0);
    for (const root of f.targets) assert.deepEqual(fs.readdirSync(root).sort(), ['alpha', 'gamma']);
  }],

  ['installs guard and detects missing registration', (f) => {
    f.run(0);
    const settings = path.join(f.home, '.claude/settings.json');
    assert.ok(JSON.parse(fs.readFileSync(settings)).hooks.PreToolUse.length);
    fs.writeFileSync(settings, '{}');
    f.run(1, 'doctor');
    assert.match(f.last.stdout, /missing registration/);
  }],
  ['uninstall preserves unrelated hooks and first-write backups', (f) => {
    for (const dir of ['.claude', '.codex', '.config/opencode']) fs.mkdirSync(path.join(f.home, dir), { recursive: true });
    const settings = path.join(f.home, '.claude/settings.json');
    const other = { type: 'command', command: 'echo personal' };
    const original = JSON.stringify({ hooks: { PreToolUse: [{ hooks: [other] }] } });
    fs.writeFileSync(settings, original);
    f.run(1); assert.match(f.last.stdout, /PENDING Codex human trust/); f.run(1, 'doctor'); f.run(1);
    assert.equal(fs.readFileSync(settings + '.before-command-guard', 'utf8'), original);
    const config = JSON.parse(fs.readFileSync(settings));
    config.hooks.PreToolUse.at(-1).hooks.push(other);
    fs.writeFileSync(settings, JSON.stringify(config));
    f.run(0, 'uninstall');
    assert.ok(JSON.parse(fs.readFileSync(settings)).hooks.PreToolUse.every(g => g.hooks.every(h => h.command === 'echo personal')));
    assert.equal(fs.existsSync(path.join(f.home, '.config/opencode/plugins/command-guard.js')), false);
  }],
  ['doctor rejects a silent block probe and disabled registration', (f) => {
    f.run(0);
    const settings = path.join(f.home, '.claude/settings.json');
    const config = JSON.parse(fs.readFileSync(settings));
    config.disableAllHooks = true; fs.writeFileSync(settings, JSON.stringify(config));
    f.run(1, 'doctor'); assert.match(f.last.stdout, /disabled/);
    delete config.disableAllHooks; fs.writeFileSync(settings, JSON.stringify(config));
    fs.writeFileSync(path.join(f.home, '.agents/command-guard/adapters/claude-code.js'), '');
    f.run(1, 'doctor'); assert.match(f.last.stdout, /FAIL.*denies/);
  }],
  ['personal steering files are never created or changed', f => {
    const names = ['.claude/CLAUDE.md', '.codex/AGENTS.md', '.config/opencode/AGENTS.md'];
    f.run(0);
    for (const name of names) {
      const dest = path.join(f.home, name);
      assert.equal(fs.existsSync(dest), false);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, 'mine');
    }
    f.run(1);
    for (const name of names) assert.equal(fs.readFileSync(path.join(f.home, name), 'utf8'), 'mine');
  }],
  ...['link', 'dangling link', 'copy', 'own file', 'missing'].map(kind => ['an old record of a steering ' + kind + ' leaves the file alone and installs', f => {
    const dest = path.join(f.home, '.claude/CLAUDE.md');
    const target = path.join(f.repo, 'old-steering.md');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (kind === 'link') fs.writeFileSync(target, 'old text');
    if (kind.includes('link')) fs.symlinkSync(target, dest, 'file');
    else if (kind !== 'missing') fs.writeFileSync(dest, kind === 'copy' ? 'old text' : 'mine');
    const look = () => {
      const info = fs.lstatSync(dest, { throwIfNoEntry: false });
      if (!info) return null;
      return [info.ino, info.mtimeMs, info.isSymbolicLink() ? fs.readlinkSync(dest) : fs.readFileSync(dest, 'utf8')];
    };
    const before = look();
    const digest = crypto.createHash('sha256').update('old text').digest('hex');
    const entry = { path: dest, target, ...(kind === 'copy' || kind === 'own file' ? { type: 'copy', digest } : { type: 'symlink' }) };
    const old = JSON.stringify({ version: 1, links: [], ownerSteering: true, steering: [entry] });
    fs.mkdirSync(path.dirname(f.record), { recursive: true });
    fs.writeFileSync(f.record, old);
    const named = () => f.last.stdout.split('\n').filter(l => l.startsWith('STEERING') && l.endsWith(dest)).length;
    const notes = { missing: 0, 'dangling link': 2 }[kind] ?? 1;

    f.run(0);
    assert.equal(named(), notes);
    assert.deepEqual(look(), before);
    const record = JSON.parse(fs.readFileSync(f.record));
    assert.deepEqual(Object.keys(record).sort(), ['links', 'version']);
    assert.equal(record.links.length, 2);

    fs.writeFileSync(f.record, JSON.stringify({ ...record, ownerSteering: true, steering: [entry] }));
    const unread = fs.readFileSync(f.record, 'utf8');
    for (const command of ['doctor', 'uninstall']) {
      f.run(0, command);
      assert.equal(named(), notes);
      assert.deepEqual(look(), before);
      assert.equal(fs.readFileSync(f.record, 'utf8'), unread);
    }
    f.run(0);
    f.run(0);
    assert.equal(named(), 0);
    assert.deepEqual(look(), before);
  }]),
  ['an old record naming all three steering files, or a broken list of them, leaves them alone', f => {
    const files = ['.claude/CLAUDE.md', '.codex/AGENTS.md', '.config/opencode/AGENTS.md'].map(name => path.join(f.home, name));
    for (const file of files) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, 'mine');
    }
    fs.mkdirSync(path.dirname(f.record), { recursive: true });
    const entries = files.map(file => ({ path: file, target: path.join(f.repo, 'old-steering.md'), type: 'symlink' }));
    for (const steering of [entries, [null, { path: 7 }, entries[0], entries[0]], 'broken']) {
      fs.writeFileSync(f.record, JSON.stringify({ version: 1, links: [], ownerSteering: 'yes', steering }));
      for (const root of f.targets) fs.rmSync(root, { recursive: true, force: true });
      f.run(1);
      assert.doesNotMatch(f.last.stdout + f.last.stderr, /CONFLICT|FAIL install/);
      for (const root of f.targets) assert.ok(fs.existsSync(path.join(root, 'alpha')));
      for (const file of files) assert.equal(fs.readFileSync(file, 'utf8'), 'mine');
      assert.equal('steering' in JSON.parse(fs.readFileSync(f.record)), false);
    }
  }],

  ...['each personal file', 'a respelled path', 'the folder above'].map(kind => ['refuses a record that lists ' + kind + ' as a skill link', f => {
    const files = ['.claude/CLAUDE.md', '.codex/AGENTS.md', '.config/opencode/AGENTS.md'].map(name => path.join(f.home, name));
    const target = path.join(f.repo, 'old-steering.md');
    for (const file of files) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.symlinkSync(target, file, 'file');
    }
    const alias = path.join(f.repo, 'home-alias');
    fs.symlinkSync(f.home, alias, process.platform === 'win32' ? 'junction' : 'dir');
    const claims = kind === 'each personal file' ? files
      : kind === 'a respelled path' ? [path.join(alias, '.codex/AGENTS.md'), f.home + '/.claude/../.claude/CLAUDE.md']
        : [path.join(f.home, '.claude'), path.join(f.home, '.config')];
    fs.mkdirSync(path.dirname(f.record), { recursive: true });
    for (const claim of claims) {
      const text = JSON.stringify({ version: 1, links: [{ path: claim, target, type: 'symlink' }], ownerSteering: true, steering: [null] });
      fs.writeFileSync(f.record, text);
      for (const command of ['install', 'doctor', 'uninstall']) {
        f.run(1, command);
        assert.match(f.last.stderr, /personal CLAUDE\.md or AGENTS\.md; nothing was changed/);
        assert.equal(f.last.stdout, '');
      }
      for (const file of files) assert.equal(fs.readlinkSync(file), target);
      assert.equal(fs.readFileSync(f.record, 'utf8'), text);
      assert.equal(fs.existsSync(f.targets[0]), false);
    }
  }]),
  ...['write', 'rename'].map(step => ['a record ' + step + ' that fails leaves the old record readable', f => {
    f.run(0);
    const old = JSON.stringify({ ...JSON.parse(fs.readFileSync(f.record)), ownerSteering: true, steering: [] });
    fs.writeFileSync(f.record, old);
    const preload = path.join(f.repo, 'fail-record.cjs');
    fs.writeFileSync(preload, `const fs = require('fs');
const { writeFileSync, renameSync } = fs;
const stop = () => { throw Object.assign(new Error('disk full'), { code: 'ENOSPC' }); };
const isRecord = file => String(file).includes('install.json');
fs.writeFileSync = function(file, text, ...rest) {
  if (${step === 'write'} && isRecord(file)) { writeFileSync(file, text.slice(0, 20)); stop(); }
  return writeFileSync.call(this, file, text, ...rest);
};
fs.renameSync = function(from, to) {
  if (${step === 'rename'} && isRecord(to)) stop();
  return renameSync.call(this, from, to);
};
`);
    f.nodeArgs = ['--require', preload];
    f.run(1);
    assert.match(f.last.stderr, /FAIL install: disk full/);
    assert.equal(fs.readFileSync(f.record, 'utf8'), old);
    assert.deepEqual(fs.readdirSync(path.dirname(f.record)).filter(name => name.startsWith('install.json')), ['install.json']);
    f.nodeArgs = [];
    f.run(0, 'doctor');
    f.run(0);
    assert.equal('steering' in JSON.parse(fs.readFileSync(f.record)), false);
  }]),
  ['an old steering path that cannot exist stops no command', f => {
    const text = JSON.stringify({ version: 1, links: [], steering: [{ path: path.join(f.home, 'x'.repeat(5000)) }, { path: path.join(f.home, 'a\0b') }] });
    fs.mkdirSync(path.dirname(f.record), { recursive: true });
    for (const command of ['doctor', 'uninstall', 'install']) {
      fs.writeFileSync(f.record, text);
      if (command === 'doctor') { f.run(1, command); assert.doesNotMatch(f.last.stderr, /ENAMETOOLONG|null bytes/); }
      else f.run(0, command);
    }
    assert.equal(JSON.parse(fs.readFileSync(f.record)).links.length, 2);
  }],

  ['refuses an empty ownership record without installing', (f) => {
    fs.mkdirSync(path.dirname(f.record), { recursive: true });
    fs.writeFileSync(f.record, '');
    f.run(1);
    assert.equal(fs.readFileSync(f.record, 'utf8'), '');
    assert.equal(fs.existsSync(f.targets[0]), false);
  }],
  ['prints absolute Read rules for links and targets without settings writes', (f) => {
    f.run(0);
    const rule = file => 'Read(/' + file.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, drive) => '/' + drive.toLowerCase()) + '/**)';
    for (const file of [path.join(f.targets[0], 'alpha'), path.join(f.targets[1], 'alpha'), path.join(f.repo, 'skills/core/alpha')]) assert.ok(f.last.stdout.includes(JSON.stringify(rule(file))));
    assert.deepEqual(fs.readdirSync(f.home), ['.agents', '.claude', '.hskills']);
  }],
  ...['file', 'directory', 'link', 'dangling link'].map(kind => ['preserves unrecorded ' + kind, (f) => {
    fs.mkdirSync(f.targets[0], { recursive: true });
    const dest = path.join(f.targets[0], 'alpha');
    if (kind === 'file') fs.writeFileSync(dest, 'personal');
    else if (kind === 'directory') fs.mkdirSync(dest);
    else fs.symlinkSync(path.join(f.repo, kind === 'link' ? 'skills/core/alpha' : 'missing'), dest, process.platform === 'win32' ? 'junction' : 'dir');
    const before = fs.lstatSync(dest);
    f.run(1);
    assert.match(f.last.stdout, /CONFLICT unrecorded/);
    assert.equal(fs.lstatSync(dest).ino, before.ino);
    if (kind === 'file') assert.equal(fs.readFileSync(dest, 'utf8'), 'personal');
    assert.equal(JSON.parse(fs.readFileSync(f.record)).links.length, 1);
  }]),
  ['reconciles additions, renames and moves to packs', (f) => {
    f.run(0);
    fs.renameSync(path.join(f.repo, 'skills/core/alpha'), path.join(f.repo, 'skills/core/renamed'));
    fs.mkdirSync(path.join(f.repo, 'skills/core/beta'));
    f.manifest(['skills/core/renamed', 'skills/core/beta']);
    f.run(0);
    for (const root of f.targets) {
      assert.equal(fs.existsSync(path.join(root, 'alpha')), false);
      assert.deepEqual(fs.readdirSync(root).sort(), ['beta', 'renamed']);
    }
    fs.mkdirSync(path.join(f.repo, 'skills/packs/example'), { recursive: true });
    fs.renameSync(path.join(f.repo, 'skills/core/renamed'), path.join(f.repo, 'skills/packs/example/renamed'));
    f.manifest(['skills/core/beta'], { example: ['skills/packs/example/renamed'] });
    f.run(0);
    for (const root of f.targets) assert.deepEqual(fs.readdirSync(root), ['beta']);
  }],
  ['unchanged rerun leaves record and links unchanged', (f) => {
    f.run(0);
    const files = [f.record, ...f.targets.map(root => path.join(root, 'alpha'))];
    const before = files.map(file => fs.lstatSync(file));
    const content = fs.readFileSync(f.record, 'utf8');
    f.run(0);
    assert.equal(fs.readFileSync(f.record, 'utf8'), content);
    files.forEach((file, i) => {
      assert.equal(fs.lstatSync(file).mtimeMs, before[i].mtimeMs);
      assert.equal(fs.lstatSync(file).ino, before[i].ino);
    });
    assert.doesNotMatch(f.last.stdout, /LINK |REMOVE:/);
  }],
  ['doctor reports dangling links without writes', (f) => {
    f.run(0);
    const record = fs.readFileSync(f.record, 'utf8');
    fs.rmSync(path.join(f.repo, 'skills/core/alpha'), { recursive: true });
    f.run(1, 'doctor');
    assert.match(f.last.stdout, /DOCTOR dangling/);
    assert.equal(fs.readFileSync(f.record, 'utf8'), record);
  }],
  ...['file', 'link'].map(kind => ['doctor and reconcile preserve replaced ' + kind, (f) => {
    f.run(0);
    const dest = path.join(f.targets[0], 'alpha');
    fs.unlinkSync(dest);
    if (kind === 'file') fs.writeFileSync(dest, 'replacement');
    else fs.symlinkSync(f.repo, dest, process.platform === 'win32' ? 'junction' : 'dir');
    f.run(1, 'doctor');
    assert.match(f.last.stdout, /DOCTOR replaced/);
    f.manifest([]);
    f.run(1);
    assert.match(f.last.stdout, /CONFLICT recorded entry replaced/);
    assert.equal(kind === 'file' ? fs.readFileSync(dest, 'utf8') : fs.realpathSync(dest), kind === 'file' ? 'replacement' : f.repo);
  }]),
  ['restores a missing recorded link', (f) => {
    f.run(0);
    fs.unlinkSync(path.join(f.targets[0], 'alpha'));
    f.run(0);
    assert.equal(fs.realpathSync(path.join(f.targets[0], 'alpha')), path.join(f.repo, 'skills/core/alpha'));
  }],
  ['installs core in both roots and records links', (f) => {
    f.run(0);
    for (const root of f.targets) assert.equal(fs.realpathSync(path.join(root, 'alpha')), path.join(f.repo, 'skills/core/alpha'));
    assert.equal(JSON.parse(fs.readFileSync(f.record)).links.length, 2);
    assert.match(f.last.stdout, /Read\(/);
  }],
];
assert.equal(new Set(cases.map(([n]) => n)).size, cases.length, 'case names must be unique');
function runCase(name) {
  const [, test] = cases.find(([n]) => n === name);
  const temp = tempDir('hskills-install-');
  try {
    const repo = path.join(temp, 'repo');
    const home = path.join(temp, 'home');
    const targets = [path.join(temp, 'claude'), path.join(temp, 'agents')];
    fs.mkdirSync(path.join(repo, 'skills/core/alpha'), { recursive: true });
    const f = { repo, home, targets, record: path.join(home, '.hskills/install.json'),
      manifest(core, packs = {}) { fs.writeFileSync(path.join(repo, 'collection.json'), JSON.stringify({ core, packs, expensive: [] })); },
      run(status, command = 'install', extra = []) {
        this.last = spawnSync(process.execPath, [...(this.nodeArgs || []), cli, command, '--home', home, '--source', repo, '--claude-root', targets[0], '--agents-root', targets[1], ...extra], { encoding: 'utf8', env: this.env || process.env });
        assert.equal(this.last.status, status, this.last.stdout + this.last.stderr);
      },
    };
    f.manifest(['skills/core/alpha']);
    test(f);
    return 0;
  } catch (e) { console.log('FAIL ' + name + ': ' + e.message); return 1; }
  finally { fs.rmSync(temp, { recursive: true, force: true }); }
}

const at = process.argv.indexOf('--case');
if (at !== -1) process.exitCode = runCase(process.argv[at + 1]);
else {
  testRunDir();
  const { runAll, report, jobCount, STAGE_LIMIT } = require('./pool');
  const lifecycle = require('./lifecycle');
  const plugin = { name: 'plugin registration lifecycle (plugin.js)', timeout: STAGE_LIMIT, args: [path.join(__dirname, 'plugin.js')] };
  const trust = { name: 'trust delta regression (trust.js)', timeout: 60000, args: [path.join(__dirname, 'trust.js')] };
  const lifecycleUnits = lifecycle.units(STAGE_LIMIT);
  const caseUnits = cases.map(([name]) => ({ name, args: [__filename, '--case', name] }));
  const units = [plugin, ...lifecycleUnits, trust, ...caseUnits];
  let jobs;
  try { jobs = jobCount(); } catch (e) { console.log('FAIL ' + e.message); process.exit(1); }
  runAll(units, jobs).then(results => {
    const result = unit => results[units.indexOf(unit)];
    const print = (unit, line = '') => { const r = result(unit); process.stdout.write(r.stdout + line); process.stderr.write(r.stderr); };
    const failed = unit => result(unit).status !== 0 || result(unit).timedOut;
    let failures = 0;
    for (const unit of [plugin, trust]) {
      print(unit, report(unit, result(unit)));
      if (failed(unit)) failures++;
    }
    for (const unit of lifecycleUnits) print(unit, report(unit, result(unit), 'guard lifecycle regressions (lifecycle.js): ' + unit.name));
    const lifecycleFailures = lifecycleUnits.filter(failed).length;
    console.log(lifecycle.summary(lifecycleFailures));
    if (lifecycleFailures) { console.log('FAIL guard lifecycle regressions (lifecycle.js)'); failures++; }
    for (const unit of caseUnits) {
      print(unit, report(unit, result(unit)));
      if (failed(unit)) failures++;
    }
    console.log(`${cases.length} install cases, ${failures} failures`);
    process.exitCode = failures ? 1 : 0;
  });
}
