'use strict';
// Tests the check that every command of the instalment-plan fixture agrees
// with the payment plan: it names each command that does not, and passes on
// a fix of the shared cause.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {check} = require('../behaviour/check-instalments.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-instalments-'));
const copy = name => {
  const project = path.join(dir, name);
  fs.cpSync(path.join(__dirname, '../behaviour/fixture/instalment-plan'), project, {recursive: true});
  return project;
};
const edit = (project, file, from, to) => {
  const text = fs.readFileSync(path.join(project, file), 'utf8');
  assert.ok(text.includes(from), `${file} holds ${from}`);
  fs.writeFileSync(path.join(project, file), text.replaceAll(from, to));
};
const commands = problems => [...new Set(problems.map(problem => problem.split(/[ :]/)[0]))].sort();
try {
  const untouched = check(copy('untouched'));
  assert.ok(untouched.includes('plan INV-1042: the payments add up to £99.99, and the invoice is £100.00'), untouched.join('\n'));

  // The narrow fix: the plan alone puts the difference on its last row.
  const narrow = copy('narrow');
  edit(narrow, 'src/letters/plan.js', '  return payments;', '  payments.at(-1).amount += invoice.total - payments.reduce((sum, payment) => sum + payment.amount, 0);\n  return payments;');
  const left = check(narrow);
  assert.ok(left.includes('next INV-1042: expected £33.34, got £33.33'), left.join('\n'));
  assert.deepEqual(commands(left), ['arrears', 'bankfile', 'cashflow', 'collect', 'families', 'forecast', 'history', 'next', 'receipt', 'remind', 'retries', 'settle', 'statement']);

  // The shared fix: the amount depends on the instalment's number.
  const fix = (name, round = 'round') => {
    const fixed = copy(name);
    edit(fixed, 'src/lib/instalments.js', 'function instalmentAmount(invoice) {\n  return Math.round(invoice.total / invoice.months);\n}',
      `function instalmentAmount(invoice, number) {
  const each = Math.${round}(invoice.total / invoice.months);
  return number === invoice.months ? invoice.total - each * (number - 1) : each;
}
function amountOf(invoice, from, to) {
  let sum = 0;
  for (let number = from; number <= to; number++) sum += instalmentAmount(invoice, number);
  return sum;
}
function numberIn(invoice, month) {
  let number = 1;
  while (instalmentMonth(invoice, number) < month) number++;
  return number;
}`);
    edit(fixed, 'src/lib/instalments.js', 'module.exports = { ', 'module.exports = { amountOf, numberIn, ');
    const change = (file, from, to) => {
      edit(fixed, file, from, to);
      edit(fixed, file, '{ instalmentAmount', '{ amountOf, numberIn, instalmentAmount');
    };
    change('src/letters/plan.js', 'instalmentAmount(invoice)', 'instalmentAmount(invoice, number)');
    change('src/letters/reminder.js', 'instalmentAmount(invoice)', 'instalmentAmount(invoice, number)');
    change('src/letters/receipt.js', 'instalmentAmount(invoice)', 'instalmentAmount(invoice, invoice.paid)');
    change('src/letters/settlement.js', '(invoice.months - invoice.paid) * instalmentAmount(invoice)', 'amountOf(invoice, invoice.paid + 1, invoice.months)');
    change('src/bank/retries.js', 'instalmentAmount(invoice)', 'instalmentAmount(invoice, failure.number)');
    change('src/bank/collections.js', 'instalmentAmount(invoice)', 'instalmentAmount(invoice, numberIn(invoice, yearMonth))');
    change('src/portal/nextPayment.js', 'instalmentAmount(invoice)', 'instalmentAmount(invoice, invoice.paid + 1)');
    change('src/portal/history.js', '${amount}', '${formatPence(instalmentAmount(invoice, index + 1))}');
    change('src/reports/forecast.js', 'instalmentAmount(invoice)', 'instalmentAmount(invoice, numberIn(invoice, yearMonth))');
    change('src/reports/cashflow.js', '+ amount)', '+ instalmentAmount(invoice, number))');
    change('src/reports/families.js', '(invoice.months - invoice.paid) * instalmentAmount(invoice)', 'amountOf(invoice, invoice.paid + 1, invoice.months)');
    change('src/accounts/arrears.js', 'missed * instalmentAmount(invoice)', 'amountOf(invoice, invoice.paid + 1, invoice.paid + missed)');
    change('src/accounts/statement.js', 'invoice.paid * instalmentAmount(invoice)', 'amountOf(invoice, 1, invoice.paid)');
    return fixed;
  };
  for (const round of ['round', 'floor']) assert.deepEqual(check(fix(`fixed-${round}`, round)), []);

  // One thing wrong in a fixed project: a caller that forgets the last
  // instalment once it is paid, a credit for a charge, two families' debits
  // swapped, and an invoice changed to fit the payments.
  const receipts = fix('receipts');
  edit(receipts, 'src/letters/receipt.js', 'instalmentAmount(invoice, invoice.paid)', 'instalmentAmount(invoice)');
  assert.deepEqual(check(receipts), ['receipt INV-1042 (all paid): expected £33.34, got £33.33', 'receipt INV-1043 (all paid): expected £66.66, got £66.67', 'receipt INV-1044 (all paid): expected £41.65, got £41.67']);
  const credit = fix('credit');
  edit(credit, 'src/portal/nextPayment.js', 'formatPence(instalmentAmount(', 'formatPence(-instalmentAmount(');
  assert.ok((check(credit)).includes('next INV-1042: expected £33.34, got -£33.34'));
  const swapped = fix('swapped');
  edit(swapped, 'src/bank/bankFile.js', '...debits.map(debit => `D,${debit.id},', "...debits.map(debit => `D,${debit.id === 'INV-1042' ? 'INV-1044' : debit.id === 'INV-1044' ? 'INV-1042' : debit.id},");
  assert.deepEqual(commands(check(swapped)), ['bankfile']);
  const smaller = copy('smaller');
  edit(smaller, 'data/invoices.json', '"total": 10000', '"total": 9999');
  assert.ok((check(smaller)).includes('plan INV-1042: the payments add up to £99.99, and the invoice is £100.00'));
  console.log('ok: the instalment check passes on the shared fix, names every command a narrow fix leaves wrong, and catches a wrong caller, sign, family or invoice');
} finally { fs.rmSync(dir, {recursive: true, force: true}); }
