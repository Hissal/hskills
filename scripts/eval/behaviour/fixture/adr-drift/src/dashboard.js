'use strict';

// The line a customer sees beside a delivery.
function statusLine({ state, attempts }) {
  if (state === 'sent') return 'Delivered';
  if (state === 'dead') return 'Gave up after 5 attempts over an hour. You can resend it.';
  return attempts === 0 ? 'Waiting to be sent' : `Retrying (attempt ${attempts} of 5 failed)`;
}

module.exports = { statusLine };
