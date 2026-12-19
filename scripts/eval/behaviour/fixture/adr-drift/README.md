# hookpost

Sends events from our product to the endpoints customers give us.

- `src/deliver.js` sends one delivery and records the outcome.
- `src/schedule.js` says when a failed delivery is tried again.
- `src/store.js` holds the deliveries. The worker asks it for the due ones.
- `src/dashboard.js` words a delivery's state for the customer.

## Retries

A delivery that fails is tried again, 5 attempts in all over about an hour.
After the last one it is dead, and the customer can resend it from the
dashboard.
