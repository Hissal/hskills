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
  const commit = message => { git('add', '-A'); git('commit', '-q', '-m', message); };
  const ship = (at, text, message) => { write(`${collection}/${at}/guide.md`, text); write(`${collection}/${at}/SKILL.md`, '# Setup\n'); commit(message); };
  ship('old/setup', V1, 'first');
  // The skill's folder moves, and its older versions still count.
  fs.mkdirSync(`${collection}/skills`);
  git('mv', 'old/setup', 'skills/setup');
  git('commit', '-q', '-m', 'move');
  ship('skills/setup', V2, 'second');
  ship('skills/setup', V3, 'third');
  ship('skills/setup', V4, 'fourth');

  // The seed below starts as a copy of a file outside any skill's folder. That
  // one never shipped, so it is no version, and a project's file may be from it.
  const outside = V1.replace('Read the notes first.', 'Skim every note first.').replace('Say nothing about conflicts.', 'Ask nobody about conflicts.');
  write(`${collection}/docs/copied.md`, outside); commit('our own docs');
  const copied = [outside.replace('- one', '- first'), outside.replace('- one', '- first').replace('Done.', 'All done.')];
  write(`${collection}/skills/setup/copied.md`, copied[0]); commit('copied in');
  write(`${collection}/skills/setup/copied.md`, copied[1]); commit('copy changed');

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

  // A merged copy with each conflict resolved to one side.
  const sides = text => {
    const take = side => text.replace(/^<{7} project\n([^]*?)^={7}\n([^]*?)^>{7} shipped\n/gm, side);
    return {text, project: take('$1'), shipped: take('$2')};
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

  const copy = write(`${dir}/a project/.claude/skills/setup/copied.md`, copied[1]);
  assert.deepEqual([...run('--log', copy).stdout.matchAll(/^== \S+ \S+ (.+)$/gm)].map(match => match[1]), ['copied in', 'copy changed']);
  assert.equal(run(write(`${dir}/a project/docs/copied.md`, outside), copy).stdout.match(/^FROM: ([0-9a-f]+)/m)[1], run('--log', copy).stdout.match(/^== (\S+) \S+ copied in$/m)[1]);
  console.log('ok: a text from outside a skill\'s folder is no version');

  // Two paragraphs replace the one the project edited. Neither may arrive as a
  // clean addition beside the conflict. The line below it is left out of the
  // conflict only when its words show which of today's lines it became.
  const older = example => lines('# Rules', '', 'First.', '', '## Decisions', '', 'Raise a clash.', '', example);
  const newer = example => lines('# Rules', '', 'First.', '', '## The owner decides', '', 'A decision is the owner\'s.', '', 'Report a clash.', '', example);
  for (const [seed, before, after, narrow] of [
    ['rules.md', '> Clashes with decision 7, but worth another look', '> Clashes with decision 7: your call', true],
    ['short.md', '> old example', '> new example', false],
  ]) {
    write(`${collection}/skills/setup/${seed}`, older(before)); commit('rules');
    write(`${collection}/skills/setup/${seed}`, newer(after)); commit('new rules');
    const rules = write(`${dir}/a project/docs/${seed}`, older(before).replace('Raise a clash.', 'File a clash.'));
    const paired = run(rules, write(`${dir}/a project/.claude/skills/setup/${seed}`, newer(after))).stdout;
    assert.match(paired, /^STATUS: conflict$/m);
    const merged = fs.readFileSync(local(paired.match(/^MERGED: (.+)$/m)[1]), 'utf8');
    const own = ['File a clash.', ''], shipped = ['A decision is the owner\'s.', '', 'Report a clash.', ''];
    assert.equal(merged, lines('# Rules', '', 'First.', '', '## The owner decides', '',
      ...narrow ? ['<<<<<<< project', ...own, '=======', ...shipped, '>>>>>>> shipped', after]
        : ['<<<<<<< project', ...own, before, '=======', ...shipped, after, '>>>>>>> shipped']));
    // With its own passage kept, the project is up to date and hears no more of it,
    // unless that passage holds an older line that nothing showed to be behind.
    write(rules, sides(merged).project);
    const again = run(rules, `${dir}/a project/.claude/skills/setup/${seed}`).stdout;
    if (narrow) assert.equal(again, 'STATUS: up-to-date\n');
    else assert.match(again, /^STATUS: conflict$/m);
  }
  console.log('ok: a conflict holds the edit and every paragraph that replaced it, and no more than the words settle');

  // Marker lines of the project's own are text like any other.
  const example = '\n```\n<<<<<<< project\nmine\n=======\ntheirs\n>>>>>>> shipped\n```\n\nA last rule of ours.\n';
  const quoting = compare(edits(V2).replace('Say nothing about conflicts.', 'Tell Ines about conflicts.') + example);
  assert.equal(quoting.status, 'conflict');
  assert.ok(quoting.merged.endsWith(example), quoting.merged);
  console.log('ok: a file that quotes conflict markers keeps them');

  // The merge itself, on three texts. Whichever side an owner takes, no paragraph
  // stands twice, and none stands beside the other side's version of it.
  const merge = (project, base, shipped) => {
    const at = [['project', project], ['base', base], ['shipped', shipped]].flatMap(([side, text]) => [`side=${side}`, write(`${dir}/merge/${side}`, text)]);
    const result = spawnSync(BASH, ['-c', 'LC_ALL=C awk -f "$@"', '-', path.posix.join(path.posix.dirname(SCRIPT), 'merge.awk'), ...at], {encoding: 'utf8'});
    assert.equal(result.stderr, '');
    assert.equal(result.status, /^<{7} project$/m.test(result.stdout) ? 3 : 0);
    return sides(result.stdout);
  };
  const once = (text, part) => assert.equal(text.split(part).length - 1, 1, `${part}\n---\n${text}`);
  const fixture = name => fs.readFileSync(path.join(__dirname, 'texts', name), 'utf8');
  {
    // A project whose list lines and paragraph below them met a shorter list.
    write(`${collection}/skills/setup/domain.md`, fixture('base.md')); commit('domain');
    write(`${collection}/skills/setup/domain.md`, fixture('shipped.md')); commit('new domain');
    const result = run(write(`${dir}/a project/docs/domain.md`, fixture('project.md')), write(`${dir}/a project/.claude/skills/setup/domain.md`, fixture('shipped.md'))).stdout;
    assert.match(result, /^FROM: /m);
    const found = fs.readFileSync(local(result.match(/^MERGED: (.+)$/m)[1]), 'utf8');
    const assertDomainPartsOnce = own => { for (const side of [own.project, own.shipped]) for (const part of ['If any of these files don\'t exist', '**`docs/adr/`**', '## ADRs hold', '**`GLOSSARY.md`** at']) once(side, part); };
    assertDomainPartsOnce(sides(found));
    assertDomainPartsOnce(merge(fixture('project.md'), fixture('base.md'), fixture('shipped.md')));
  }
  {
    const rule = 'Raise every clash with the owner before you go on.', ours = 'Raise every clash with Ines before you go on.', theirs = 'Raise every clash with the owner in the final message.';
    const part = (...text) => text.join('\n\n') + '\n';
    const [top, middle, end] = ['The first rule is about names.', 'Another rule sets how files are laid out.', 'The last rule covers dates and times.'];
    const cases = {
      moved: [part(top, ours, middle, end), part(top, rule, middle, end), part(top, middle, end, theirs)],
      'moved as it was': [part(top, ours, middle, end), part(top, rule, middle, end), part(top, middle, end, rule)],
      'moved by the project': [part(top, middle, end, rule), part(top, rule, middle, end), part(top, theirs, middle, end)],
      split: [part(top, ours, middle, end), part(top, rule, middle, end), part(top, 'Raise every clash.', middle, theirs, end)],
      'added by both': [part(top, ours, middle, end), part(top, middle, end), part(top, middle, end, rule)],
    };
    for (const [name, texts] of Object.entries(cases)) {
      const both = merge(...texts);
      assert.match(both.text, /^<{7} project$/m, name);
      once(both.project, name === 'moved by the project' ? rule : ours);
      once(both.shipped, name === 'moved as it was' || name === 'added by both' ? rule : theirs);
      for (const side of [both.project, both.shipped]) once(side, 'Raise every clash with');
      for (const kept of [top, middle, end]) for (const side of [both.project, both.shipped]) once(side, kept);
    }
  }
  {
    const rule = 'A rule that both have, word for word.', edited = 'A rule that both have, in our words.';
    // Shipped text after the file's last line gets a blank line before it.
    assert.equal(merge(`${edited}\n`, `${rule}\n`, `${rule}\n\n## Something new\n`).text, `${edited}\n\n## Something new\n`);
    // A heading is followed when it moves, however short it is.
    const moved = merge('# One\n\n## Tiers\n\nThe first list of them all.\n\nWhat we say about it here.\n', '# One\n\nThe first list of them all.\n\n## Costs\n', '# One\n\nThe first list of them all.\n\n## Tiers\n');
    for (const side of [moved.project, moved.shipped]) once(side, '## Tiers');
    // A rule that was rewritten and moved still counts as one rule.
    const [before, after] = ['GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve it with `gh pr view 42` first.', '- **Resolve a bare number**: GitHub numbers issues, PRs and Stacks from one sequence, so a bare `#<n>` may be any of the three. Try `gh pr view <n>`, then `gh issue view <n>`, then the Stacks endpoint, and report it as missing only when all three answer that it is not there.'];
    const rewritten = merge(`# One\n\n${rule}\n\n${before.replace('GitHub shares', 'We share')}\n`, `# One\n\n${rule}\n\n${before}\n`, `# One\n\n${after}\n\n${rule}\n`);
    for (const side of [rewritten.project, rewritten.shipped]) once(side, 'so a bare');
    // So does one the project moved and edited, beside the text that took its place.
    const replaced = merge(`We ask Ines about each clash.\n\n${edited}\n\n# One\n\n## Two\n`, `${edited}\n\n# One\n\nAsk the owner about each clash.\n\n## Two\n`, `${edited}\n\n# One\n\nReport it when a decision and your work disagree.\n\n## Two\n`);
    assert.ok(!replaced.shipped.includes('We ask Ines') && !replaced.project.includes('Report it when'), replaced.text);
    // Other column widths are no change. Other cells are, and so are numbers.
    assert.equal(merge('| one two |  a  |\n| --- | ----- |\n', '| one |\n| --- | --- |\n', '| one two | a |\n| --- | - |\n').text, '| one two |  a  |\n| --- | ----- |\n');
    for (const [before, after] of [['| `a b` |', '| `a  b` |'], ['| `echo ---` |', '| `echo ----` |'], ['123', '00123']]) assert.equal(merge(`${before}\n`, `${before}\n`, `${after}\n`).text, `${after}\n`);
    // A table has one row for a name, wherever the two sides added theirs.
    const table = (...rows) => ['| Role | Label |', '| --- | --- |', ...rows].map(row => `${row}\n`).join('');
    const rows = merge(table('| `filed` | robots only |', '| `triage` | our triage |'), table('| `triage` | our triage |'), table('| `triage` | our triage |', '| `filed` | `filed` |'));
    for (const side of [rows.project, rows.shipped]) once(side, '| `filed` |');
    // Also when the project gave the table a header of its own.
    const captioned = merge(table('| `filed` | robots only |', '| `triage` | our triage |').replace('| Role | Label |', '| Role | Our label |'), table('| `triage` | our triage |'), table('| `triage` | our triage |', '| `filed` | `filed` |'));
    for (const side of [captioned.project, captioned.shipped]) once(side, '| `filed` |');
    // Or wrote the name without its backticks.
    const plain = merge(table('| filed | robots only |', '| `triage` | our triage |'), table('| `triage` | our triage |'), table('| `triage` | our triage |', '| `filed` | `filed` |'));
    for (const side of [plain.project, plain.shipped]) assert.equal(side.match(/^\| `?filed`? \|/gm).length, 1, side);
    // Only in that table: another one may name the same thing.
    const owners = '\n| Role | Owner |\n| --- | --- |\n| `filed` | Build team |\n';
    const two = merge(table('| `filed` | robots only |', '| `triage` | our triage |') + owners, table('| `triage` | our triage |'), table('| `triage` | our triage |', '| `filed` | `filed` |'));
    for (const side of [two.project, two.shipped]) assert.equal(side.replace(owners, '').split('| `filed` |').length, 2, side);
    assert.equal(merge(table('| `filed` | robots only |') + '\n| Role | Owner |\n| --- | --- |\n', table() + '\n| Role | Owner |\n| --- | --- |\n', table() + owners).text, table('| `filed` | robots only |') + owners);
    // Nor does it matter where a second table with the same header stands.
    const today = table('| `triage` | our triage |', '| `filed` | `filed` |'), main = table('| `filed` | robots only |', '| `triage` | our triage |');
    for (const other of [table('| `triage` | scanner |'), table('| `triage` | our triage |')]) for (const own of [`${other}\n${main}`, `${main}\n${other}`]) {
      const either = merge(own, table('| `triage` | our triage |'), today);
      for (const side of [either.project, either.shipped]) once(side, '| `filed` |');
    }
    // Or that the project's first table looks less like the shipped one than an
    // archive it keeps below.
    const archived = merge('| Role | Now |\n| --- | --- |\n| `filed` | robots only |\n\n' + table('| `triage` | our triage |').replace('Label', 'Former'), table('| `triage` | our triage |'), today);
    for (const side of [archived.project, archived.shipped]) once(side, '| `filed` |');
    // Backticks apart do not end a fenced block, so its two edits are one conflict.
    const block = (one, two) => `\`\`\`txt\n\` \` \`\n# ${one}\n# ${two}\n\`\`\`\n`;
    assert.match(merge(block('base', 'project'), block('base', 'base'), block('shipped', 'base')).text, /^<{7} project$/m);
    // Nor is a missing newline at the end.
    assert.equal(compare(V3.trimEnd()).status, 'up-to-date');
    assert.equal(compare(V1.trimEnd()).merged, V3.trimEnd());
  }
  console.log('ok: whichever side of a conflict is taken, no paragraph is there twice or in both versions');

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

  {
    // The folder is renamed and the seed rewritten in one commit. Both a copy
    // installed after that and one that still has the old name find the rest.
    const words = ['First words of a seed.', 'Second words, a little later.', 'Nothing here is like what stood before it, in any line.'];
    write(`${collection}/skills/old-name/SKILL.md`, '# A skill of its own\n\nWith a line or two.\n');
    for (const text of words.slice(0, 2)) { write(`${collection}/skills/old-name/seed.md`, `${text}\n`); commit(text); }
    git('mv', 'skills/old-name', 'skills/new-name');
    write(`${collection}/skills/new-name/seed.md`, `${words[2]}\n`); commit(words[2]);
    const found = (name, text) => {
      write(`${dir}/${name}/SKILL.md`, '# A skill of its own\n');
      const result = run('--log', write(`${dir}/${name}/seed.md`, `${text}\n`));
      assert.equal(result.status, 0, result.stderr);
      return [...result.stdout.matchAll(/^== \S+ \S+ (.+)$/gm)].map(match => match[1]);
    };
    assert.deepEqual(found('new-name', words[2]), words);
    assert.deepEqual(found('old-name', words[1]), words.slice(0, 2));
    // So does a seed that was away for a while.
    git('rm', '-q', 'skills/new-name/seed.md'); commit('away');
    write(`${collection}/skills/new-name/seed.md`, 'Back again, and new once more.\n'); commit('back');
    assert.deepEqual(found('new-name', 'Back again, and new once more.').slice(-1), ['back']);
    // Even when it came back in the commit that renamed the folder once more.
    git('rm', '-q', 'skills/new-name/seed.md'); commit('away again');
    git('mv', 'skills/new-name', 'skills/last-name');
    write(`${collection}/skills/last-name/seed.md`, 'Another text for the last of its names.\n'); commit('renamed and back');
    assert.deepEqual(found('last-name', 'Another text for the last of its names.').slice(-2), ['back', 'renamed and back']);
    // But not what another skill shipped from the same folder before it.
    const other = 'What the skill that had this folder first said, and nobody else.';
    write(`${collection}/skills/reused/SKILL.md`, '# The first skill here\n\nIt did something else.\n'); write(`${collection}/skills/reused/seed.md`, `${other}\n`); commit('other skill');
    git('rm', '-q', '-r', 'skills/reused'); commit('other skill gone');
    write(`${collection}/skills/reused/SKILL.md`, '# A second skill\n\nWith its own lines, none of them the same.\n'); commit('second skill');
    git('mv', 'skills/reused', 'skills/final');
    write(`${collection}/skills/final/seed.md`, 'The second skill has a seed now.\n'); commit('its first seed');
    assert.deepEqual(found('final', 'The second skill has a seed now.'), ['its first seed']);
    // A version that cannot be read is an unknown history, never a shorter one.
    const blob = spawnSync('git', ['rev-parse', 'HEAD~10:skills/old-name/seed.md'], {cwd: collection, encoding: 'utf8'}).stdout.trim();
    fs.rmSync(`${collection}/.git/objects/${blob.slice(0, 2)}/${blob.slice(2)}`, {force: true});
    for (const args of [['--log', `${dir}/last-name/seed.md`], [`${dir}/last-name/seed.md`, `${dir}/last-name/seed.md`]]) assert.equal(run(...args).status, 3);
  }
  {
    // Nor is a tree that cannot be read taken for a skill that lost its name, or a
    // failed look at the history for a version from before the skill.
    const [real, wrapper] = [spawnSync(BASH, ['-c', 'command -v git'], {encoding: 'utf8'}).stdout.trim(), write(`${dir}/bin/git`, '')];
    for (const [command, of] of [['ls-tree -r --name-only HEAD', seed], ['merge-base --is-ancestor', `${dir}/final/seed.md`]]) {
      write(wrapper, `#!/bin/sh\ncase "$*" in *"${command}"*) echo unreadable >&2; exit 128;; esac\nexec "${real}" "$@"\n`);
      fs.chmodSync(wrapper, 0o755);
      const failed = spawnSync(BASH, ['-c', 'PATH="$(cd "$1" && pwd):$PATH"; shift; exec bash "$@"', '-', path.posix.dirname(wrapper), SCRIPT, '--log', of], {encoding: 'utf8', env});
      assert.equal(failed.status, 3, failed.stdout);
      assert.match(failed.stderr, /unreadable/);
    }
  }
  console.log('ok: a renamed skill keeps its versions, and one that cannot be read is not passed over');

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
  {
    const shipped = file => fs.readFileSync(path.resolve(__dirname, '../../../skills', file), 'utf8');
    const rule = shipped('core/setup-project/code-comments.md');
    const template = shipped('packs/csharp/csharp-guide/style-guide.md');
    assert.equal(template.split(`\n\n${rule}`).length, 2, 'the C# style guide template holds setup-project\'s code comment rule once, word for word');
    console.log('ok: the C# template carries the code comment rule as setup-project writes it');

    const libraryParagraph = shipped('core/setup-project/references/style-guide-choice.md').match(/^ {2}(This project is a library .+)$/m)[1];
    const swap = (text, from, to) => { assert.equal(text.split(from).length, 2, from); return text.replace(from, () => to); };
    const forLibrary = text => swap(text, '\n\nWhen you change commented code', `\n\n${libraryParagraph}\n\nWhen you change commented code`);
    const newWordings = [text => swap(text, 'Leave other existing comments as they are.', 'Leave the others.'), text => `${text}\nA new last paragraph.\n`];
    const [versions, commentVersions] = [template, rule].map(text => [text, newWordings[0](text), newWordings[1](newWordings[0](text))]);
    for (const [name, texts, asWritten] of [
      ['code-comments.md', commentVersions, text => text],
      ['csharp.md', versions, text => swap(text, '**Versions.** No versioned claims.\n\n', '')],
    ]) {
      const shippedFile = `${collection}/skills/setup/${name}`;
      for (const text of texts) { write(shippedFile, text); commit(`${name} changed`); }
      const installed = write(`${dir}/a project/.claude/skills/setup/${name}`, texts[2]);
      for (const project of [asWritten, text => forLibrary(asWritten(text))]) for (const taken of texts.slice(0, 2)) {
        const compared = run(write(`${dir}/taken/${name}`, project(taken)), installed);
        assert.match(compared.stdout, /^STATUS: behind$/m);
        assert.equal(fs.readFileSync(local(compared.stdout.match(/^MERGED: (.+)$/m)[1]), 'utf8'), project(texts[2]));
      }
    }
    console.log('ok: a new wording of the rule reaches a project that took it, a published library included');
  }
  assert.equal(run('--help').status, 0);
  for (const args of [[], [seed], [`${dir}/none.md`, seed], [seed, write(`${dir}/loose/guide.md`, V1)], ['--log']]) assert.equal(run(...args).status, 2, args.join(' '));
  assert.ok(fs.readdirSync(`${dir}/tmp`).every(name => fs.readdirSync(`${dir}/tmp/${name}`).every(file => /^(?:guide|rules|short|copied|domain|code-comments|csharp)\.md$/.test(file))), 'only merged copies are left behind');
  console.log('ok: no history is unknown, bad arguments are refused, and only merged copies stay');
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
