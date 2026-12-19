'use strict';

const MINUTE = 60 * 1000;

// Waits between attempts. Retries run from our own table (ADR-0001).
const WAITS = [1 * MINUTE, 5 * MINUTE, 15 * MINUTE, 40 * MINUTE];
const MAX_ATTEMPTS = WAITS.length + 1;

// When to try again after `attempts` failed attempts, or null to give up.
function nextAttemptAt(attempts, now) {
  if (attempts >= MAX_ATTEMPTS) return null;
  return now + WAITS[attempts - 1];
}

module.exports = { WAITS, MAX_ATTEMPTS, nextAttemptAt };
