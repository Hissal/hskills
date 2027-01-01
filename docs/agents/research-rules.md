# Research notes

Read this before you write, update or remove a note in `research/`.

A note earns its place on `main` by holding evidence that live text rests on and does not carry itself: a doc, skill, hook or script states a fact, and whoever maintains it needs to see how we know. Findings that only feed a decision go on the issue or pull request that makes it.

## Writing one

- **Say when and on what, near the top**: the date you read or ran it, and the version of everything it describes. Name the question it answers.
- **Keep apart** what a source states, what you saw happen, and what you conclude. Reading source code or docs does not show how an installed version behaves.
- **Say what you did not test**, and on which platforms.
- **Link each claim** to its primary source, next to the claim. Link a file in another repository at its full commit SHA. A hosted page has no version, so its read date is its pin.
- **Leave out proposals once they are settled.** The live text holds the decision, and an old proposal beside it reads like a rule.
- **Keep private things out**: project names, machine names, personal paths, account details.
- **Summarise raw transcripts** in the note instead of committing them.

Add the note to the [index](../../research/README.md) in the same pull request, with what it answers and what rests on it. The live text says the fact itself and points to the note only for the evidence.

## Removing one

Remove a note in the pull request that takes away the last thing resting on it: the text was rewritten from newer evidence, the feature is gone, or the live text now says everything its maintainers need. Take its row out of the index, and search the whole repository for its file name, since not every mention is a link.

Where a reader still needs the old evidence, link the file at a commit that had it. Otherwise git history is enough.
