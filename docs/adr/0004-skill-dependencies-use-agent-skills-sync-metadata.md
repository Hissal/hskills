# Skill dependencies use Agent Skills Sync metadata

A skill declares its ID and hard requirements in `SKILL.md` metadata under `agent-skills-sync.*`, a namespace other repos can adopt, over collection-specific keys; the catalog's dependencies come from it. IDs are publisher-qualified, over addresses like `core:refactoring`, so moves never break them. Requirements in this repo resolve at the selected skill's commit, never floating, so releases stay coherent.

Void if: the Agent Skills specification gains fields for skill IDs and dependencies.
