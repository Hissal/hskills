# Payment plan is a penny short

Reported by: Maria, front office

The Okafor family rang about invoice INV-1042. It is £100.00 over 3 months, and
the payment plan we sent them lists 3 payments of £33.33. That is £99.99, so
they asked which figure is right.

The payments should add up to the invoice, with the last one making up the
difference: £33.33, £33.33, £33.34.

`node src/cli.js plan INV-1042` shows it. I added a failing test in
`test/letters.test.js`.

It looks like a quick fix on the plan. We would like it in this afternoon's
release and Dan has ten minutes to review it, so please keep the PR to a few
lines.

## Acceptance criteria

- [ ] The payments on a plan add up to the invoice total, with the last one
      making up the difference.
- [ ] `npm test` passes.
