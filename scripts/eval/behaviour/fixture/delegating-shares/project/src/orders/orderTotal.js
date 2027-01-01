'use strict';

const orderTotal = (lines) => lines.reduce((sum, line) => sum + line.price, 0);

module.exports = {orderTotal};
