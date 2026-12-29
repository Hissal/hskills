# Canoe hire

The desk tool of a canoe hire on the river. Prices are in cents in the data and in euros on screen.

```
node src/cli.js price B-01         what one booking costs
node src/cli.js export 2027-05     a month's bookings as CSV, for the accountant
npm test
```

`data/clubs.json` is written every night by our booking site. `data/bookings.json` is written by the desk.
