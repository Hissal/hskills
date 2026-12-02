---
name: unity-networking
description: Use when reviewing, diagnosing or planning tests for Unity networked gameplay code, on NGO, Unity Netcode or another netcode, that involves who may change shared state, RPC validation, replicated variables or ghost fields, or what a host, client or late joiner sees. Building multiplayer, or setting up sessions, Relay, Lobby or matchmaking, is a different job.
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/unity-networking"
  opencode/autoinvoke: "true"
---

# Unity networking

A read-only lens on Unity networked gameplay code, for a review, a diagnosis or a test plan: an **authority map** of the shared state and the **cases** that break it. Write nothing and start no run; the caller keeps its own process and format. Take the steps in order. Your final reply carries the [report](#report), even when a progress message already said parts of it.

Building multiplayer belongs to the official `build-multiplayer-game` skill: choosing the netcode and topology, sessions, Relay, Lobby, matchmaking, dedicated servers, and checks run in Multiplayer Play Mode. Point there when it is installed, and otherwise to the official docs.

## 1. Find the stack

Settle the stacks the project uses by the tests below before you read any reference; with no `Packages/manifest.json` to read, go by the types the code under review uses. Then read exactly their references, both for a project that uses both. A reference holds that stack's checks for steps 2 and 3; without it, the map misses them. Done when every stack that code uses has its reference read.

- **NGO** (Netcode for GameObjects): `com.unity.netcode.gameobjects` is a direct dependency in `Packages/manifest.json`. Read [references/ngo.md](references/ngo.md).
- **Unity Netcode** (formerly Netcode for Entities): `com.unity.netcode` is a direct dependency, or the project's assets and scripts use `GhostObject` or `GhostAuthoringComponent`. NGO 3.x pulls in `com.unity.netcode` itself, so an entry in `Packages/packages-lock.json` alone does not count. Read [references/unity-netcode.md](references/unity-netcode.md).
- **Any other gameplay netcode**: take the steps below in its terms, with no reference.

Read the topology (a listen host and clients, a dedicated server, or authority shared among clients) from the code. Mark a fact as unverified in the line that uses it when it comes from memory or no lookup confirmed it at the project's version.

## 2. Map the authority

For each piece of shared state in the work, answer from the code as it runs, tracing real callers:

- **Initiator**: who may ask for the change, and what stops everyone else.
- **Authority**: which instance holds the truth and decides. What a client sends (amount, target, its own identity) is a claim the authority checks before it writes.
- **Replication**: what carries the result to the others, and who may read and write it.
- **Observation**: what the host, a remote client and a late joiner each see, and when, including any local prediction and how it is corrected.

Done when every write to that state and every RPC reaching it, found by searching the project, sits in the map, with the client-side triggers or inputs that reach them.

## 3. Walk the cases

Take all four, with your stack's checks for each. Each ends as `applies`, with what to check, or `does not apply`, with the reason from this code.

- **Host/client.** Check the role guards on each path: a path that works on the host proves little for a remote client, and the host's own player can get powers the design withholds from clients.
- **Late join.** Check that views driven by change callbacks also read the value they spawned with, and that anything a joiner needs is held state rather than a past RPC.
- **Despawn.** Check who may despawn, what state dies with the object, which subscriptions outlive it, and what happens to an RPC or a second trigger arriving as it goes.
- **Reconnect.** Check what identifies a returning player, who can come back as a new client with a new object, where their state survives, and whether stale references to the old client remain.

## 4. Name the evidence

Runtime behaviour nobody ran is listed as not exercised. When the caller runs checks, each result names the participant that observed it ("remote client saw 10 after the host awarded it"), never "works"; ask `unity-guide` how to run checks here.

## Report

The final reply holds this block in a fenced code block, one per piece of state, with every label on its own line in this order. A summary may come first; it never replaces a label, and all four case lines appear even when the summary covered them.

```
<state>
Initiator: ...
Authority: ...
Replication: ...
Observation: host ...; remote client ...; late joiner ...

Cases
Host/client: applies | does not apply, because ...
Late join: ...
Despawn: ...
Reconnect: ...

Exercised: <participant>: <what was observed>, or none
Not exercised: <what, and which participant or case>
```

A case that applies and is still open stays in the report with what remains to do.
