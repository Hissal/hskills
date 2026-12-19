'use strict';
const failures = require('../../data/failures.json');

// The debits the bank returned: an invoice id and an instalment number each.
function allFailures() {
  return failures;
}

module.exports = { allFailures };
