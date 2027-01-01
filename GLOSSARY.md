# hskills

A personal collection of agent skills and the machinery around them, gathered and adapted from many sources, sized to one owner's work across Unity, C# libraries, web apps and agentic workflows. Every skill in the collection lives in this repo.

## Which part it is

**Core**:
The universal skills of the collection: the ones everything else builds on, useful whatever the project. Usually installed at user scope, though nothing requires it.

**Pack**:
An optional add-on to core: a named list of skills, installed separately so that taking core never brings it along. A project takes the whole list or picks single skills from it.

**Experimental pack**:
The optional pack for experimental skills being tried before a decision to adopt them into core or another pack.
_Avoid_: in-progress pack

**Address**:
A piece's position in the collection, spoken as the part it belongs to and how it reaches the agent, e.g. "core user-invoked" or "Unity pack model-invoked".

## Finding the right skill

**Expensive workflow**:
A skill expected to use a lot of tokens, typically because it spawns subagents or is built to run across sessions.

**Guide**:
An entry skill that answers "where do I go for this?". It points to the knowledge or the workflow that fits, and never runs a workflow.
_Avoid_: router, hub

**Core guide**:
The user-invoked guide to core's workflows: what a user asks for the next step. It is not where an agent looks up knowledge for its current job.

## Delegating and handing over work

**Dispatch brief**:
The standalone instructions an orchestrator gives an agent it starts: everything that agent sees of the task. Distinct from a work brief, which hands work to a later session or person.
_Avoid_: prompt

**Work brief**:
A self-contained handoff of a piece of work for a future session or teammate, including its current state, requested outcome and unresolved questions. It can describe investigated work or new work without requiring a completed diagnosis or design.

**Return**:
What a dispatched agent hands back when it ends: one checkable state (done, blocked, or needs more scope), the evidence behind it, and each ruling it took, in the shape its dispatch brief asked for.
_Avoid_: report, result, output

**Ruling**:
A choice an agent lists so that the owner can overturn it: an open decision it settled, a departure from the cause or fix its brief named, or an owner decision it followed while preferring another. It is the agent's; what the owner settles is an owner decision.
_Avoid_: assumption, decision

## Building the collection

**Hard requirement**:
Another skill that must be available for a skill to work. A suggestion or optional route is not one.
_Avoid_: hard dependency, hard edge

**Source**:
An external repository the collection may borrow skills, ideas or mechanisms from.
_Avoid_: upstream

**The fork**:
`Hissal/mattpocock-skills-unity`, the Unity edition of Matt Pocock's skills, now archived. The Unity pack drew on its text; core skills derived from Matt Pocock's come from `mattpocock/skills`, not from it.

**Vendor skill**:
A skill the maker of a framework, service or tool publishes for its own product.
_Avoid_: official skill, baseline

## What a project states

**Project configuration**:
Facts a project states about itself for skills to read, such as its tracker, label names, where files live, commands to run and what needs approval. It lives in the project, never inside an installed skill.

**Pack list**:
A project's list of the pack guides it uses, each with its domain in a few words. It is part of project configuration, not a list of the skills that are installed.

**Style guide**:
The one set of written coding-style guidance a project picks: a pack's light default, the owner's full kit, or the project's own. It lives in the project.

## Command guard

**Human-required**:
A guard decision that reserves approval authority to the human. Model reflection and automatic approval by a harness do not count as human consent.
