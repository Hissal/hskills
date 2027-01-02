'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

const cli = path.resolve(__dirname, '../isolate.js');
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'eval-gate-')));
const write = (file, text, mode) => { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, text, {mode}); return file; };
const isolate = (args, env = {}) => spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8', env: {...process.env, ...env}});

try {
  const fixture = path.join(dir, 'fixture');
  write(path.join(fixture, 'notes.txt'), 'notes\n');
  const fake = write(path.join(dir, 'fake-harness'), `#!/usr/bin/env node
const fs = require('fs');
const {spawnSync} = require('child_process');
if (process.argv.includes('--version')) { console.log('fake 1.0'); process.exit(0); }
const sh = command => spawnSync('bash', ['-lc', command], {encoding: 'utf8'}).stdout;
const url = 'http://127.0.0.1:' + process.argv.at(-1).split(' ')[1];
fs.writeFileSync('network.json', JSON.stringify({
  tunnel: process.env.HTTPS_PROXY ? sh('curl -sp --noproxy "" -x "$HTTPS_PROXY" ' + url) : null, direct: sh('curl -s --noproxy "*" ' + url),
  args: process.argv.slice(2), bundled: process.env.CLAUDE_CODE_DISABLE_BUNDLED_SKILLS,
}));
console.log(JSON.stringify({type: 'turn.completed'}));
console.log(JSON.stringify({type: 'result', subtype: 'success', is_error: false, session_id: 'session-1'}));
`, 0o755);
  const runArgs = (out, harness, prompt, ...extra) => ['--fixture', fixture, '--harness', harness, '--model', 'fake', '--prompt', prompt, '--out', path.join(dir, out), '--harness-bin', fake, ...extra];
  const owner = path.join(dir, 'owner');
  const exp = Math.floor(Date.now() / 1000) + 86400;
  write(path.join(owner, '.codex/auth.json'), JSON.stringify({tokens: {access_token: `x.${Buffer.from(JSON.stringify({exp})).toString('base64url')}.x`}}));
  write(path.join(owner, '.claude/.credentials.json'), JSON.stringify({claudeAiOauth: {accessToken: 'x', expiresAt: exp * 1000}}));
  const env = {HOME: owner, ANTHROPIC_API_KEY: '', CODEX_HOME: '', CLAUDE_CONFIG_DIR: ''};

  const probe = isolate(['--probe']);
  if (probe.status !== 0) console.log(`skip: the gate needs user namespaces here: ${probe.stderr.split('\n')[0]}`);
  else {
  const portFile = path.join(dir, 'port');
  const server = spawn(process.execPath, ['-e', `require('http').createServer((_, reply) => reply.end('the later fix')).listen(0, '127.0.0.1', function () { require('fs').writeFileSync(${JSON.stringify(portFile)}, String(this.address().port)); })`], {stdio: 'ignore'});
  try {
    for (let tries = 0; !fs.existsSync(portFile) || !fs.readFileSync(portFile, 'utf8'); tries++) { assert.ok(tries < 200, 'the test server started'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); }
    const host = `127.0.0.1:${fs.readFileSync(portFile, 'utf8')}`;
    const online = (out, harness, ...extra) => {
      const run = isolate(runArgs(out, harness, `network ${host.split(':')[1]}`, ...extra), env);
      assert.equal(run.status, 0, run.stdout + run.stderr);
      return {seen: JSON.parse(fs.readFileSync(path.join(dir, out, 'project/network.json'), 'utf8')), record: JSON.parse(fs.readFileSync(path.join(dir, out, 'run.json'), 'utf8')), text: run.stdout};
    };
    for (const harness of ['claude', 'codex']) {
      const closed = online(`closed-${harness}`, harness);
      assert.deepEqual([closed.seen.tunnel, closed.seen.direct], ['', ''], harness);
      assert.deepEqual(closed.record.refused, [host]);
      assert.ok(closed.text.includes(`NOTE: the gate refused ${host}`), closed.text);
      const one = online(`host-${harness}`, harness, '--network', host);
      assert.deepEqual([one.seen.tunnel, one.seen.direct], ['the later fix', ''], harness);
      assert.ok(one.record.setup.network.includes(host) && !closed.record.setup.network.includes(host));
      const open = online(`open-${harness}`, harness, '--network', 'open');
      assert.deepEqual([open.seen.tunnel, open.seen.direct, open.record.setup.network], [null, 'the later fix', 'open'], harness);
      const noWeb = harness === 'claude' ? '--disallowedTools\nWebFetch,WebSearch' : 'web_search="disabled"';
      for (const [{seen}, off] of [[closed, true], [one, true], [open, false]]) {
        assert.equal(seen.args.join('\n').includes(noWeb), off, `${harness}: ${seen.args.join(' ')}`);
        if (harness === 'claude') assert.equal(seen.bundled, '1');
        else assert.match(seen.args.join(' '), /--sandbox danger-full-access -c skills\.bundled\.enabled=false/);
      }
    }
    const older = path.join(dir, 'closed-claude');
    const {setup, ...before} = JSON.parse(fs.readFileSync(path.join(older, 'run.json'), 'utf8'));
    const goesOn = () => { assert.equal(isolate(['--continue', older, '--prompt', `network ${host.split(':')[1]}`, '--harness-bin', fake], env).status, 0); return JSON.parse(fs.readFileSync(path.join(older, 'project/network.json'), 'utf8')); };
    assert.equal(goesOn().direct, '', 'the next turn keeps the gate');
    write(path.join(older, 'run.json'), JSON.stringify(before));
    const {direct, bundled} = goesOn();
    assert.deepEqual([direct, bundled], ['the later fix', undefined], 'a run from before the gate goes on as it began');
  } finally { server.kill(); }
  for (const args of [['--network', 'open', '--network', 'example.com'], ['--network', 'https://example.com/x']]) assert.equal(isolate(runArgs('bad', 'claude', 'x', ...args), env).status, 2);
  console.log('ok: a run reaches its model and the hosts it was given, and its record says which');
  }
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
