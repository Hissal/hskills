'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const HOME = '/home/dev';
const COVERED = ['/home', '/tmp', '/var/tmp', '/dev/shm', '/run', '/mnt', '/media', '/srv', '/opt'];
const NAMESPACE = ['-Urmpf', '--mount-proc', '--kill-child'];
const LOOPBACK = 'PATH="$PATH:/usr/sbin:/sbin" ip link set lo up';

const quote = text => `'${String(text).replace(/'/g, `'\\''`)}'`;
const under = (file, folder) => { const rel = path.relative(folder, file); return !rel.startsWith('..') && !path.isAbsolute(rel); };

function unavailable() {
  if (process.platform !== 'linux') return `isolation needs Linux user namespaces, and this is ${process.platform}`;
  const command = [...NAMESPACE, '-n', 'bash', '-c', LOOPBACK];
  const run = spawnSync('unshare', command, {encoding: 'utf8'});
  if (run.status === 0) return null;
  return `isolation needs unprivileged user namespaces and \`ip\`, and \`unshare ${command.map(quote).join(' ')}\` failed: ${(run.error?.message || run.stderr).trim()}`;
}

function coveredFolders(extra) {
  const all = [...new Set([...COVERED, ...extra].filter(dir => fs.existsSync(dir)).map(dir => fs.realpathSync(dir)))];
  return all.filter(dir => !all.some(other => other !== dir && under(dir, other)));
}

function readOnlyMounts(hidden) {
  return fs.readFileSync('/proc/self/mountinfo', 'utf8').split('\n').filter(Boolean).map(line => line.split(' '))
    .map(fields => ({target: fields[4].replace(/\\(\d{3})/g, (_, code) => String.fromCharCode(parseInt(code, 8))), options: fields[5].split(',')}))
    .filter(({target, options}) => !options.includes('ro') && !['/proc', '/dev', ...hidden].some(dir => under(target, dir)))
    .map(({target, options}) => `mount -o remount,bind,${options.map(option => option === 'rw' ? 'ro' : option).join(',')} ${quote(target)} 2>/dev/null || [ ! -e ${quote(target)} ] || { echo ${quote(`${target} could not be made read-only`)} >&2; exit 1; }\n`).join('');
}

function makeDevices(stage) {
  const devices = quote(path.join(stage, 'devices'));
  return `mkdir ${devices}
mount -t tmpfs -o mode=755 tmpfs ${devices}
mkdir ${devices}/pts
mkdir -m 1777 ${devices}/shm
for device in null zero full random urandom; do : > ${devices}/$device; mount --bind /dev/$device ${devices}/$device; done
mount -t devpts -o newinstance,ptmxmode=0666,mode=620 devpts ${devices}/pts
ln -s pts/ptmx ${devices}/ptmx
ln -s /proc/self/fd ${devices}/fd
ln -s fd/0 ${devices}/stdin
ln -s fd/1 ${devices}/stdout
ln -s fd/2 ${devices}/stderr
`;
}

const useDevices = stage => `mount --move ${quote(path.join(stage, 'devices'))} /dev
rmdir ${quote(path.join(stage, 'devices'))}
`;

function hideMachine({stage, hidden}) {
  return `${makeDevices(stage)}mount --move ${quote(stage)} /home
${hidden.filter(dir => dir !== '/home' && !under(dir, '/dev')).map(dir => `mount -t tmpfs -o mode=1777 tmpfs ${quote(dir)}\n`).join('')}${readOnlyMounts(hidden)}${useDevices('/home')}`;
}

module.exports = {HOME, NAMESPACE, LOOPBACK, quote, under, unavailable, coveredFolders, makeDevices, useDevices, hideMachine};
