'use strict';
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const exec = (command, args, options) => {
  const run = spawnSync(command, args, {encoding: 'utf8', maxBuffer: 1 << 28, timeout: 600000, ...options});
  return {...run, output: `${run.stdout || ''}${run.stderr || ''}`};
};
const emptyHome = work => ({...process.env, HOME: fs.mkdtempSync(path.join(work, 'home-'))});
const ENTITIES = {lt: '<', gt: '>', quot: '"', apos: "'", amp: '&'};
const unescape = text => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|quot|apos|amp));/gi, (_, hex, number, name) => name ? ENTITIES[name] : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(number)));

function build({tree, config, work}) {
  const packages = exec('sh', ['-c', "find . -name '*.csproj' -o -name '*.props' -not -path '*/obj/*' | sort | xargs cat | sha1sum"], {cwd: tree}).stdout;
  const stamp = path.join(work, 'restored');
  const restored = fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === packages;
  const run = exec('dotnet', ['build', config.project, '-v', 'q', '-nodeReuse:false', ...(restored ? ['--no-restore'] : [])], {cwd: tree});
  if (run.status === 0) fs.writeFileSync(stamp, packages);
  return run;
}

function nunit({tree, config, work}) {
  const built = build({tree, config, work});
  if (built.status !== 0) return {broken: [...built.output.matchAll(/^\s*(\/[^\s(]+)\(\d+,\d+\): error/gm)].map(match => path.relative(tree, match[1])), output: built.output};
  const results = path.join(work, 'results');
  fs.rmSync(results, {recursive: true, force: true});
  const bin = path.join(tree, config.project, 'bin/Debug');
  const program = fs.readdirSync(bin).map(framework => path.join(bin, framework, `${path.basename(config.project)}.dll`)).find(file => fs.existsSync(file));
  const run = exec('dotnet', [program, '--results-directory', results, '--report-trx', '--report-trx-filename', 'r.trx'], {cwd: tree});
  const trx = path.join(results, 'r.trx');
  if (!fs.existsSync(trx)) return {broken: [], output: run.output};
  const xml = fs.readFileSync(trx, 'utf8');
  const classes = new Map([...xml.matchAll(/<UnitTest [^>]*?id="([^"]+)"[\s\S]*?<TestMethod [^>]*?className="([^"]+)"/g)].map(match => [match[1], match[2].split(',')[0]]));
  const tests = new Map();
  for (const [, attributes, body = ''] of xml.matchAll(/<UnitTestResult ([^>]*?)(?:\/>|>([\s\S]*?)<\/UnitTestResult>)/g)) {
    const get = key => unescape(attributes.match(new RegExp(`${key}="([^"]*)"`))?.[1] || '');
    const message = unescape(body.match(/<Message>([\s\S]*?)<\/Message>/)?.[1] || '').trim();
    const thrown = /^(?:[\w.]+Exception|TearDown|SetUp|OneTime)\b.*?:/.test(message);
    const status = get('outcome') === 'Passed' ? 'pass' : get('outcome') === 'NotExecuted' ? 'skip' : thrown ? 'error' : 'fail';
    const name = get('testName');
    const label = `${classes.get(get('testId')) || ''}.${name.includes('(') ? name : name.split('.').pop()}`;
    let id = label;
    for (let n = 2; tests.has(id); n++) id = `${label}#${n}`;
    tests.set(id, {status, message: message.slice(0, 400)});
  }
  return {tests};
}

const python = script => ({tree, config, work}) => {
  const out = path.join(work, 'results.json');
  fs.rmSync(out, {force: true});
  const run = exec('python3', ['-B', path.join(__dirname, script), out], {cwd: path.join(tree, config.cwd || '.'), env: emptyHome(work)});
  if (!fs.existsSync(out)) return {broken: [], output: run.output};
  return {tests: new Map(Object.entries(JSON.parse(fs.readFileSync(out, 'utf8'))))};
};

function scripts(context) {
  const {tree, work} = context;
  const {tests = new Map()} = python('unittest-json.py')(context);
  const found = fs.readdirSync(tree, {recursive: true}).filter(file => !/(?:^|\/)node_modules\//.test(file) && /\.(?:test|spec)\.[cm]?js$|(?:^|\/)tests?\/[^/]*\.[cm]?js$/.test(file)).map(file => path.join(tree, file));
  if (!found.length) return {tests};
  const run = exec('node', ['--test', '--test-reporter', path.join(__dirname, 'node-reporter.js'), ...found], {cwd: tree, env: emptyHome(work)});
  for (const line of run.stdout.split('\n').filter(text => text.startsWith('{"id"'))) { const {id, ...result} = JSON.parse(line); tests.set(id, result); }
  return {tests};
}

module.exports = {exec, runners: {nunit, scripts, pytest: python('pytest-json.py')}};
