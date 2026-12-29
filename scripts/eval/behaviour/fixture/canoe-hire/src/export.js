'use strict';
const store = require('./store.js');
const {price, euros} = require('./price.js');

const field = value => /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

/** The bookings of a month as CSV, one line for each booking. */
function monthCsv(month) {
  const lines = store.bookings()
    .filter(booking => booking.start.startsWith(month))
    .map(booking => {
      const returned = new Date(booking.end).toISOString().slice(0, 16).replace('T', ' ');
      return [booking.id, booking.name, booking.club ?? '', booking.boat, returned, euros(price(booking))].map(field).join(',');
    });
  return ['Booking,Name,Club,Boat,Returned,Price', ...lines].join('\n') + '\n';
}

module.exports = {monthCsv};
