'use strict';

function formatPence(pence) {
  const sign = pence < 0 ? '-' : '';
  const value = Math.abs(pence);
  return `${sign}£${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')}`;
}

module.exports = { formatPence };
