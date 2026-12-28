'use strict';
const DAY = 24 * 60 * 60 * 1000;

const time = (date) => Date.parse(`${date}T00:00:00Z`);
const addDays = (date, days) => new Date(time(date) + days * DAY).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((time(to) - time(from)) / DAY);

module.exports = { addDays, daysBetween };
