# Unity Netcode checks

Unity Netcode (`com.unity.netcode`) checks for the authority map and the four cases: ghost code in GhostObject or direct ECS authoring, the `GhostObject` half of an NGO 3.x hybrid prefab included. Each adds to the general question in `SKILL.md` it sits under; take every check the code in the work reaches.

**Versions.** Checked against `com.unity.netcode` 7.2.0 by reading its `Documentation~` manual and `Runtime/` source, and the hybrid check against NGO 3.2.1's manual; every API name here was found in the source that declares it. Nothing here was compiled or run. A sentence marked *(source)* rests on the source alone; the rest is also in the manual.

## Knowledge

These checks cover only what the official `build-multiplayer-game` skill leaves out. When it is installed, read the rest from its references as knowledge only, taking what the code in the work touches: `syncing-gameplay.md` and the sections it links, `ghost-authoring.md`, `netcode-for-entities.md` for direct ECS ghosts, and the *GameObject-layer rules* and *Join, drop, leave, and rejoin* sections of `netcode-lifecycle.md`. Its workflow writes files and runs Multiplayer Play Mode, and this skill does neither. Where it and this file disagree, this file holds for 7.2.0; at another version, look the fact up.

Without it, look each fact up in the Unity Netcode manual through `unity-guide`'s docs lookup, at the version in `Packages/packages-lock.json`.

## Authority map

- **Initiator.** A `ClientToServer` RPC method on a `GhostBehaviour` runs on the server's copy of the ghost it was called on, with no sender: any client can call it on any ghost it has, and the body cannot tell who called *(source)*. `Ghost.OwnerNetworkId` there names the ghost's owner, not the caller. A static RPC method, or a custom message handled by its own `Handle` method, carries no sender either. The server learns the sender only by polling `Netcode.RPC.Query` with a `Connection`, or on direct ECS from `ReceiveRpcCommandRequest.SourceConnection`.
- **Authority.** A client's write to a ghost field never reaches the server. On that client it shows until a snapshot for the ghost overwrites it, and for good when none does, as on a static ghost the server leaves unchanged or a field that is not sent. On an interpolated ghost the write still happens, flagged only by an assertion in the Editor and development builds *(source)*.
- **Replication.** A field or component not sent to a client is never written there: `FieldConfig.SendData = false`, or on direct ECS `[GhostComponent]`'s `SendTypeOptimization` or `OwnerSendType`. That client keeps its prefab value or its own last write, and a view on it reads stale data. A `PrefabType` that leaves out the client's prefab removes the component there altogether, so code that looks it up finds nothing.

## Host/client

- A role branch inside `PredictionUpdate` that gives the server and the predicting client different results for the same input makes the client mispredict, and each snapshot for that ghost corrects it again.

## Late join

- `GhostField<T>` has no change callback *(source)*: a view stays current only by reading the field. `OnGhostSpawn` can run before the behaviour's `Awake`, so it sees nothing `Awake` or `Start` set.

## Despawn

- Only the server removes a ghost for everyone, by destroying it, or by `Despawn` on a ghost spawned with `DelaySpawning`. A client's `Destroy` of a replicated ghost is neither stopped nor logged: it runs `OnGhostDespawn` and removes that client's copy only *(source)*.
- A ghost RPC method whose target ghost has despawned on the receiving side is dropped without a log, so its body never runs *(source)*. Anything the caller did first outside ghost state, such as a local effect or counter, stays done.

## Reconnect

- The server reuses freed `NetworkId`s for new connections, so a returning player may get a different one and a newcomer may get theirs *(source)*. A ghost is not despawned when its owner disconnects unless the code does it *(source)*, so a ghost left with the old owner ID belongs to whoever gets that ID next, to every check that matches owners by ID.

## Hybrid prefab (NGO 3.x)

- NGO leaves the `GhostObject`'s ghost mode alone, and it spawns interpolated by default: its `GhostBehaviour` prediction runs on a client only while the ghost is predicted there, from spawn when `DefaultGhostMode` is a predicted mode, or after a runtime switch. A `NetworkTransform` on the prefab no longer syncs, since the ghost carries the transform.
