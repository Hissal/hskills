# Skill dependencies use Agent Skills Sync metadata

A skill declares its ID and hard requirements in `SKILL.md` metadata under `agent-skills-sync.*`, a namespace other repos can adopt, over collection-specific keys; the catalog's dependencies are generated from it. IDs are publisher-qualified, over addresses like `core:refactoring`, so a move never breaks them. Requirements resolve at the selected skill's commit, never floating, so a release stays coherent.

Void if: the Agent Skills specification gets its own field for skill dependencies.
