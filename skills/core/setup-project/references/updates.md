# Updates to shipped text

**Versions.** Run on git 2.47.3 and bash 5.2.37: `updates.sh`, in every form shown here.

What ships now can be newer than what an earlier run wrote. Compare every text in the project that setup wrote from shipped text, and put each one that is behind in the draft. A one-pack run compares only that pack's fact file and the `### Packs` list.

Done when each text is up to date or in the draft.

[The script](../scripts/updates.sh) does the comparing, with bash, git and awk. Run it with `--help` first.

## Files copied from a seed

The tracker file, `domain.md`, `triage-labels.md`, `check-commands.md`, and a style guide copied from a pack's template. Compare each with its seed. For the code comment rule in any other guide, copy its section to a scratch file, compare that with [code-comments.md](../code-comments.md), and write an accepted update back over that section alone.

```sh
bash <this skill's folder>/scripts/updates.sh docs/agents/domain.md <this skill's folder>/domain.md
```

When the project's choices change what its seed says (its own label rows, multi-context, a fork, external pull requests), write what setup would write for them now to a scratch file and pass that third.

| `STATUS` | Then |
|---|---|
| `up-to-date` | Leave the file as it is, with no offer. |
| `behind` | Offer the merged copy, with each `OLD` line brought up to today's text. |
| `conflict` | Offer the merged copy. For each conflict show the project's passage and the shipped one, both in full, and ask which stays. A shipped paragraph in it about something else than the project's passage comes in either way: say so. |
| `unknown` | Say that no history was reachable, so an edit cannot be told from older text. Show each difference and ask about it. |

## Text inside other files

The `## Agent skills` block, `docs/agents/vendor-sources.md` and a pack's fact file take their fixed wording from [the block](agent-skills-block.md), [vendor sources](vendor-sources.md) and the pack's `SETUP.md`, and a published library's paragraph in the code comment rule takes it from [style guide choice](style-guide-choice.md). For each one the project has, always run `updates.sh --log <that shipped file>`: it prints every change to the shipped text. Wording from before a change, or without a sentence that one added, is behind. The project's own wording stays.

## The offer

Name each text that is behind and show each of its changes word for word, old and new, then ask which to take. Write the ones the owner takes. One they decline stays byte-for-byte, and the next run offers it again, because setup keeps no record of it.
