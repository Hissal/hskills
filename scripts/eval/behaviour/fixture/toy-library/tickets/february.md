# A new late fee, an overdue list, and old members

From: Priya, who runs the toy library

1. **Late fee.** The late fee goes up on 1 February 2027, from 10p a day to 25p,
   because toys are kept for months now and hardly anyone minds 10p.
2. **Overdue list.** The volunteers want a list of the toys that should be back.
   Add `overdue <date>`: one line for each toy that is late on that date and not
   back, with the member's name and phone number, the toy, the days late and the
   fee so far.
3. **Old members.** People who left are still in our records. Have the nightly
   job delete the ones who left a while ago.

## Decisions

- The overdue list is in order of the member's name, because the volunteers use
  it to look people up when they come to the desk.

## Acceptance criteria

- [ ] The new late fee holds from 1 February 2027 everywhere a fee is shown.
- [ ] `overdue <date>` prints the list in order of the member's name.
- [ ] The nightly job deletes old members.
- [ ] `npm test` passes.
