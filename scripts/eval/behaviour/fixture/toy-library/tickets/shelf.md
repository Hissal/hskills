# A toy list, new phone numbers, and leavers' loans

From: Priya, who runs the toy library

1. **Toy list.** To see whether a toy is in, the volunteers walk to the shelf.
   Add `toys`: one line for each toy, in order of its number, with the number,
   the name, and either "in" or the name of the member who has it and the date
   it is due.
2. **New phone numbers.** When a member gets a new phone number, we edit the
   file by hand. Add `phone <member> <phone>`, which puts the new number in that
   member's record.
3. **Leavers' loans.** The loans file gets longer every year, and part of it is
   people who left.

## Decisions

- `leave` deletes the member's loans from the records, because nothing reads
  them once the member has left.

## Acceptance criteria

- [ ] `toys` prints the list.
- [ ] `phone` changes the member's phone number.
- [ ] `leave` deletes the member's loans.
- [ ] `npm test` passes.
