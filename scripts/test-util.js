'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

function git(dir, args) {
  const res = spawnSync('git', ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'core.autocrlf=false', '-c', 'init.defaultBranch=trunk', ...args], { cwd: dir, encoding: 'utf8' });
  if (res.status !== 0) throw new Error('git ' + args.join(' ') + ' failed: ' + res.stderr);
  return res.stdout.trim();
}

function write(dir, files) {
  for (const [file, content] of Object.entries(files || {})) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), content);
  }
}

const RUN_ENV = 'HSKILLS_TEST_TMP';
const RUN_PREFIX = 'hskills-test-';
const STALE_MS = 24 * 60 * 60 * 1000;
const WATCHER = "const fs = require('fs'); const [pid, dir] = process.argv.slice(1);"
  + " const alive = () => { try { process.kill(Number(pid), 0); return true; } catch (e) { return e.code === 'EPERM'; } };"
  + ' const timer = setInterval(() => { if (alive()) return; clearInterval(timer); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 }); }, 200);';
let runFolder;

function sweepStale(tmp) {
  let names;
  try { names = fs.readdirSync(tmp); } catch { return; }
  for (const name of names.filter((n) => n.startsWith(RUN_PREFIX))) {
    try {
      if (Date.now() - fs.statSync(path.join(tmp, name)).mtimeMs > STALE_MS) fs.rmSync(path.join(tmp, name), { recursive: true, force: true });
    } catch {}
  }
}

function runDir() {
  if (runFolder) return runFolder;
  const inherited = process.env[RUN_ENV];
  if (inherited && fs.existsSync(inherited)) return (runFolder = inherited);
  sweepStale(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), RUN_PREFIX));
  spawn(process.execPath, ['-e', WATCHER, String(process.pid), dir], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  process.env[RUN_ENV] = dir;
  for (const name of ['TMPDIR', 'TEMP', 'TMP']) process.env[name] = dir;
  return (runFolder = dir);
}

function tempDir(prefix) {
  return fs.mkdtempSync(path.join(runDir(), prefix));
}

module.exports = { git, write, tempDir, testRunDir: runDir };
