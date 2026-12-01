# Unity Netcode checks

Unity Netcode (`com.unity.netcode`) checks for the authority map and the four cases: ghost code in GhostObject or direct ECS authoring, the `GhostObject` half of an NGO 3.x hybrid prefab included. Each adds to the general question in `SKILL.md` it sits under; take every check the code in the work reaches.

**Versions.** Checked against `com.unity.netcode` 7.2.0 by reading its `Documentation~` manual and `Runtime/` source, and the hybrid check against NGO 3.2.1's manual. Nothing here was compiled or run. A sentence marked *(source)* rests on the source alone; the rest is also in the manual.

## Knowledge

These checks cover only what the official `build-multiplayer-game` skill leaves out. When it is installed, read the rest from its references as knowledge only: its workflow writes files and runs Multiplayer Play Mode, and this skill does neither.

| Official reference | Read for |
|---|---|
| `syncing-gameplay.md`, and *Single-world details* in `architecture.md`, which it links | Writers, input, prediction and replay, RPCs, references across despawn, and the single-world host |
| `ghost-authoring.md` | GhostObject or direct ECS |
| `netcode-for-entities.md` | Direct ECS ghosts |
| `netcode-lifecycle.md`, *GameObject-layer rules* and *Join, drop, leave, and rejoin* | When ghost state may be read and written, and the reconnect case |

Without it, look each fact up in the Unity Netcode manual through `unity-guide`'s docs lookup, at the version in `Packages/packages-lock.json`.

## Authority map

- **Initiator.** A `ClientToServer` RPC method runs on the server's copy of the ghost it was called on, with no sender: any client can call it on any ghost it has, and the body cannot tell who called *(source)*. `Ghost.OwnerNetworkId` there names the ghost's owner, not the caller. A custom message handled by its own `Handle` method carries no sender either. The server learns the sender only by polling `Netcode.RPC.Query` with a `Connection`, or on direct ECS from `ReceiveRpcCommandRequest.SourceConnection`.
- **Authority.** A client's write to a ghost field never reaches the server. On a predicted ghost it lasts only if the server makes the same write from the same input in `PredictionUpdate`; a write on a path the server skips, such as `Update`, a client-only trigger or UI handler, is replaced by the server's value at the next snapshot. On an interpolated ghost the client write still lands locally until the next snapshot, with only an assertion in the Editor and development builds *(source)*.
- **Replication.** A field or component not sent to a client is never written there: `FieldConfig.SendData = false`, or on direct ECS `[GhostComponent]`'s `SendTypeOptimization`, `OwnerSendType` or `PrefabType`. That client keeps its prefab value or its own last write, and a view on it reads stale data.

## Host/client

- A role branch inside `PredictionUpdate` runs different code on the server and the predicting client, so the client predicts what the server never does and is corrected at each snapshot.

## Late join

- `GhostField<T>` has no change callback *(source)*, so a view stays current only by reading the field; one refreshed only when an RPC or local event fires shows what it last read. `OnGhostSpawn` can run before the behaviour's `Awake`, so it sees nothing `Awake` or `Start` set.

## Despawn

- Only the server removes a ghost for everyone, by destroying it or calling `Despawn`. A client's `Destroy` of a replicated ghost is neither stopped nor logged: it runs `OnGhostDespawn` and removes that client's copy only *(source)*.
- A ghost RPC method whose target ghost has despawned on the receiving side is dropped without a log, so its body never runs *(source)*. Anything the caller did first outside ghost state, such as a local effect or counter, stays done.

## Reconnect

- The server hands a freed `NetworkId` to the next connection, so a returning player may get a different one and a newcomer may get theirs *(source)*. A ghost is not despawned when its owner disconnects unless the code does it *(source)*, so a ghost left with the old owner ID belongs to whoever gets that ID next, to every check that matches owners by ID.

## Hybrid prefab (NGO 3.x)

- NGO leaves the `GhostObject`'s ghost mode alone, and it spawns interpolated by default: its `GhostBehaviour` prediction runs on clients only when the prefab's `DefaultGhostMode` is a predicted mode. A `NetworkTransform` on the prefab stops syncing, so an owner-authoritative one no longer lets the owner move it.
