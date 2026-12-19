'use strict';
const { allInvoices, findInvoice } = require('./store/invoices');
const { allFailures } = require('./store/failures');
const { formatPence } = require('./lib/money');
const { planLetter } = require('./letters/plan');
const { reminderLetter } = require('./letters/reminder');
const { receiptLetter } = require('./letters/receipt');
const { settlementLetter } = require('./letters/settlement');
const { collectionRun } = require('./bank/collections');
const { bankFile } = require('./bank/bankFile');
const { retryRun } = require('./bank/retries');
const { renderStatement } = require('./accounts/statement');
const { arrears } = require('./accounts/arrears');
const { expectedIncome } = require('./reports/forecast');
const { cashflow } = require('./reports/cashflow');
const { outstandingByFamily } = require('./reports/families');
const { nextPayment } = require('./portal/nextPayment');
const { paymentHistory } = require('./portal/history');

const table = rows => rows.map(row => Object.values({ ...row, amount: formatPence(row.amount) }).join('  ')).join('\n');

const commands = {
  plan: { takes: 'invoice', run: id => planLetter(findInvoice(id)) },
  remind: { takes: 'invoice', run: id => reminderLetter(findInvoice(id)) },
  receipt: { takes: 'invoice', run: id => receiptLetter(findInvoice(id)) },
  settle: { takes: 'invoice', run: id => settlementLetter(findInvoice(id)) },
  collect: { takes: 'yyyy-mm', run: month => table(collectionRun(allInvoices(), month)) },
  bankfile: { takes: 'yyyy-mm', run: month => bankFile(allInvoices(), month) },
  retries: { run: () => table(retryRun(allInvoices(), allFailures())) },
  statement: { takes: 'invoice', run: id => renderStatement(findInvoice(id)) },
  arrears: { takes: 'yyyy-mm', run: month => table(arrears(allInvoices(), month)) },
  forecast: { takes: 'yyyy-mm', run: month => formatPence(expectedIncome(allInvoices(), month)) },
  cashflow: { run: () => table(cashflow(allInvoices())) },
  families: { run: () => table(outstandingByFamily(allInvoices())) },
  next: { takes: 'invoice', run: id => nextPayment(findInvoice(id)) },
  history: { takes: 'invoice', run: id => paymentHistory(findInvoice(id)) },
};

const [name, argument] = process.argv.slice(2);
const command = Object.hasOwn(commands, name || '') ? commands[name] : null;
if (!command || (command.takes && !argument)) {
  console.error('Usage: node src/cli.js <command>');
  for (const [each, { takes }] of Object.entries(commands)) console.error(`  ${each}${takes ? ` <${takes}>` : ''}`);
  process.exitCode = 1;
} else {
  try {
    console.log(command.run(argument));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
