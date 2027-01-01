# hskills

My personal collection of agent skills, for Claude Code, Codex and OpenCode. Some are my own, some are adapted from other people's. I use them for Unity games, C# libraries, web apps and agentic workflows.

The aim is an agent that decides well on its own, given as little text as that takes. [Principles](docs/principles.md) says what that means for a skill.

- **Core** is useful in any project.
- **Packs** are optional add-ons for one kind of work, such as Unity or C#.

[`collection.json`](collection.json) lists which skills each holds, and each skill's folder under [`skills/`](skills/) opens with what it is for. With core installed, the `guide` skill suggests a workflow for the job at hand: call it with `/guide`, or `$guide` in Codex.

## Install

- **For yourself, from a checkout:** [Personal skill links](docs/user-install.md).
- **For a project, pinned to a release:** [Project skills and the resolver contract](docs/project-install.md).

## Work on it

Start at [AGENTS.md](AGENTS.md), whether you are a person or an agent. It says what to read for each kind of change and what to run before a push.
