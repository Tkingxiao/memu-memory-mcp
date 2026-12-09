# Repository Guide

## Scope

`memu-memory-mcp` is a portable MCP server derived from `dsh-memu-memory`. Keep the MCP package independent of DSH host APIs. The repository owns the MCP adapter, client setup, standalone WebUI wrapper and documentation. The `core/` directory is the bundled memory implementation used at runtime.

## Source Of Truth

- `lib/`: MCP service, tools, runtime, configuration, jobs, conversations and WebUI HTTP service.
- `core/lib/`: self-contained memory implementation and WebUI assets. Do not replace it from a neighboring checkout during an ordinary edit.
- `core/snapshot.json`: hash manifest for the bundled core. After an intentional `core/` change, regenerate it with `npm run snapshot` and inspect the complete core diff.
- `examples/`: Harness-specific connection templates and one shared memory policy. Keep configs inactive until the user approves their host scope; never add an enabled global private-memory config.
- `docs/integrations.md`: supported integration patterns, harness scope differences, consent limits, and research links.
- `docs/`: setup, privacy, architecture, operations and verified capability boundaries.
- `.agents/skills/memu-webui/`: explicit Codex shortcut for opening the local WebUI. Keep implicit invocation disabled.

## Privacy And Startup Invariants

- Do not register this MCP globally or enable it by default. Keep per-project data roots separate; a project configuration only exposes tools and is not per-conversation consent.
- Do not start the HTTP WebUI when an ordinary MCP connection starts. It starts only after an explicit `memu_open_webui` call, unless the user directly starts standalone `--webui` mode.
- Bind the WebUI to loopback and retain its generated authentication token and cookie checks.
- MCP has no trusted host role/domain/session. Never claim that coding, RP or mixed-domain filtering is active. Use a pinned library/allowlist and separate data roots for enforced boundaries.
- Global reads remain opt-in. Do not write private project details to global memory without explicit user approval.
- Do not access, commit, or clean `.local-data/`, `logs/`, `node_modules/`, runtime/model downloads, or credentials. They are local state and are ignored by Git.
- Every new conversation must receive explicit memory opt-in before any memory tool is called. Keep this policy aligned in `lib/service.mjs`, MCP tool descriptions, and `examples/agent-instructions.md`.
- Keep harness adapters thin: host configuration belongs in `examples/`; memory behavior and storage remain in the shared MCP service. Do not duplicate memory business logic in harness plugins.
- WebUI shortcuts must be explicit user commands/prompts and call the MCP tool; they must not start a server through shell commands.

## Maintenance

Keep the README focused on installation and safe first use. Put multi-harness research, detailed policy, and implementation notes in `docs/`. Update `docs/capabilities.md` only to match work that has actually been verified; distinguish configuration templates from tested host integration and local endpoints from external vendor credentials.

The project is not formally released. Keep `CHANGELOG.md` as an empty release scaffold until a release is prepared. Do not invent release entries or bump the package version as part of routine maintenance.

Run focused checks for code changes and package smoke for packaging changes when the user asks for verification or the task requires it. Never publish a package or change the user's client configuration without explicit direction.

## Core Import

Core synchronization is a maintainer action. Use `npm run sync:core -- <explicit-source-path>` only when the user requests an upstream core update. Review the source and resulting diff before regenerating `core/snapshot.json`; preserve the core license and module-relative assets.
