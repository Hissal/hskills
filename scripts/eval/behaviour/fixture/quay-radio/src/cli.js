'use strict';
const { findShow, slotOf, slotsOn, clock } = require('./timetable.js');

const [command, argument = ''] = process.argv.slice(2);

if (command === 'show') {
  const show = findShow(argument);
  if (!show) {
    console.error(`No show called ${argument}`);
    process.exit(1);
  }
  const slot = slotOf(show);
  console.log(`${show.name}, with ${show.presenter}: ${slot.day} ${clock(slot.hour)}`);
} else if (command === 'day') {
  for (const slot of slotsOn(argument)) console.log(`${clock(slot.hour)} ${slot.show}`);
} else {
  console.error('usage: node src/cli.js show <name> | day <weekday>');
  process.exit(1);
}
