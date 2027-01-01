'use strict';

const lateFee = (days, rate) => Math.max(0, days - 14) * rate;

module.exports = {lateFee};
