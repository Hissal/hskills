'use strict';
const fs = require('node:fs');
const path = require('node:path');

function parse(args, {single = [], repeated = [], flags = []}) {
  const options = Object.fromEntries(repeated.map(name => [name, []]));
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) { rest.push(args[i]); continue; }
    const name = args[i].slice(2);
    if (flags.includes(name)) { options[name] = true; continue; }
    if (![...single, ...repeated].includes(name)) throw new Error(`unknown option ${args[i]}; see --help`);
    const value = args[++i];
    if (!value) throw new Error(`--${name} needs a value`);
    if (repeated.includes(name)) options[name].push(value);
    else options[name] = value;
  }
  return {options, rest};
}

function need(options, ...names) {
  for (const name of names) if (!options[name]) throw new Error(`--${name} is required; see --help`);
}

function pairs(values, option) {
  return values.map(value => {
    const at = value.indexOf('=');
    if (at < 1 || at === value.length - 1) throw new Error(`--${option} takes <name>=<folder>`);
    return [value.slice(0, at), path.resolve(value.slice(at + 1))];
  });
}

function caseFolder(library, name) {
  const folder = path.resolve(library, name || '');
  if (!name || !fs.existsSync(path.join(folder, 'case.json'))) throw new Error(`no case.json in ${folder}; name a case of the library`);
  return folder;
}

const readJson = (...file) => JSON.parse(fs.readFileSync(path.join(...file), 'utf8'));

function main(help, run) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { console.log(help); return; }
  Promise.resolve().then(() => run(args)).catch(error => { console.error(`ERROR: ${error.message}`); process.exitCode = 2; });
}

module.exports = {parse, need, pairs, caseFolder, readJson, main};
