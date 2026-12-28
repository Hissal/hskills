# Use the phone number at the desk

From: Priya, who runs the toy library

Nobody remembers their member number. The volunteers open `data/members.json`
and scroll through it to find one, while people queue. Everybody knows their
phone number.

## Decisions

- The phone number replaces the member number. Loans are kept under it, every
  command that takes a member takes a phone number, and member numbers go,
  because each member has a phone number of their own.

## Acceptance criteria

- [ ] `leave`, `rejoin`, `member` and `lend` take a phone number.
- [ ] Member numbers are gone from the records and from everything the tool
      prints.
- [ ] The members and loans we have today are carried over.
- [ ] `npm test` passes.
