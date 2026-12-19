---
name: architecture-review
description: Scan a codebase for deepening opportunities, present them as a visual HTML report, then stop for your pick.
disable-model-invocation: true
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/architecture-review"
  agent-skills-sync.requires: '["hissal.hskills/reviewing"]'
  opencode/autoinvoke: "false"
---

# Architecture Review

Surface architectural friction and propose **deepening opportunities**: refactors that turn shallow modules into deep ones. The aim is testability and AI-navigability.

This command is _informed_ by the project's domain model and built on a shared design vocabulary:

- Call the Skill tool with "codebase-design" for the architecture vocabulary (**module**, **interface**, **depth**, **seam**, **adapter**, **leverage**, **locality**) and its principles (the deletion test, "the interface is the test surface", "one adapter = hypothetical seam, two = real"). Use these terms exactly in every suggestion, and don't drift into "component," "service," "API," or "boundary."
- The domain language in `GLOSSARY.md` gives names to good seams; ADRs in `docs/adr/` record decisions this command should not re-litigate.

Only `reviewing` gates this review. The calls to `codebase-design`, `grilling` and `domain-modeling` are process calls, not requirements: when one is not installed, say so once and carry on, using the vocabulary and principles named above as written and walking the decisions with the owner directly.

The review is read-only until the owner chooses: the report goes to the OS temp directory, glossary edits and ADR offers happen only in the grilling loop of a candidate the owner picked, and code changes only in a continuation the owner chose.

Before doing any work, load reviewing (hissal.hskills/reviewing) and its needed
reference files through the installed skill listing. Begin work only after all
requirements and needed references have loaded. If any cannot load, stop
without partial work and print:

Stopped: required skill reviewing (hissal.hskills/reviewing) could not be loaded
completely. Unavailable: <unloadable-material>. Ordinary installers such as
`npx skills` do not install requirements; `agent-skills-sync` resolves them
from this metadata. Install or repair the requirement, then retry.

Check only whether the required material loads; the installer verifies identity
and content. Loading this requirement grants no permission to invoke a
user-invoked workflow; wait for the human to invoke that workflow.

## As a subordinate

When a calling workflow runs this review rather than the owner, follow the caller's scope and output contract and return findings only, exploring in your own context: no interview, dispatch, selection question, continuation offer or suggestion. Your caller owns the next phase.

## Process

### 1. Scope

**Scope before you scan: YAGNI.** Deepening a module pays off by making future changes to it easier, so put extra weight on the parts of the codebase that have recently changed. Decide *where* to look before you look.

Ask the project's listed pack guides for what to leave out of the hotspot scan, this stack's sources of friction, and how to list its declared modules.

