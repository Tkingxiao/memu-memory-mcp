# Architecture

## Request flow

```mermaid
flowchart LR
  Client[MCP client] -->|stdio| Server[server.mjs]
  Server --> Service[service.mjs]
  Service --> Port[core/lib/port-memory.js]
  Server --> Admin[admin.mjs]
  Browser[Local browser] -->|authenticated HTTP| Web[web.mjs]
  Web --> Admin
  Admin --> Jobs[jobs.mjs]
  Admin --> Conversations[conversations.mjs]
  Admin --> Core[Bundled memory engine]
  Port --> Core
  Conversations --> Core
  Core --> Storage[Project data directory]
```

The [CLI](../bin/memu-memory-mcp.mjs) resolves storage before importing stateful modules. [The runtime](../lib/runtime.mjs) connects services, jobs and conversations. It starts HTTP only for an explicit workbench request or a WebUI flag. Closing stdin ends the stdio service and its workbench.

[The MCP adapter](../lib/server.mjs) validates inputs, selects tools for the configured permissions and maps errors to `isError`. [The service](../lib/service.mjs) resolves the selected library and returns bounded excerpts. `memu_private_read` supports pagination with a revision so clients can detect changes between pages.

## Storage and recall

JSON indexes hold text and provenance. File locks coordinate index updates across processes. Optional SQLite databases supplement lexical recall. `index/vector-active.json` points to the active local vector generation. Check both `memu_vector_status` and a query's `recallRoute` to see which path served the query.

## Conversations and jobs

`memu_conversation` can append messages with stable IDs and consolidate new evidence through a configured summary endpoint. A successful consolidation of a saved conversation advances its checkpoint. A one-off transcript has no saved checkpoint. `memu_job` exposes progress and results. The `memu_consolidate` prompt separately gives the client instructions and the supplied transcript for review.

The [workbench](webui.md) shares the administration service with optional MCP owner tools. Neither path inherits a DSH session. The [memory policy](memory-policy.md) describes access boundaries. See [data layout](data-layout.md) for persistence and [maintenance](maintenance.md) for core verification.
