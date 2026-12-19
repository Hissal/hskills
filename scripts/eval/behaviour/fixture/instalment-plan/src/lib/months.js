'use strict';

// Months are yyyy-mm strings, so they compare in order.
function addMonths(yearMonth, count) {
  const [year, month] = yearMonth.split('-').map(Number);
  const index = year * 12 + (month - 1) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

module.exports = { addMonths };
