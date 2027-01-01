# Core extension points

Read this when you design a pack, or when a core skill should ask the packs for something. A core skill that needs stack knowledge names the need in its own text and asks the pack guides the project lists. The rules for asking and answering are in [Extension points](../skill-format.md#extension-points) and [Pack skills](../skill-format.md#pack-skills); [ADR 0003](../adr/0003-core-reaches-packs-through-the-pack-list.md) holds the decision.

## Finding the needs

The skills are the list. This prints every place core asks, with the need in the skill's own words:

```sh
grep -rniE "ask .*pack guide" skills/core --include='*.md'
```

`guide` shows up too: it asks a pack guide for its workflows, which is no need.

## Answering one

- **Use the core skill's own phrase** for the need in the pack guide's table, so an agent that states the need finds the row.
- **Answer only where the pack knows something the core process would miss.** A need nobody answers takes no placeholder row; the core skill carries on without it.
- **One piece of knowledge may answer several needs.** `verifying` and `hillclimb` both ask for measuring performance, for instance.

Apart from these needs, `setup-project` reads a selected pack's `SETUP.md`.

## Work only a pack has

A pack's own knowledge or workflow with no core counterpart stays in the pack. It needs no extension point in core to exist.
