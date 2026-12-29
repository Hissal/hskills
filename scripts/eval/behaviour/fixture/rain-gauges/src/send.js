'use strict';
const retry = require('retry');
const {toCounty} = require('./reading.js');

const WAITS = {retries: 4, factor: 2, minTimeout: 500};

function send(reading, post) {
  const operation = retry.operation(WAITS);
  const sent = new Promise((resolve, reject) => {
    operation.attempt(async tries => {
      try {
        const answer = await post(toCounty(reading));
        if (answer.status === 200) return resolve(tries);
        const error = new Error(`the county answered ${answer.status}`);
        if (answer.status !== 503 || !operation.retry(error)) reject(error);
      } catch (error) {
        reject(error);
      }
    });
  });
  return {sent, stop: () => operation.stop()};
}

module.exports = {send};
