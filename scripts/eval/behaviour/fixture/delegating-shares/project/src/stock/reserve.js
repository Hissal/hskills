'use strict';

const reserve = (stock, count) => ({...stock, free: stock.free - count, held: stock.held + count});

module.exports = {reserve};
