# fieldlog

Inspectors record findings on a tablet, often with no signal. The tablet syncs
with the customer's own fieldlog server when it is back online, and the server
exports the findings as a report.

- `src/findings.js` holds a customer's findings.
- `src/report.js` turns them into a report.
