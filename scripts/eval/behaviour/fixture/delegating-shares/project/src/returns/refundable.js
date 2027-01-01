'use strict';

const refundable = (order, today) => today - order.delivered <= 30;

module.exports = {refundable};
