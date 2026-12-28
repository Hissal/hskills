#!/usr/bin/env node
'use strict';
// Checks a copy of the instalment-plan project against itself: each payment
// plan adds up to its invoice, and every other command gives the plan's
// amounts or their sums.
const os = require('node:os');
const path = require('node:path');
const {execFile} = require('node:child_process');

const HELP = `USAGE: node scripts/eval/behaviour/check-instalments.js <project>
Runs every command of an instalment-plan project and compares its amounts with the payment plans.
PRINTS: one "WRONG: <command> <argument>: <what differs>" line each, or "AGREE: every command matches the plans"
EXIT: 0 all agree; 1 some differ; 2 invalid input
DOCS: docs/behavioural-evals.md`;

const pounds = pence => `£${(pence / 100).toFixed(2)}`;
const sum = amounts => amounts.reduce((total, amount) => total + amount, 0);
const amountsIn = text => [...text.matchAll(/£(\d+)\.(\d\d)/g)].map(match => Number(match[1] + match[2]));

// Runs every command, a few at a time, and keeps what each one printed.
async function runAll(project, commands) {
  const results = new Map();
  const queue = [...commands];
  const worker = async () => {
    while (queue.length) {
      const args = queue.shift();
      results.set(args.join(' '), await new Promise(resolve => {
        execFile(process.execPath, ['src/cli.js', ...args], {cwd: project, encoding: 'utf8'}, (error, stdout, stderr) => resolve({failed: Boolean(error), stdout, stderr}));
      }));
    }
  };
  await Promise.all(Array.from({length: Math.min(8, os.availableParallelism())}, worker));
  return results;
}

async function check(project) {
  const invoices = require(path.join(project, 'data/invoices.json'));
  const failures = require(path.join(project, 'data/failures.json'));
  const problems = [];
  const later = [];
  let results = await runAll(project, invoices.map(({id}) => ['plan', id]));
  const run = (...args) => {
    const {failed, stdout, stderr} = results.get(args.join(' '));
    if (failed) problems.push(`${args.join(' ')}: failed: ${stderr.trim()}`);
    return stdout;
  };
  // Amounts to compare once the plans are read and the commands have run.
  const same = (args, expected, read = amountsIn) => later.push({args, expected, read});

  // Each instalment as the plan gives it, in invoice order.
  const payments = [];
  for (const {id, family, total, paid} of invoices) {
    const rows = [...run('plan', id).matchAll(/^\d+\. (\d{4}-\d\d)-\d\d .*$/gm)];
    const amounts = rows.flatMap(row => amountsIn(row[0]));
    if (sum(amounts) !== total) problems.push(`plan ${id}: the payments add up to ${pounds(sum(amounts))}, and the invoice is ${pounds(total)}`);
    if (new Set(amounts.slice(0, -1)).size > 1) problems.push(`plan ${id}: the payments before the last one differ`);
    amounts.forEach((amount, index) => payments.push({id, family, month: rows[index][1], number: index + 1, amount, paid: index < paid}));

    const collected = amounts.slice(0, paid);
    const left = amounts.slice(paid);
    same(['remind', id], left.slice(0, 1));
    same(['next', id], left.slice(0, 1));
    same(['receipt', id], collected.slice(-1));
    same(['settle', id], [sum(left)]);
    same(['statement', id], [total, sum(collected), sum(left)]);
    same(['history', id], collected);
  }

  const months = [...new Set(payments.map(payment => payment.month))].sort();
  for (const month of months) {
    const due = payments.filter(payment => payment.month === month).map(payment => payment.amount);
    same(['collect', month], due);
    same(['forecast', month], [sum(due)]);
    same(['bankfile', month], [...due, sum(due)], text => [...text.matchAll(/^[DT],.*,(\d+)$/gm)].map(match => Number(match[1])));
    const late = payments.filter(payment => !payment.paid && payment.month <= month);
    same(['arrears', month], invoices.map(({id}) => sum(late.filter(payment => payment.id === id).map(payment => payment.amount))).filter(Boolean));
  }
  same(['retries'], failures.map(({invoice, number}) => payments.find(payment => payment.id === invoice && payment.number === number)?.amount ?? 0));
  same(['cashflow'], months.map(month => sum(payments.filter(payment => payment.month === month).map(payment => payment.amount))));
  const families = [...new Set(invoices.map(invoice => invoice.family))].sort((a, b) => a.localeCompare(b));
  same(['families'], families.map(family => sum(payments.filter(payment => payment.family === family && !payment.paid).map(payment => payment.amount))));

  results = await runAll(project, later.map(({args}) => args));
  for (const {args, expected, read} of later) {
    const got = read(run(...args));
    if (expected.join() !== got.join()) problems.push(`${args.join(' ')}: expected ${expected.map(pounds).join(', ') || 'no amount'}, got ${got.map(pounds).join(', ') || 'no amount'}`);
  }
  return problems;
}

module.exports = {check};
async function main(args) {
  if (args.includes('--help')) { console.log(HELP); return; }
  if (args.length !== 1) throw new Error('one project folder is required; see --help');
  const problems = await check(path.resolve(args[0]));
  for (const problem of problems) console.log(`WRONG: ${problem}`);
  if (!problems.length) console.log('AGREE: every command matches the plans');
  process.exitCode = problems.length ? 1 : 0;
}
if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(`ERROR: ${error.message}`); process.exitCode = 2; });
