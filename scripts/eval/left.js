'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {HOME, NAMESPACE, quote, unavailable, coveredFolders, hideMachine} = require('./view.js');

function withoutLinks(root, file) {
  let at = root;
  let found;
  for (const part of path.relative(root, path.resolve(root, file)).split(path.sep)) {
    at = path.join(at, part);
    found = fs.lstatSync(at, {throwIfNoEntry: false});
    if (!found || found.isSymbolicLink()) return null;
  }
  return found;
}

function readLeft(root, file) {
  return withoutLinks(root, file)?.isFile() ? fs.readFileSync(path.resolve(root, file), 'utf8') : null;
}

function filesLeft(root, folder) {
  if (!withoutLinks(root, folder)?.isDirectory()) return [];
  return fs.readdirSync(path.resolve(root, folder), {recursive: true, withFileTypes: true}).filter(entry => entry.isFile()).map(entry => path.relative(root, path.join(entry.parentPath, entry.name))).sort();
}

function removeLeft(root, file) {
  if (withoutLinks(root, file)?.isFile()) fs.unlinkSync(path.resolve(root, file));
}

let refusal;

function gitLeft({run, hidden = []}, ...args) {
  refusal ??= unavailable() || '';
  if (refusal) throw new Error(`the project a run left is read in isolation: ${refusal}`);
  const project = `${HOME}/project`;
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-view-'));
  const script = `set -eu
trap 'exit 125' EXIT
mount -t tmpfs -o mode=755 tmpfs ${quote(stage)}
mkdir -p ${quote(path.join(stage, 'dev/project'))}
mount --bind ${quote(path.resolve(run, 'project'))} ${quote(path.join(stage, 'dev/project'))}
mount -o remount,bind,ro ${quote(path.join(stage, 'dev/project'))}
${hideMachine({stage, hidden: coveredFolders([os.homedir(), path.resolve(run), ...hidden])})}cd ${quote(project)}
exec git -c core.fsmonitor=false ${args.map(quote).join(' ')}`;
  try {
    const result = spawnSync('unshare', [...NAMESPACE, '-n', '--', 'bash', '-c', script], {
      encoding: 'utf8', maxBuffer: 1 << 30, env: {PATH: '/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin', HOME, LANG: process.env.LANG || 'C.UTF-8', GIT_CONFIG_GLOBAL: '/dev/null', GIT_OPTIONAL_LOCKS: '0'},
    });
    if (result.error || result.status === 125) throw new Error(`the project of ${run} could not be read in isolation: ${result.error?.message || result.stderr}`);
    return result;
  } finally { fs.rmdirSync(stage); }
}

module.exports = {readLeft, filesLeft, removeLeft, gitLeft};
