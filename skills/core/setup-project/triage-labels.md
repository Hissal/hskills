# Triage Labels

A missing field means the owning skill's default.

The skills speak in terms of five canonical triage roles, plus `agent-autofiled`, which marks an issue an agent filed with no person confirming it. Each role's label is its own name by default. This file maps a role to the actual label string used in this repo's issue tracker only where that differs; a role with no row uses the default.

| Role              | Label in our tracker | Meaning                                  |
| ----------------- | -------------------- | ---------------------------------------- |
| `needs-triage`    | `needs-triage`       | The owner needs to evaluate this issue   |
| `needs-info`      | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent` | `ready-for-agent`    | Nothing is left that only the owner can decide; an agent can take it |
| `ready-for-human` | `ready-for-human`    | Requires human implementation            |
| `wontfix`         | `wontfix`            | Will not be actioned                     |
| `agent-autofiled` | `agent-autofiled` | Filed by an agent; no person confirmed it before filing |
