'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const { registration } = require('../plugin');
const { tempDir } = require('../../test-util');
const { stage } = require('./pool');
stage('load');
const home = tempDir('guard-trust-');
const encode = text => Buffer.from(text).toString('base64');
const hash = c => '"sha256:' + c.repeat(64) + '"';
const plugin = '\n[plugins."command-guard@hskills"]\nenabled = true\n';
const nativeTrust = '\n[hooks.state]\n\n[hooks.state."command-guard@hskills:hooks/codex.json:pre_tool_use:0:0"]\n'
  + 'trusted_hash = ' + hash('a') + '\ntrusted_content_hash = ' + hash('b') + '\nenabled = true\n'
  + "\n[hooks.state.'C:\\Users\\human\\AppData\\Local\\Temp\\fixture\\home\\.codex\\hooks.json:pre_tool_use:0:0']\n"
  + 'trusted_hash = ' + hash('c') + '\nenabled = true\n';
const multiline = 'developer_instructions = """\nKeep it short. \\"""\n'
  + '[hooks.state."command-guard@hskills:hooks/codex.json:pre_tool_use:0:0"]\ntrusted_hash = "x"\n'
  + 'Ends with quotes.""""\nnotes = \'\'\'\n[plugins."fake"]\n"""\n\'\'\' # comment with \'\'\'\n';
