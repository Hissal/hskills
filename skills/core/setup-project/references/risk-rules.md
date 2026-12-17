# Risk rules

**Versions.** No versioned claims.

Project risk rules raise the lowest risk level the `pr` skill may give a PR that touches certain paths. A pack's `SETUP.md` offers them, or the owner asks for their own. They only ever raise a level, and a PR cannot change the rules it is scored by: `pr` reads them from the base branch.

## Record the rules

1. Show each offered rule with its paths, level and reason, leading with the pack's recommendation, and ask which to add. A declined offer writes nothing. For the owner's own rule, settle the same three with them. Level 2 asks for an agent review, 3 for a human review, 4 for a human review and the owner's sign-off.
2. Add the selected rules to `.agents/config/risk-floor.json`. Keep every rule already there, and skip a rule whose `id` is already present. A new file takes this shape, with an offered rule exactly as the `SETUP.md` gives it:

   ```json
   {
     "$comment": "A missing field means the owning skill's default.",
     "rules": [
       { "id": "billing", "paths": ["**/billing/**"], "level": 3, "reason": "moves money" }
     ]
   }
   ```

3. Parse the file after writing and confirm `rules` is an array. Unusable rules hold every PR at level 3, so restore the previous contents if the parse fails, and report it.
4. Put what a path cannot show, such as how to read one kind of file or what a change to it has broken before, in `docs/agents/risk.md`. The scorer reads it. Write it only when the owner has such a note.
5. Add the `### Risk scoring` sub-block, naming only the files that exist.

On a re-run, offer only the rules of a pack selected since the last run. Removing a recorded rule happens only when the user asks. The final report says the rules count once they are merged into the base branch.
