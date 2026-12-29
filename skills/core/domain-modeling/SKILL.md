---
name: domain-modeling
description: Use when discussing codebase terminology, writing or editing a GLOSSARY.md, or recording or editing an ADR.
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/domain-modeling"
  opencode/autoinvoke: "true"
---

# Domain Modeling

Actively build and sharpen the project's domain model as you design. This is the *active* discipline: challenging terms, inventing edge-case scenarios, and writing down what the owner settles. (Merely *reading* `GLOSSARY.md` for vocabulary is not this skill: that's a one-line habit any skill can do. This skill is for when you're changing the model, not just consuming it.)

## File structure

Most repos have a single context:

```
/
├── GLOSSARY.md
├── docs/
│   └── adr/
│       ├── 0001-event-sourced-orders.md
│       └── 0002-postgres-for-write-model.md
└── src/
```

If a `GLOSSARY-MAP.md` exists at the root, the repo has multiple contexts. The map points to where each one lives:

```
/
├── GLOSSARY-MAP.md
├── docs/
│   └── adr/                          ← system-wide decisions
├── src/
│   ├── ordering/
│   │   ├── GLOSSARY.md
│   │   └── docs/adr/                 ← context-specific decisions
│   └── billing/
│       ├── GLOSSARY.md
│       └── docs/adr/
```

Create files lazily: only when you have something to write. If no `GLOSSARY.md` exists, create one with its first entry. If no `docs/adr/` exists, create it when the owner accepts the first ADR.

## During the session

### Challenge against the glossary

When the user uses a term that conflicts with the existing language in `GLOSSARY.md`, call it out immediately. "Your glossary defines 'cancellation' as X, but you seem to mean Y. Which is it?"

### Sharpen fuzzy language

When a word is vague or overloaded, ask which meaning the user has in mind. "You're saying 'account': do you mean the Customer or the User? Those are different things."

### Discuss concrete scenarios

When domain relationships are being discussed, stress-test them with specific scenarios. Invent scenarios that probe edge cases and force the user to be precise about the boundaries between concepts.

### Cross-reference with code

When the user states how something works, check whether the code agrees. If you find a contradiction, surface it: "Your code cancels entire Orders, but you just said partial cancellation is possible. Which is right?"

### Settle confused terms in GLOSSARY.md

A term earns an entry when it was confused: two words were used for one thing, one word was used for two, or the owner corrected how you read it.

The owner chooses every word: the term, a rename, what to avoid. Show the clash and ask. Once the owner has settled it, write it down right there, in the format of [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md). In an unattended run, a clash that is still open goes in your report and the glossary stays as it is.

When work the owner asked for makes a definition false, correct the definition and say so in your report. The term and its avoided words stay.

An entry says what the term means and holds no implementation details.

### Offer ADRs sparingly

An ADR records a decision the owner made that the code cannot show: a constraint from outside it, or an alternative the owner rejected. It is never your justification of what you built, and a known-worse shortcut is never an ADR.

Offer one only when all three are true:

1. **Hard to reverse**: the cost of changing your mind later is meaningful
2. **Surprising without context**: a future reader will wonder "why did they do it this way?"
3. **The result of a real trade-off**: the owner chose among genuine alternatives for specific reasons

Write it after the owner accepts that offer, in the format of [ADR-FORMAT.md](./ADR-FORMAT.md). In an unattended run it stays an offer.

An existing ADR stays word for word as it is, except to repair a broken link. A changed decision is a new ADR that supersedes the old one, offered the same way; once the owner accepts it, the old title gets its superseded mark and nothing else changes there.