const config = path.join(home, '.codex/config.toml');
const file = path.join(home, '.hskills/plugins.json');
let uninstalls = 0;
function uninstall(before, after, current) {
  stage('uninstall ' + ++uninstalls);
  const journal = JSON.stringify({ hosts: [], writes: [{ path: config, before: before === null ? null : encode(before), after: encode(after) }] });
  fs.writeFileSync(file, journal);
  fs.writeFileSync(config, current);
  let ok;
  try { ok = registration(home, '', 'uninstall'); } catch (e) { assert.match(e.message, /CONFLICT/); ok = false; }
  if (!ok) {
    assert.equal(fs.readFileSync(config, 'utf8'), current);
    assert.equal(fs.readFileSync(file, 'utf8'), journal);
  }
  return ok;
}
try {
  fs.mkdirSync(path.join(home, '.codex'));
  fs.mkdirSync(path.join(home, '.hskills'));
  const before = 'hide_agent_reasoning = true\n' + multiline;
  const after = before + plugin;

  const extras = ['\n# personal change\n', '\n[personal]\nvalue = true\n', '\nunknown = true\n',
    nativeTrust + '# note\n', nativeTrust + 'other = 1\n', '\n[hooks.state]\n"k" = { enabled = true }\n',
    '\n[hooks.state."k"]\nenabled = true # note\n', '\n[hooks.state.\'k\']\nenabled = true\n[hooks.state."k"]\nenabled = false\n'];
  for (const extra of extras) assert.equal(uninstall(before, after, after + extra), false, extra);
  const preferenceExtras = ['\n[tui]\ntheme = "dark"\n', '\n[tui]\nscreen_reader_detection_done = 1\n',
    '\n[tui]\nscreen_reader_detection_done = true # note\n', '\n[tui]\nanimations = true\nanimations = false\n',
    '\n[windows]\nsandbox = "none"\n', "\n[windows]\nsandbox = 'unelevated'\n", '\n[windows]\nallow_mxc = false\n',
    '\n[tui.keymap]\n', '\ntui.animations = false\n', '\n[tui]\nanimations = false\n[tui]\nscreen_reader_detection_done = true\n'];
  for (const extra of preferenceExtras) assert.equal(uninstall(before, after, after + nativeTrust + extra), false, extra);
  const themed = before + '\n[tui]\ntheme = "dark"\n';
  assert.equal(uninstall(themed, themed + plugin, themed.replace('[tui]\n', '[tui]\nscreen_reader_detection_done = true\n') + plugin), false);
  assert.equal(uninstall(themed, themed + plugin, themed + plugin + nativeTrust), true);
  assert.equal(fs.readFileSync(config, 'utf8'), themed + nativeTrust.trimStart());
  assert.equal(uninstall(before, after, after.replace('Keep it short.', 'Keep it shorter.') + nativeTrust), false);
  assert.equal(uninstall(before, after + 'tail = """\n', after + 'tail = """\n' + nativeTrust), false);

  if (process.platform !== 'win32') {
    const target = path.join(home, 'personal-config');
    fs.writeFileSync(target, after + nativeTrust);
    fs.writeFileSync(file, JSON.stringify({ hosts: [], writes: [{ path: config, before: encode(before), after: encode(after) }] }));
    fs.unlinkSync(config);
    fs.symlinkSync(target, config);
    assert.throws(() => registration(home, '', 'uninstall'), /CONFLICT/);
    assert.equal(fs.readFileSync(target, 'utf8'), after + nativeTrust);
    fs.unlinkSync(config);
  }

  assert.equal(uninstall(before, after, after + nativeTrust), true);
  const restored = fs.readFileSync(config, 'utf8');
  assert.ok(restored.startsWith(before.trimEnd() + '\n'), restored);
  assert.ok(restored.includes(nativeTrust.trimStart()), restored);
  assert.doesNotMatch(restored.slice(before.length), /\[plugins\./);

  const human = "\n[hooks.state.'C:\\Users\\human\\.codex\\hooks.json:pre_tool_use:0:0']\nenabled = false\n";
  const preexisting = 'hide_agent_reasoning = true\n' + human + '\n[personal]\nvalue = true\n';
  const writer = 'hide_agent_reasoning = true\n\n[hooks.state]\n' + human
    + '\n[hooks.state."command-guard@hskills:hooks/codex.json:pre_tool_use:0:0"]\ntrusted_hash = ' + hash('a') + '\ntrusted_content_hash = ' + hash('b') + '\n'
    + '\n[personal]\nvalue = true\n' + plugin;
  assert.equal(uninstall(preexisting, preexisting + plugin, writer), true);
  const kept = fs.readFileSync(config, 'utf8');
  assert.ok(kept.includes(human.trim()), kept);
  assert.match(kept, /trusted_content_hash/);
  assert.match(kept, /\[personal\]\nvalue = true/);
  assert.doesNotMatch(kept, /\[plugins\./);

  for (const ordinary of ['', 'hide_agent_reasoning = true', 'hide_agent_reasoning = true\n\n\n']) {
    assert.equal(uninstall(ordinary, ordinary + nativeTrust + plugin, ordinary + plugin), true);
    assert.equal(fs.readFileSync(config, 'utf8'), ordinary);
  }
  const existing = 'hide_agent_reasoning = true\n' + human + '\n[personal]\nvalue = true\n\n\n';
  const changedTrust = human.replace('enabled = false', 'enabled = true');
  assert.equal(uninstall(existing, existing + plugin, existing.replace(human, changedTrust) + plugin), true);
  assert.equal(fs.readFileSync(config, 'utf8'), existing.replace(human, changedTrust));
  const preferences = '\n[tui]\nscreen_reader_detection_done = true\nanimations = false\n\n[windows]\nsandbox = "unelevated"\n';
  assert.equal(uninstall(before, after, after + preferences), true);
  assert.equal(fs.readFileSync(config, 'utf8'), before + preferences.trimStart());
  assert.equal(uninstall(before, after, after + preferences + nativeTrust), true);
  assert.equal(fs.readFileSync(config, 'utf8'), before + preferences.trimStart() + nativeTrust);
  const elevated = preferences.replace('unelevated', 'elevated');
  assert.equal(uninstall(before + preferences, after + preferences, after + elevated), true);
  assert.equal(fs.readFileSync(config, 'utf8'), before + elevated);
  console.log('trust delta uninstall preserves human trust and personal settings');
} finally { fs.rmSync(home, { recursive: true, force: true }); }
