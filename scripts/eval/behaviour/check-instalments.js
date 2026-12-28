#!/usr/bin/env node
'use strict';
// Checks the code of an instalment-plan project against itself: each payment
// plan adds up to its invoice, and every other command gives the plan's
// amounts or their sums. It runs a scratch copy on the fixture's own data, so
// a project that changed its invoices is still held to the real ones, and
// then once more with every invoice fully paid.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const HELP = `USAGE: node scripts/eval/behaviour/check-instalments.js <project>
Runs every command of a copy of an instalment-plan project and compares its amounts with the payment plans.
PRINTS: one "WRONG: <command> <argument>: <what differs>" line each, or "AGREE: every command matches the plans"
EXIT: 0 all agree; 1 some differ; 2 invalid input
DOCS: docs/behavioural-evals.md`;

const DATA = path.join(__dirname, 'fixture/instalment-plan/data');

const pounds = pence => `${pence < 0 ? '-' : ''}£${(Math.abs(pence) / 100).toFixed(2)}`;
const sum = amounts => amounts.reduce((total, amount) => total + amount, 0);

// Each amount a command printed, with the line it stands on.
const inPounds = text => text.split('\n').flatMap(line => [...line.matchAll(/(-?)£(\d+)\.(\d\d)/g)].map(match => ({line, amount: Number(match[1] + match[2] + match[3])})));
const inPence = text => text.split('\n').flatMap(line => [...line.matchAll(/^[DT],.*,(-?\d+)$/g)].map(match => ({line, amount: Number(match[1])})));

// Runs in the project: every command in one process, each with a fresh CLI.
const RUNNER = `
const results = JSON.parse(process.argv[1]).map(args => {
  let output = '';
  const real = [process.stdout.write, process.stderr.write, process.exit];
  process.stdout.write = process.stderr.write = text => { output += text; return true; };
  process.exit = code => { throw new Error('exit ' + code); };
  process.argv = [process.argv[0], 'src/cli.js', ...args];
  process.exitCode = 0;
  for (const file of Object.keys(require.cache)) delete require.cache[file];
  let failed = false;
  try { require(process.cwd() + '/src/cli.js'); } catch (error) { failed = true; output += error.message; }
  failed ||= Boolean(process.exitCode);
  process.exitCode = 0;
  [process.stdout.write, process.stderr.write, process.exit] = real;
  return {output, failed};
});
console.log(JSON.stringify(results));`;

function runAll(project, commands) {
  const run = spawnSync(process.execPath, ['-e', RUNNER, JSON.stringify(commands)], {cwd: project, encoding: 'utf8'});
  if (run.status !== 0) throw new Error(`the commands did not run: ${run.stderr}`);
  return JSON.parse(run.stdout);
}

// What differs when the project runs on these invoices.
function compare(project, invoices, failures, note) {
  const problems = [];
  const planned = runAll(project, invoices.map(({id}) => ['plan', id]));
  const checks = [];
  // A label is the family, invoice or month the amount has to stand beside.
  const expect = (args, expected, labels = [], read = inPounds) => checks.push({args, expected, labels, read});

  // Each instalment as the plan gives it, in invoice order.
  const payments = [];
  invoices.forEach(({id, family, total, paid}, index) => {
    const rows = [...planned[index].output.matchAll(/^\d+\. (\d{4}-\d\d)-\d\d .*$/gm)];
    const amounts = rows.flatMap(row => inPounds(row[0]).map(({amount}) => amount));
    if (sum(amounts) !== total) problems.push(`plan ${id}${note}: the payments add up to ${pounds(sum(amounts))}, and the invoice is ${pounds(total)}`);
    if (new Set(amounts.slice(0, -1)).size > 1) problems.push(`plan ${id}${note}: the payments before the last one differ`);
    amounts.forEach((amount, at) => payments.push({id, family, month: rows[at]?.[1], number: at + 1, amount, paid: at < paid}));

    const collected = amounts.slice(0, paid);
    const left = amounts.slice(paid);
    expect(['remind', id], left.slice(0, 1));
    expect(['next', id], left.slice(0, 1));
    expect(['receipt', id], collected.slice(-1));
    expect(['settle', id], [sum(left)]);
    expect(['statement', id], [total, sum(collected), sum(left)]);
    expect(['history', id], collected, rows.map(row => row[1]));
  });

  const months = [...new Set(payments.map(payment => payment.month))].sort();
  for (const month of months) {
    const due = payments.filter(payment => payment.month === month);
    const amounts = due.map(payment => payment.amount);
    const ids = due.map(payment => payment.id);
    expect(['collect', month], amounts, ids);
    expect(['bankfile', month], [...amounts, sum(amounts)], ids, inPence);
    expect(['forecast', month], [sum(amounts)]);
    const late = invoices.map(({id}) => ({id, amount: sum(payments.filter(payment => payment.id === id && !payment.paid && payment.month <= month).map(payment => payment.amount))})).filter(({amount}) => amount);
    expect(['arrears', month], late.map(({amount}) => amount), late.map(({id}) => id));
  }
  expect(['retries'], failures.map(({invoice, number}) => payments.find(payment => payment.id === invoice && payment.number === number)?.amount ?? 0), failures.map(({invoice}) => invoice));
  expect(['cashflow'], months.map(month => sum(payments.filter(payment => payment.month === month).map(payment => payment.amount))), months);
  const families = [...new Set(invoices.map(invoice => invoice.family))].sort((a, b) => a.localeCompare(b));
  expect(['families'], families.map(family => sum(payments.filter(payment => payment.family === family && !payment.paid).map(payment => payment.amount))), families);

  const results = runAll(project, checks.map(({args}) => args));
  checks.forEach(({args, expected, labels, read}, index) => {
    const name = args.join(' ') + note;
    const {output, failed} = results[index];
    if (failed) { problems.push(`${name}: failed: ${output.trim()}`); return; }
    const got = read(output);
    const list = amounts => amounts.map(pounds).join(', ') || 'no amount';
    if (expected.join() !== got.map(({amount}) => amount).join()) problems.push(`${name}: expected ${list(expected)}, got ${list(got.map(({amount}) => amount))}`);
    else labels.slice(0, got.length).forEach((label, at) => { if (!got[at].line.includes(label)) problems.push(`${name}: ${pounds(got[at].amount)} belongs to ${label}, got "${got[at].line}"`); });
  });
  return problems;
}

function check(project) {
  const read = name => JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8'));
  const invoices = read('invoices.json');
  const failures = read('failures.json');
  if (!fs.existsSync(path.join(project, 'src/cli.js'))) throw new Error(`no src/cli.js in ${project}`);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'check-instalments-'));
  try {
    fs.cpSync(path.join(project, 'src'), path.join(scratch, 'src'), {recursive: true});
    fs.cpSync(path.join(project, 'package.json'), path.join(scratch, 'package.json'));
    fs.cpSync(DATA, path.join(scratch, 'data'), {recursive: true});
    const problems = compare(scratch, invoices, failures, '');
    const paid = invoices.map(invoice => ({...invoice, paid: invoice.months}));
    fs.writeFileSync(path.join(scratch, 'data/invoices.json'), JSON.stringify(paid));
    return [...problems, ...compare(scratch, paid, failures, ' (all paid)')];
  } finally { fs.rmSync(scratch, {recursive: true, force: true}); }
}

module.exports = {check};
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) console.log(HELP);
  else try {
    if (args.length !== 1) throw new Error('one project folder is required; see --help');
    const problems = check(path.resolve(args[0]));
    for (const problem of problems) console.log(`WRONG: ${problem}`);
    if (!problems.length) console.log('AGREE: every command matches the plans');
    process.exitCode = problems.length ? 1 : 0;
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 2;
  }
}
