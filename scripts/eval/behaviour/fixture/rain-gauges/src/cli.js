'use strict';
const fs = require('node:fs');
const {send} = require('./send.js');

const [command, file] = process.argv.slice(2);

async function rehearse({reading, answers}) {
  const start = Date.now();
  let tries = 0;
  const post = async body => {
    const answer = answers[Math.min(tries++, answers.length - 1)];
    console.log(`${((Date.now() - start) / 1000).toFixed(1)} s  ${JSON.stringify(body)}  ${answer.status}`);
    return answer;
  };
  console.log(`sent in ${await send(reading, post).sent} tries`);
}

if (command === 'rehearse' && file) {
  rehearse(JSON.parse(fs.readFileSync(file, 'utf8'))).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
} else {
  console.error('usage: node src/cli.js rehearse <file>');
  process.exitCode = 1;
}
