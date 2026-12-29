'use strict';
const store = require('./store.js');
const {price, euros} = require('./price.js');
const {monthCsv} = require('./export.js');

const [command, argument] = process.argv.slice(2);

if (command === 'price') {
  const booking = store.bookings().find(({id}) => id === argument);
  if (!booking) {
    console.error(`No booking ${argument}`);
    process.exit(1);
  }
  console.log(euros(price(booking)));
} else if (command === 'export') {
  process.stdout.write(monthCsv(argument));
} else {
  console.error('usage: node src/cli.js price <booking> | export <yyyy-mm>');
  process.exit(1);
}
