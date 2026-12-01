# NGO checks

Netcode for GameObjects checks for the authority map and the four cases, the `NetworkObject` half of an NGO 3.x hybrid prefab included. Each adds to the general question in `SKILL.md` it sits under; take every check the code in the work reaches.

**Versions.** Checked against `com.unity.netcode.gameobjects` 2.14.0 and 3.2.1 by reading each package's `Documentation~` manual and its `Runtime/` and `Editor/CodeGen/` source. Nothing here was compiled or run. A sentence marked *(source)* rests on the source alone; the rest is also in the manual. Both versions behave the same unless a check says otherwise. For the project's own version, look facts up through `unity-guide`'s docs lookup at the version in `Packages/packages-lock.json`.

## Authority map

- **Initiator: who may call.** An `[Rpc(SendTo.Server)]` with no `InvokePermission` accepts a call from any client on any object, since the default is `RpcInvokePermission.Everyone`. A `[ServerRpc]` defaults to the owner only, so code moved from `[ServerRpc]` to `[Rpc(SendTo.Server)]` drops its owner check unless it sets `InvokePermission = RpcInvokePermission.Owner` *(source)*. In 3.x, `RequireOwnership` is a compile error *(source)*.
- **Initiator: who called.** A server-side handler learns the caller from `RpcParams.Receive.SenderClientId` (`ServerRpcParams` on a `[ServerRpc]`). A client ID passed as an argument is a claim.
- **Authority.** `NetworkVariableWritePermission.Owner` makes the owning client the authority for that value: the server applies every owner write, with no hook to check or refuse it *(source)*.
- **Replication.** Permissions default to read `Everyone` and write `Server`. A write without permission logs an error and leaves the value unchanged, even locally *(source)*. With read permission `Owner`, other clients never receive the value and keep its initial one.
- **Distributed authority.** Every `NetworkVariable` is owner-write and everyone-read, whatever it declares, and an object's owner is its authority, as `HasAuthority` reports.

## Host/client

- On a host, `IsServer`, `IsClient` and `IsHost` are all true *(source)*. A `[ClientRpc]` *(source)*, `SendTo.ClientsAndHost` or `SendTo.Everyone` handler also runs on the host, inside the sending call unless `DeferLocal` is set, after the server code that sent it.
- Role and owner properties are valid only once the object has spawned. A guard read in `Awake` reads false, and so does one in `Start` on an in-scene object, which runs `Start` before `OnNetworkSpawn` *(source)*.
- An owner guard cached at spawn goes stale when ownership changes; `OnGainedOwnership` and `OnLostOwnership` report the change.

## Late join

- `OnValueChanged` does not fire for the value an object spawns with, on a late joiner or anywhere else *(source)*. A view set only from the callback shows its default until the next change, unless `OnNetworkSpawn` also reads the value.

## Despawn

- Only the authority despawns: the server, or the owner in distributed authority. `Despawn` called elsewhere logs an error and does nothing, and `Object.Destroy` on a `NetworkObject` from a non-authority throws.
- An RPC or update for an object that has despawned, or not yet spawned, is held until `NetworkConfig.SpawnTimeout` (10 s minimum) and then dropped with a warning, so its handler never runs *(source)*. What the sender did before sending stays done.

## Reconnect

- When a client disconnects, the authority despawns and destroys its player object and every object it owns, with their `NetworkVariable`s, unless `NetworkObject.DontDestroyWithOwner` is set. It is off by default.
- A returning player comes back with a new client ID and a new player object.

## Hybrid prefab (NGO 3.x)

- Prediction never rolls back `NetworkVariable`s or RPCs. A predicted `GhostBehaviour` path that reads a `NetworkVariable`, or acts on an RPC, replays each tick against the latest NGO value, not the value at that tick.
