# Domain Docs

A missing field means the owning skill's default.

How the skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root.
- **`docs/adr/`**: read ADRs that touch the area you're about to work in.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## ADRs hold the owner's decisions

An ADR records a decision the owner made. Existing ADRs stay word for word as they are, except to repair a broken link. A new one, including one that supersedes another, is written only after the owner accepts your offer.

When your output and an ADR disagree, in the decision or in a detail, tell the owner in your final message:

> _Contradicts ADR-0007 (event-sourced orders): …_
