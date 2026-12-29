'use strict';
// Tests for setup-project's updates.sh, on a small collection of its own whose
// clone URL git redirects to a local folder, so nothing here uses the network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {spawnSync} = require('node:child_process');

const slashes = file => file.replace(/\\/g, '/');
const SCRIPT = slashes(path.resolve(__dirname, '../../../skills/core/setup-project/scripts/updates.sh'));
// Windows has a `bash` of its own that starts WSL, so name Git's there.
const BASH = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';
const dir = slashes(fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'setup-updates-'))));
const write = (file, text) => { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, text); return file; };
const environment = url => ({...process.env, TMPDIR: `${dir}/tmp`, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.${url}.insteadOf`, GIT_CONFIG_VALUE_0: 'https://github.com/Hissal/hskills.git'});

const lines = (...text) => text.join('\n') + '\n';
const V1 = lines('# Guide', '', 'Read the notes first.', '', '- one', '- two', '- three', '', 'Say nothing about conflicts.', '', '## Layout', '', 'A long part that went.', '', '## End', '', 'Done.');
const V2 = V1.replace('## Layout\n\nA long part that went.\n\n', '');
const V3 = V2.replace('# Guide', '# The guide').replace('Read the notes first.', 'Read the notes and the map first.').replace('Say nothing about conflicts.', 'Tell the owner about conflicts.');
const V4 = V3.replace('Done.', 'Done, and later than what is installed.');

try {
  fs.mkdirSync(`${dir}/tmp`);
  const collection = `${dir}/collection`;
  const git = (...args) => { const run = spawnSync('git', ['-c', 'user.name=dev', '-c', 'user.email=dev@example.invalid', '-c', 'core.autocrlf=false', ...args], {cwd: collection, encoding: 'utf8', env: {...process.env, GIT_CONFIG_GLOBAL: '/dev/null'}}); assert.equal(run.status, 0, run.stderr); };
  fs.mkdirSync(collection);
  git('init', '-q');
  git('config', 'uploadpack.allowFilter', 'true');
  const ship = (at, text, message) => { write(`${collection}/${at}/guide.md`, text); write(`${collection}/${at}/SKILL.md`, '# Setup\n'); git('add', '-A'); git('commit', '-q', '-m', message); };
  ship('old/setup', V1, 'first');
  // The skill's folder moves, and its older versions still count.
  fs.mkdirSync(`${collection}/skills`);
  git('mv', 'old/setup', 'skills/setup');
  git('commit', '-q', '-m', 'move');
  ship('skills/setup', V2, 'second');
  ship('skills/setup', V3, 'third');
  ship('skills/setup', V4, 'fourth');

  // What a project has installed: the third version, behind the newest.
  const seed = write(`${dir}/a project/.claude/skills/setup/guide.md`, V3);
  write(`${dir}/a project/.claude/skills/setup/SKILL.md`, '# Setup\n');
  write(`${dir}/a project/.claude/skills/setup/options.md`, 'An option setup writes for some projects.\n');
  const env = environment(pathToFileURL(collection).href);
  const run = (...args) => spawnSync(BASH, [SCRIPT, ...args], {encoding: 'utf8', env});
  const local = file => process.platform === 'win32' ? spawnSync(BASH, ['-c', 'cygpath -w "$1"', '-', file], {encoding: 'utf8'}).stdout.trim() : file;
  const compare = (text, today) => {
    const file = write(`${dir}/a project/docs/guide.md`, text);
    const result = run(file, seed, ...(today === undefined ? [] : [write(`${dir}/today.md`, today)]));
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(fs.readFileSync(file, 'utf8'), text, 'the project file is only read');
    const merged = result.stdout.match(/^MERGED: (.+)$/m)?.[1];
    return {out: result.stdout, status: result.stdout.match(/^STATUS: (.+)$/m)[1], merged: merged && fs.readFileSync(local(merged), 'utf8')};
  };

  for (const old of [V1, V2]) {
    const plain = compare(old);
    assert.equal(plain.status, 'behind');
    assert.equal(plain.merged, V3);
  }
  assert.match(compare(V1).out, /^FROM: [0-9a-f]+ of \d{4}-\d\d-\d\d$/m);
  assert.match(compare(V2).out, /^-Read the notes first\.$/m);
  console.log('ok: a file written from an older version is behind, across a move of the folder');

  assert.deepEqual(compare(V3), {out: 'STATUS: up-to-date\n', status: 'up-to-date', merged: undefined});
  for (const edited of [V3.replace('- two\n', ''), V3.replace('- two', '- two\n- our own'), V3.replace('Done.', 'Done, as we say here.'), V3.replace(/\n/g, '\r\n'), V4])
    assert.equal(compare(edited).status, 'up-to-date', edited);
  console.log('ok: a file from today\'s text is up to date, whatever the project added, changed or deleted, and so is one from a later version');

  const edits = text => text.replace('- two', '- our own two').replace('- three', '- three\n- four');
  assert.equal(compare(edits(V1)).merged, edits(V3));
  assert.equal(compare(edits(V1).replace(/\n/g, '\r\n')).merged, edits(V3).replace(/\n/g, '\r\n'));
  const conflict = compare(edits(V2).replace('Say nothing about conflicts.', 'Tell Ines about conflicts.'));
  assert.equal(conflict.status, 'conflict');
  assert.match(conflict.merged, /<<<<<<< project\n[^=]*Tell Ines about conflicts\.\n\n=======\n[^>]*Tell the owner about conflicts\.\n\n>>>>>>> shipped\n/);
  assert.match(conflict.merged, /^Read the notes and the map first\.$/m);
  assert.match(conflict.merged, /^- our own two$/m);
  console.log('ok: the project\'s edits stay, and a conflict holds both texts');

  // Two paragraphs replace the one the project edited. Neither may arrive as a
  // clean addition beside the conflict.
  const older = lines('# Rules', '', 'First.', '', '## Decisions', '', 'Raise a clash.', '', '> old example');
  const newer = lines('# Rules', '', 'First.', '', '## The owner decides', '', 'A decision is the owner\'s.', '', 'Report a clash.', '', '> new example');
  write(`${collection}/skills/setup/rules.md`, older); git('add', '-A'); git('commit', '-q', '-m', 'rules');
  write(`${collection}/skills/setup/rules.md`, newer); git('add', '-A'); git('commit', '-q', '-m', 'new rules');
  const rules = write(`${dir}/a project/docs/rules.md`, older.replace('Raise a clash.', 'File a clash.'));
  const paired = run(rules, write(`${dir}/a project/.claude/skills/setup/rules.md`, newer)).stdout;
  assert.match(paired, /^STATUS: conflict$/m);
  const merged = fs.readFileSync(local(paired.match(/^MERGED: (.+)$/m)[1]), 'utf8');
  assert.equal(merged, lines('# Rules', '', 'First.', '', '## The owner decides', '',
    '<<<<<<< project', 'File a clash.', '', '=======', 'A decision is the owner\'s.', '', 'Report a clash.', '', '>>>>>>> shipped', '> new example'));
  // With its own passage kept, the project is up to date and hears no more of it.
  write(rules, merged.replace(/<{7} project\n([^]*?)={7}\n[^]*>{7} shipped\n/, '$1'));
  assert.equal(run(rules, `${dir}/a project/.claude/skills/setup/rules.md`).stdout, 'STATUS: up-to-date\n');
  console.log('ok: a conflict holds the edit and every paragraph that replaced it, and nothing around them');

  // Marker lines of the project's own are text like any other.
  const example = '\n```\n<<<<<<< project\nmine\n=======\ntheirs\n>>>>>>> shipped\n```\n\nA last rule of ours.\n';
  const quoting = compare(edits(V2).replace('Say nothing about conflicts.', 'Tell Ines about conflicts.') + example);
  assert.equal(quoting.status, 'conflict');
  assert.ok(quoting.merged.endsWith(example), quoting.merged);
  console.log('ok: a file that quotes conflict markers keeps them');

  // An installed copy that was changed by hand still leaves later versions out.
  const changedSeed = write(`${dir}/changed/setup/guide.md`, V3.replace('# The guide', '# Our guide'));
  write(`${dir}/changed/setup/SKILL.md`, '# Setup\n');
  const later = run(write(`${dir}/later/guide.md`, V4), changedSeed).stdout;
  assert.doesNotMatch(later, /^-Done, and later/m);
  console.log('ok: an installed copy that is no shipped version is not a way back from a later one');

  // The owner took one change of the third version and left the other.
  const partly = compare(V3.replace('Read the notes and the map first.', 'Read the notes first.'));
  assert.equal(partly.status, 'behind');
  assert.match(partly.out, /^OLD: Read the notes first\.$/m);
  console.log('ok: an older line beside newer ones is still behind');

  // A choice adds text to the seed, on a project that has it and on one that is behind.
  const chosen = text => text + '\nAn option setup writes for some projects.\n';
  assert.equal(compare(chosen(V3), chosen(V3)).status, 'up-to-date');
  assert.equal(compare(chosen(V1), chosen(V3)).merged, chosen(V3));
  console.log('ok: today\'s text can carry the project\'s choices');

  const log = run('--log', seed);
  assert.equal(log.status, 0, log.stderr);
  assert.deepEqual([...log.stdout.matchAll(/^== \S+ \S+ (.+)$/gm)].map(match => match[1]), ['first', 'move', 'second', 'third']);
  assert.match(log.stdout, /^-Say nothing about conflicts\.\n\+Tell the owner about conflicts\.$/m);
  console.log('ok: --log prints each change up to the installed version');

  {
    const url = `${pathToFileURL(dir).href}/nowhere`;
    const file = write(`${dir}/a project/docs/guide.md`, V2);
    const offline = spawnSync(BASH, [SCRIPT, file, seed], {encoding: 'utf8', env: environment(url)});
    assert.equal(offline.status, 3);
    assert.match(offline.stdout, /^STATUS: unknown\n/);
    assert.match(offline.stdout, /^\+Read the notes and the map first\.$/m);
    assert.notEqual(offline.stderr, '');
    assert.equal(spawnSync(BASH, [SCRIPT, '--log', seed], {encoding: 'utf8', env: environment(url)}).status, 3);
  }
  assert.equal(run('--help').status, 0);
  for (const args of [[], [seed], [`${dir}/none.md`, seed], [seed, write(`${dir}/loose/guide.md`, V1)], ['--log']]) assert.equal(run(...args).status, 2, args.join(' '));
  assert.ok(fs.readdirSync(`${dir}/tmp`).every(name => fs.readdirSync(`${dir}/tmp/${name}`).every(file => /^(?:guide|rules)\.md$/.test(file))), 'only merged copies are left behind');
  console.log('ok: no history is unknown, bad arguments are refused, and only merged copies stay');
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
