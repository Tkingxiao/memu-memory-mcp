# Architecture

## Runtime

`bin/memu-memory-mcp.mjs` resolves the selected data directory before importing stateful modules, then creates a portable runtime. MCP uses stdio. Tools are declared in `lib/server.mjs`; `lib/service.mjs` calls the host-independent API from `core/lib/port-memory.js`. Owner operations are dispatched through `lib/admin.mjs` and guarded by explicit flags and confirmation fields.

The runtime owns jobs and explicitly supplied conversation imports. It has no trusted client transcript or session identity. It does not run the WebUI listener during ordinary startup; `memu_open_webui` calls `lib/runtime.mjs`'s lazy opener when explicitly requested.

## Memory And Vectors

The bundled `core/` retains relative paths for the engine, workers, prompts and browser assets. JSON index files hold memory facts and source metadata. SQLite files hold local vector data. `index/vector-active.json` identifies the committed vector generation. A live local vector profile can fall back to lexical recall only as reported by the service; status alone is not proof of successful semantic retrieval.

The MCP passes no host session object. Private tools require a library id or configured default library. Global recall uses the core's unbound/general rules and remains opt-in. The adapter must never invent role, project or permission context to imitate DSH.

## Distribution

`npm run build` verifies the files listed in `core/snapshot.json`; it does not fetch another checkout. `npm run sync:core -- PATH` is a maintainer-controlled import from an explicitly selected source tree. Review its entire output, license, package metadata and regenerated hashes before accepting an upstream change.

The npm package includes `bin/`, `lib/`, `core/`, `web/`, `scripts/`, examples, docs, README and license. Local data, model downloads, logs, browser profiles, `node_modules` and `.tgz` outputs are excluded.
