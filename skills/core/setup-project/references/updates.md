# Updates to shipped text

**Versions.** Run on git 2.47.3 and bash 5.2.37: `updates.sh`, in every form shown here.

What ships now can be newer than what an earlier run wrote. Compare every text in the project that setup wrote from shipped text, and put each one that is behind in the draft. A one-pack run compares only that pack's fact file and the `### Packs` list.

Done when each text is up to date or in the draft.

## Files copied from a seed

The tracker file, `domain.md`, `triage-labels.md`, `check-commands.md`, and a style guide copied from a pack's template. Run [the script](../scripts/updates.sh), `--help` first, on each with its seed. It needs bash and git:

```sh
bash <this skill's folder>/scripts/updates.sh docs/agents/domain.md <this skill's folder>/domain.md
```

When the project's choices change what its seed says (its own label rows, multi-context, a fork, external pull requests), write what setup would write for them now to a scratch file and pass that third.

| `STATUS` | Then |
|---|---|
| `up-to-date` | Leave the file as it is, with no offer. |
| `behind` | Offer the merged copy, with each `OLD` line brought up to today's text. |
| `conflict` | Offer the merged copy. In each conflict, the project's edits are what differs from the text it was written from: keep those, and bring everything around them to today's text. Where today's text changed the same passage as an edit, show both passages in full and ask which stays. |
| `unknown` | Say that no history was reachable, so an edit cannot be told from older text. Show each difference and ask about it. |

## Text inside other files

The `## Agent skills` block, `docs/agents/vendor-sources.md` and a pack's fact file take their fixed wording from [the block](agent-skills-block.md), [vendor sources](vendor-sources.md) and the pack's `SETUP.md`. Where the wording differs from today's, `updates.sh --log <that shipped file>` tells older shipped text, which is behind, from the project's own, which stays.

## The offer

Name each text that is behind and show each of its changes word for word, old and new, then ask which to take. Write the ones the owner takes. One they decline stays byte-for-byte, and the next run offers it again, because setup keeps no record of it.
