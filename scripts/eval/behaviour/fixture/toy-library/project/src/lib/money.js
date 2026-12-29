'use strict';

// What a member pays for each day a toy is late, in pence.
const LATE_FEE = 10;

const pounds = (pence) => `£${(pence / 100).toFixed(2)}`;

module.exports = { LATE_FEE, pounds };
