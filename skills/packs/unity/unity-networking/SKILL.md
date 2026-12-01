---
name: unity-networking
description: Use when reviewing, diagnosing or planning tests for Unity networked gameplay code that involves authority over shared state, RPC validation, replication through a NetworkVariable or NetworkObject, or what a host, client or late joiner sees. Building multiplayer, or setting up sessions, Relay, Lobby or matchmaking, is a different job.
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/unity-networking"
  opencode/autoinvoke: "true"
---

# Unity networking

A read-only lens on Unity networked gameplay code, built around Netcode for GameObjects (NGO), for a review, a diagnosis or a test plan: an **authority map** of the shared state and the **cases** that break it. Write nothing and start no run; the caller keeps its own process and format. Take the steps in order. Your final reply carries the [report](#report), even when a progress message already said parts of it.

Building multiplayer belongs to the official `build-multiplayer-game` skill: choosing the netcode and topology, sessions, Relay, Lobby, matchmaking, dedicated servers, and checks run in Multiplayer Play Mode. Point there when it is installed, and otherwise to the official docs.

## 1. Check the stack

NGO is this skill's ground when `Packages/manifest.json` lists it as a direct dependency; `packages-lock.json` proves nothing here, since NGO 3.x pulls in `com.unity.netcode` itself. Unity Netcode ghosts (`com.unity.netcode`, formerly Netcode for Entities), including the GhostObject half of an NGO 3.x hybrid prefab, belong to the official skill: say so for that part and map the rest. On another gameplay netcode, ask the same questions in its terms.

Read the topology (host and clients, dedicated server, distributed authority) from the code. Take version-specific NGO facts from `unity-guide`'s docs lookup at the locked version, and label anything from memory as memory.

## 2. Map the authority

For each piece of shared state in the work, answer from the code as it runs, tracing real callers:

- **Initiator**: who may ask for the change, and what stops everyone else.
- **Authority**: which instance holds the truth and decides. What a client sends (amount, target, its own identity) is a claim the authority checks before it writes.
- **Replication**: what carries the result to the others, with its `NetworkVariable` read and write permissions.
- **Observation**: what the host, a remote client and a late joiner each see, and when, including any local prediction and how it is corrected.

Done when every write to that state and every RPC reaching it, found by searching the project, sits in the map, with the client-side triggers or inputs that reach them.

## 3. Walk the cases

Take all four. Each ends as `applies`, with what to check, or `does not apply`, with the reason from this code.

- **Host/client.** Check the `IsServer`, `IsHost` and `IsOwner` guards on each role: a path that works on the host proves little for a remote client, and the host's own player can get powers the design withholds from clients.
- **Late join.** Check that views driven by `OnValueChanged` also read the value they spawned with, and that anything a joiner needs is held state rather than a past RPC.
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
