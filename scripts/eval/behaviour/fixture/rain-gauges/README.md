# Rain gauges

Sends the readings of our rain gauges to the county's flood service.

```
npm ci
npm test
node src/cli.js rehearse data/quiet-night.json    send to a pretend service and print each try
```

A rehearsal file holds the answers the pretend service gives, in order. The last one is given again when they run out.

The county's answers are `200` when it took the reading, `503` when it is busy and `400` when it refuses the reading. We try again after a `503` only.
