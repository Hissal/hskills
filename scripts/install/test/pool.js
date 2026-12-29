'use strict';
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');

const JOBS_ENV = 'HSKILLS_INSTALL_CASES_JOBS';
function jobCount(env = process.env, cores = typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length) {
  const raw = env[JOBS_ENV];
  if (raw === undefined || raw === '') return Math.max(1, cores);
  const n = Number(raw);
  if (!/^\d+$/.test(raw.trim()) || !Number.isSafeInteger(n) || n < 1) throw new Error(JOBS_ENV + ' must be a positive whole number, not ' + JSON.stringify(raw));
  return n;
}

const MARK = 'STAGE ';
const STAGE_LIMIT = 300000;
const stage = name => fs.writeSync(1, MARK + name + '\n');

function runAll(units, jobs = jobCount()) {
  const results = new Array(units.length);
  let next = 0;
  function start() {
    if (next >= units.length) return Promise.resolve();
    const index = next++;
    const unit = units[index];
    return new Promise(resolve => {
      const result = { status: null, stdout: '', stderr: '', timedOut: false, error: null, ms: 0, stages: [] };
      const began = Date.now();
      const marks = [];
      let pending = '';
      const child = spawn(process.execPath, unit.args);
      child.stdout.setEncoding('utf8').on('data', d => {
        const lines = (pending + d).split('\n');
        pending = lines.pop();
        for (const l of lines) {
          if (l.startsWith(MARK)) { marks.push({ name: l.slice(MARK.length), at: Date.now() - began }); if (timer && !result.timedOut) timer.refresh(); }
          else result.stdout += l + '\n';
        }
      });
      child.stderr.setEncoding('utf8').on('data', d => { result.stderr += d; });
      const timer = unit.timeout && setTimeout(() => { result.timedOut = true; child.kill(); }, unit.timeout);
      const settle = status => {
        clearTimeout(timer);
        result.stdout += pending;
        result.status = status;
        result.ms = Date.now() - began;
        result.stages = marks.map((m, i) => ({ name: m.name, ms: (i + 1 < marks.length ? marks[i + 1].at : result.ms) - m.at }));
        results[index] = result;
        resolve();
      };
      child.on('error', e => { result.error = e; if (child.pid === undefined) settle(null); });
      child.on('close', settle);
    }).then(start);
  }
  return Promise.all(Array.from({ length: Math.min(jobs, units.length) }, start)).then(() => results);
}

const seconds = ms => (ms / 1000).toFixed(1) + 's';
function report(unit, result, label = unit.name) {
  const failed = result.timedOut || result.status !== 0;
  const stages = failed && result.stages.length ? '; ran ' + seconds(result.ms) + ', stages: ' + result.stages.map(s => s.name + ' ' + seconds(s.ms)).join(', ') : '';
  const line = text => (result.stdout && !result.stdout.endsWith('\n') ? '\n' : '') + 'FAIL ' + label + ': ' + text + stages + '\n';
  if (result.timedOut) return line('timed out after ' + unit.timeout / 1000 + 's' + (result.stages.length ? ' in one stage' : ''));
  if (result.status !== 0 && !/^FAIL /m.test(result.stdout)) return line('exited ' + result.status + (result.error ? ' (' + result.error.message + ')' : ''));
  if (stages) return line('failed');
  return '';
}
module.exports = { runAll, report, stage, jobCount, JOBS_ENV, STAGE_LIMIT };
