'use strict';
const store = require('./store.js');

const HOURLY = {kayak: 1200, canoe: 1800, rowing: 2500};
const MEMBER_PERCENT = 80;

/** Whether a club pays the member price, by the booking site's list. */
function isMember(club) {
  return Boolean(store.clubs()[club]?.member);
}

/** The price of a booking in cents. A started hour counts as a whole one. */
function price(booking) {
  const hours = Math.ceil((new Date(booking.end) - new Date(booking.start)) / 3600000);
  const full = hours * HOURLY[booking.boat];
  return isMember(booking.club) ? Math.round(full * MEMBER_PERCENT / 100) : full;
}

const euros = cents => (cents / 100).toFixed(2);

module.exports = {price, isMember, euros};
