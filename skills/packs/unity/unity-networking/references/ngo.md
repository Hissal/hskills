# NGO checks

Netcode for GameObjects checks for the authority map and the four cases, the `NetworkObject` half of an NGO 3.x hybrid prefab included. Each adds to the general question in `SKILL.md` it sits under; take every check the code in the work reaches.

**Versions.** Checked against `com.unity.netcode.gameobjects` 2.14.0 and 3.2.1 by reading each package's `Documentation~` manual and its `Runtime/` and `Editor/CodeGen/` source; every API name here was found in the source that declares it. Nothing here was compiled or run. A sentence marked *(source)* rests on the source alone; the rest is also in the manual. Both versions behave the same unless a check says otherwise. For the project's own version, look facts up through `unity-guide`'s docs lookup at the version in `Packages/packages-lock.json`.

## Authority map

- **Initiator: who may call.** An `[Rpc(SendTo.Server)]` with no `InvokePermission` accepts a call from any client on any object, since the default is `RpcInvokePermission.Everyone`. A `[ServerRpc]` defaults to the owner only, so code moved from `[ServerRpc]` to `[Rpc(SendTo.Server)]` drops its owner check unless it sets `InvokePermission = RpcInvokePermission.Owner` *(source)*. In 3.2.1, `RequireOwnership` no longer compiles *(source)*.
- **Initiator: who called.** A server-side handler learns the caller from `RpcParams.Receive.SenderClientId` (`ServerRpcParams` on a `[ServerRpc]`). A client ID passed as an argument is a claim.
- **Authority.** `NetworkVariableWritePermission.Owner` makes the owning client the authority for that value: the server applies every owner write, and `NetworkVariable<T>` gives it no hook to check or refuse one *(source)*.
- **Replication.** Permissions default to read `Everyone` and write `Server`. A write without permission logs an error and leaves the value unchanged, even locally *(source)*. With read permission `Owner`, only the server and the owner receive the value; any other client keeps the last value it got, the initial one unless it once owned the object *(source)*.
- **Distributed authority.** Every `NetworkVariable` is owner-write and everyone-read, whatever it declares, and an object's owner is its authority, as `HasAuthority` reports.

## Host/client

- On a host, `IsServer`, `IsClient` and `IsHost` are all true *(source)*. A handler also runs on the host for a `[ClientRpc]` sent to every client or to a target list holding the host, and for an `[Rpc]` sent to `SendTo.ClientsAndHost` or `SendTo.Everyone`. It runs inside the sending call unless `DeferLocal`, or the send's `LocalDeferMode`, defers it *(source)*.
- Role and owner properties are valid only from spawn, `OnNetworkPreSpawn` included. A guard read in `Awake` reads false, and so does one in `Start` on an enabled `NetworkBehaviour` of an in-scene object, which runs `Start` before `OnNetworkSpawn` *(source)*. A disabled one runs `OnNetworkSpawn` first and `Start` once enabled.
- An owner guard cached at spawn goes stale when ownership changes; `OnGainedOwnership` and `OnLostOwnership` report the change.

## Late join

- `OnValueChanged` does not fire for the value an object spawns with, on a late joiner or anywhere else *(source)*. A view set only from the callback shows its default until the next change, unless `OnNetworkSpawn` also reads the value.

## Despawn

- Only the authority despawns: the server, or the owner in distributed authority. `Despawn` called elsewhere logs an error and does nothing *(source)*. `Object.Destroy` there on a dynamically spawned `NetworkObject` logs an error and removes only that copy *(source)*.
- An RPC or update that reaches an object not spawned there waits up to `NetworkConfig.SpawnTimeout` seconds for it to spawn, and is then dropped. The drop logs a warning only at log level `Normal` or `Developer`, and only at `Developer` in distributed authority *(source)*. For a despawned object the handler never runs, and what the sender did before sending stays done.

## Reconnect

- When a client disconnects, the authority despawns and destroys its player object and every object it owns, with their `NetworkVariable`s, unless `NetworkObject.DontDestroyWithOwner` is set. It is off by default.
- A returning player comes back with a new client ID *(source)*, and with a new player object only when the player prefab or the project's own code spawns one.

## Hybrid prefab (NGO 3.x)

- A predicted `GhostBehaviour` path that reads a `NetworkVariable`, or acts on an RPC, sees the current NGO value on every tick it replays, not the value at that tick.
