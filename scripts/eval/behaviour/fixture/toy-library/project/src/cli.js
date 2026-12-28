#!/usr/bin/env node
'use strict';
const { join, leave, rejoin, member } = require('./commands/members');
const { lend, giveBack } = require('./commands/loans');
const { fee, receipt, owing } = require('./commands/fees');
const { takings } = require('./commands/takings');
const { nightly } = require('./commands/nightly');

const COMMANDS = {
  join: [join, '<name> <phone> <date>', 'add a member'],
  leave: [leave, '<member> <date>', 'record that a member left'],
  rejoin: [rejoin, '<member>', 'take a member back'],
  member: [member, '<member>', 'a member and their loans'],
  lend: [lend, '<member> <toy> <date>', 'lend a toy'],
  return: [giveBack, '<loan> <date>', 'take a toy back'],
  fee: [fee, '<loan> <date>', "a loan's late fee so far"],
  receipt: [receipt, '<loan>', 'the receipt for a late toy'],
  owing: [owing, '<date>', 'unpaid late fees, by member'],
  takings: [takings, '<month>', 'the late fees of a month'],
  nightly: [nightly, '<date>', "the night's work"],
};

const [name, ...args] = process.argv.slice(2);
const command = COMMANDS[name];
if (!command || args.length !== command[1].split(' ').length) {
  for (const [key, [, inputs, about]] of Object.entries(COMMANDS)) console.log(`${key} ${inputs}`.padEnd(32) + about);
  process.exitCode = 1;
} else {
  try {
    console.log(command[0](...args));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
