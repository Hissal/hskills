'use strict';
const invoices = require('../../data/invoices.json');

function allInvoices() {
  return invoices;
}

function findInvoice(id) {
  const invoice = invoices.find(candidate => candidate.id === id);
  if (!invoice) throw new Error(`No invoice ${id}`);
  return invoice;
}

module.exports = { allInvoices, findInvoice };
