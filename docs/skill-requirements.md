# Skill requirements

For a skill that cannot do its work without another skill. Requirements live in skill metadata by [ADR 0004](adr/0004-skill-dependencies-use-agent-skills-sync-metadata.md).

## Declaring one

```yaml
metadata:
  agent-skills-sync.requires: '["hissal.hskills/knowledge"]'
```

The value is a JSON array of skill IDs inside a YAML string. Leave the key out when there are none.

- Declare only knowledge the skill cannot work without. An optional pack lookup, a suggestion, related reading or a call to another process is no requirement.
- A requirement gives no permission to start a user-invoked workflow: that still takes the human's own call.
- Every ID belongs to a skill in this repository, and no chain of requirements comes back to its start. A core skill requires only core skills, and a pack skill only core skills and those of its own pack, because core and each pack ship as separate plugins.
- Name a file of the required skill with a relative Markdown link into that skill's folder, so the check sees when that file is moved or renamed. This holds in the references too. When the skill's whole folder moves, the check misses it: search for the old path and fix each link. The link only names the file: at run time the agent gets it by loading the skill.

## Hard requirements at runtime

Ordinary installers do not install requirements, so the skill itself stops when one is missing. Put the block below in the body of `SKILL.md`, before its work steps. The `requirement-body-id` rule fails when the body leaves out a required ID.

A reference that does not load is a partial install, and stops the skill as a missing skill does.

### Shared stop template

Fill in `<bare-callable-name>`, without a plugin prefix, and `<required-id>`. Repeat the requirement line and the message for each requirement. Leave `<unloadable-material>` as it is: the agent fills in what failed to load.

```md
Before doing any work, load <bare-callable-name> (<required-id>) and its needed
reference files through the installed skill listing. Begin work only after all
requirements and needed references have loaded. If any cannot load, stop
without partial work and print:

Stopped: required skill <bare-callable-name> (<required-id>) could not be loaded
completely. Unavailable: <unloadable-material>. Ordinary installers such as
`npx skills` do not install requirements; `agent-skills-sync` resolves them
from this metadata. Install or repair the requirement, then retry.

Check only whether the required material loads; the installer verifies identity
and content. Loading this requirement grants no permission to invoke a
user-invoked workflow; wait for the human to invoke that workflow.
```