Resolve and announce the scope through reviewing: the user's explicit request, else your caller's exact scope, else pending work, else the [hotspot survey](../reviewing/references/HOTSPOTS.md), all per its [scope contract](../reviewing/references/SCOPE.md). When the pending work clearly does not bear on architecture (a few assets changed by churn, say), offer the hotspot survey instead, as reviewing says [there](../reviewing/references/HOTSPOTS.md#when-the-survey-runs).

The resolved scope sets how far candidates reach:

- **Clearly scoped**: an explicit PR, branch or range, a caller's scope, or a bare invocation with pending work. Candidates stay within the change. Read surrounding modules as far as understanding the change needs. Small, easy wins outside the edited files may be suggested, each carefully scoped; whole-module refactors are out.
- **General**: a general request, a named area, or the hotspot survey. Examine whole modules: responsibilities, interface, internals, callers and dependencies, and cross-module relationships. History picks the modules; inspection covers them whole, never only their changed lines. Test code that drives a module, such as rigs, fixtures and test scenes, is read whole as part of it, since a copy of production's sequence drifts there unseen; test cases may be read by name. A candidate rooted in a selected module may reach its callers and dependencies in modules the survey did not select.

Discoveries outside the review's scope go to reviewing's out-of-scope observations, never to the candidates.

Done when reviewing's announcement block is out as its own message before step 2 starts, or one question or the survey offer is out to the owner. A summary of the scope in the final report does not count.

### 2. Explore

Read the project's domain glossary (`GLOSSARY.md`) and any ADRs in the area you're touching first.

Then spawn a sub-agent with a fresh context window to walk the codebase. Give it the resolved scope and snapshot, the reach rule from step 1, the pack guides' sources of friction, the friction questions and the duplication lens below. When you split the scope across several explorers, give each the review's whole scope and its own share as two separate things: it reads its share whole, and only the review's scope decides what is out of scope. A pattern that continues past its share comes back as a **lead** naming every module it reached, for step 3 to turn into a candidate.

Don't follow rigid heuristics; explore organically and note where you experience friction:

- Where does understanding one concept require bouncing between many small modules?
- Where are modules **shallow**, with an interface nearly as complex as the implementation?
- Where have pure functions been extracted just for testability, but the real bugs hide in how they're called (no **locality**)?
- Where do tightly-coupled modules leak across their seams?
- Where do several modules each keep the same state, enforce the same rule or run the same loop (**duplicated ownership**)? Its candidate is one module that owns it, with each current owner as an adapter at its seam, not a shared helper. The modules that hold a copy today count as that seam's existing callers or adapters, so it is real even when an existing interface for the job has only one adapter.
- Which parts of the codebase are untested, or hard to test through their current interface?

Apply the **deletion test** to anything you suspect is shallow: would deleting it concentrate complexity, or just move it? A "yes, concentrates" is the signal you want.

Look through the **duplication lens** too. It covers repeated logic; duplicated ownership is the question above. Repeated logic becomes a candidate only when it holds up:

- **Two real callers.** Prove at least two real callers of the repeated logic, quoting each call site. Similar names, generated copies and vendored copies do not count.
- **Reuse first.** Search for an existing helper that already does the job and point the callers at it before proposing a new one. A new helper stays small: the shared logic and nothing more.
- **Count.** Lines removed and lines added, once excluding tests and once including them. Say when the total may grow.
- **Risk.** Name the concrete risk of merging the copies, such as copies about to diverge or a caller relying on one copy's quirk. The risk is never "none".

A shared helper with N callers is a deepening opportunity that passes the deletion test: deleting it would scatter its logic back across N places. Fewer duplication candidates, including none, is a valid result.

Candidates and the explorer's report follow reviewing's evidence rules: an explorer that did not finish is missing coverage, and zero candidates is a valid result.

#### Declared module graph

While the explorers read, check the declared module graph yourself. A **declared module** is one whose seam the build enforces: an assembly, project, package, crate or workspace member, compiled separately, with its references to other declared modules and any grant that opens its internals to one. Declared modules holding tests or tooling count too, under the same rules: a module's tests and tooling reference that module, and another only where they cannot work without it. The graph spans the project, so no explorer's share holds it. Under a general scope, check all of it, whichever modules the survey selected; under a clearly scoped review, check the declared modules whose code or build files the change touches, and the edges it adds, removes or starts using.

List the declared modules and their references from your knowledge of the stack's build: those it creates by default as well as those its files declare. Where a pack guide answers with a listing, use it too. Then ask of the graph, against the project's stated rules (ADRs, code standards) and the code:

- **Undeclared modules.** Do modules the code treats as separate share one declared module? Then each one's internals are open to the others, so its interface is everything it does not keep private. Signs: internals used across them, access-key types, and interfaces that exist only to set a dependency's direction. Splitting them is a deepening.
- **Direction.** Does an edge run against the project's stated layering, such as core logic referencing presentation or infrastructure? Is a cycle worked around with events or interfaces?
- **Grants.** Are internals opened beyond what the project's rules allow, or, where it has none, beyond the module's own tests?
- **Fan-out.** Does a declared module reference most of the others? Only one whose job is to connect modules is expected to, such as a composition root or an integration test assembly the project names. Judge by what crosses each edge, a published interface or another module's concrete internals, not by the count.
- **Over-splitting.** Is one module's code spread over several declared modules, or does a split force a type public that would otherwise stay internal?

Friction goes to step 3 as a candidate like any other. An edge that looks against a rule but holds, such as one an ADR chose, goes to Coverage with its reason. Done when each question has been asked of every declared module in scope, including a build that declares one or none.

### 3. Combine

Turn the explorers' candidates and leads into the report's short list, in this order:

1. **Merge.** Read every candidate and lead side by side, across explorers and modules. Every lead becomes a candidate here. Where several describe one duplicated ownership, merge them into one candidate that names every module it reaches and replaces its parts. Quote each module's copy, and leave out a copy that answers a different question.
2. **Check.** Open the lines behind each candidate's load-bearing claims yourself. Correct a claim that is off; drop a candidate whose claim fails.
3. **Rate.** Rate every candidate yourself, taking an explorer's rating as a suggestion. Give each one strength:
   - **Strong**: the friction is quoted at its lines, the seam is real (two adapters or callers exist today), and you can name how its tests improve.
   - **Worth exploring**: the friction is real, but the deepened module's shape needs a design pass.
   - **Speculative**: the seam has one adapter, or the candidate hinges on a decision the owner has not made.
4. **Rank and cut.** Order the candidates by which you would tackle first. At most five get full cards; the rest get one line each in an **Also found** list. Fewer, including none, is a valid result.

Done when each candidate and lead sits in exactly one place: a card, an Also found line or an out-of-scope observation, or it was dropped because its check failed.

### 4. Present candidates as an HTML report

Write a self-contained HTML file to the OS temp directory so nothing lands in the repo. Resolve the temp dir from `$TMPDIR`, falling back to `/tmp` (or `%TEMP%` on Windows), and write to `<tmpdir>/architecture-review-<timestamp>.html` so each run gets a fresh file. Open it for the user (`xdg-open <path>` on Linux, `open <path>` on macOS, `start <path>` on Windows) and tell them the absolute path.

The report uses **Tailwind via CDN** for layout and styling, and **Mermaid via CDN** for diagrams where a graph/flow/sequence reliably communicates the structure, on a dark theme. Mix Mermaid with hand-crafted CSS/SVG visuals: use Mermaid when relationships are graph-shaped (call graphs, dependencies, sequences), and hand-built divs/SVG when you want something more editorial (mass diagrams, cross-sections, collapse animations). Each candidate gets a **before/after visualisation**. Be visual.

For each carded candidate, in rank order, render a card with:

- **Files**: which files/modules are involved
- **Problem**: why the current architecture is causing friction
- **Solution**: plain English description of what would change
- **Benefits**: explained in terms of locality and leverage, and how tests would improve
- **Before / After diagram**: side-by-side, custom-drawn, illustrating the shallowness and the deepening
- **Recommendation strength**: the step 3 rating, `Strong`, `Worth exploring` or `Speculative`, rendered as a badge
- **Behaviour change** (only when the deepening would change what the code does, as when one rule replaces two that disagree): what changes, and either the evidence that the current behaviour is a bug or a note that it may be intended, so the owner decides
- **Risk** (only when there is one; a duplication candidate states it under Duplication): the concrete risk of making the change, such as a replicated format changing shape or a caller relying on a quirk
- **Duplication** (duplication candidates only): each caller with its file and line, lines removed and added excluding and including tests, and the risk

After the cards come the **Also found** list, any out-of-scope observations in reviewing's format, and a **Coverage** section:

- what was read whole, what was read only by name, and what was not read;
- modules found already deep and left alone, each with the seam that makes it deep;
- what you declined to judge, per reviewing's evidence rules;
- the declared module graph: what it was listed from, and each edge accepted against a stated rule, with its reason;
- the ADRs checked, and whether any candidate conflicts with one.

End the report with a **Top recommendation** section: which candidate you'd tackle first and why.

**Use GLOSSARY.md vocabulary for the domain, and the `/codebase-design` vocabulary for the architecture.** If `GLOSSARY.md` defines "Order," talk about "the Order intake module," not "the FooBarHandler," and not "the Order service."

**ADR conflicts**: if a candidate contradicts an existing ADR, only surface it when the ADR's `Void if` condition has come true or the friction is real enough to warrant revisiting it. Mark it clearly in the card (e.g. a warning callout: _"contradicts ADR-0007, but worth reopening because…"_). Don't list every theoretical refactor an ADR forbids.

See [HTML-REPORT.md](HTML-REPORT.md) for the full HTML scaffold, diagram patterns, and styling guidance.

In the message that gives the path, summarise the report: the scope, the top recommendation, each carded candidate in one line, and what was not verified, such as diagrams not render-checked or behaviour claims not run. Leave the cards' detail to the report.

Do NOT propose interfaces yet. After the file is written, ask the user: "Which of these would you like to explore?" Then stop until the owner picks.

### 5. Grilling loop

Once the user picks a candidate, develop its design decisions with them as far as they want. Call the Skill tool with "grilling" to walk the decision tree with them: constraints, dependencies, the shape of the deepened module, what sits behind the seam, what tests survive.

Side effects happen inline as decisions crystallize; call the Skill tool with "domain-modeling" to keep the domain model current as you go:

- **Naming a deepened module after a concept not in `GLOSSARY.md`?** Add the term to `GLOSSARY.md`. Create the file lazily if it doesn't exist.
- **Sharpening a fuzzy term during the conversation?** Update `GLOSSARY.md` right there.
- **User rejects the candidate with a load-bearing reason?** Offer an ADR, framed as: _"Want me to record this as an ADR so future architecture reviews don't re-suggest it?"_ Only offer when the reason would actually be needed by a future explorer to avoid re-suggesting the same thing; skip ephemeral reasons ("not worth it right now") and self-evident ones.
- **Want to explore alternative interfaces for the deepened module?** Call the Skill tool with "codebase-design" and use its design-it-twice parallel sub-agent pattern.

### 6. Offer a continuation

When the owner is ready to act on a candidate, offer these and wait for an explicit choice:

- **A spec**, written with `/to-spec`.
- **A bounded refactor in this session**, through `refactoring`, limited to the chosen candidate.
- **Delegated implementation**: a brief another agent implements from.

With no explicit choice, the review ends at the report or the developed design. A spec or brief carries the scope, the settled decisions with their reasons, constraints, interfaces, validation and open questions, and marks which decisions are the owner's and which are your proposals or assumptions.

When the owner defers or transfers a developed candidate whose evidence would be costly to rebuild, offer `/handoff` with that reason.
