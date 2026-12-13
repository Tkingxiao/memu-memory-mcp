<p align="center">
  <img src="core/assets/icon-256.png" width="88" height="88" alt="MemU Memory MCP">
</p>

<h1 align="center">MemU Memory MCP</h1>

<p align="center">Local memory, with sources you can inspect and a workbench you control.</p>

<p align="center">
  <img alt="Node.js 22+" src="https://img.shields.io/badge/Node.js-22%2B-43853d">
  <img alt="MCP stdio" src="https://img.shields.io/badge/MCP-stdio-4d6bfe">
  <a href="https://github.com/Tkingxiao/memu-memory-mcp/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Tkingxiao/memu-memory-mcp/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-4d6bfe"></a>
</p>

<p align="center">English | <a href="README.zh.md">中文</a></p>

MemU Memory MCP stores facts, preferences, decisions and open commitments across conversations. It runs as a standalone stdio MCP server with its own data directory and a local WebUI for browsing, editing and reviewing memory.

The engine and WebUI are adapted from [dsh-memu-memory](https://github.com/Tkingxiao/dsh-memu-memory), using its public [v1.5.0 release](https://github.com/Tkingxiao/dsh-memu-memory/tree/v1.5.0) as the source baseline. This repository adds a portable MCP server and standalone WebUI; DSH is not required. Lexical recall works without Python, model downloads or API keys. Local and remote embeddings are optional.

## Quick Start

Requires **Node.js 22+** and a client with stdio MCP support. The source repository is public; an npm package has not been released. Clone and build it with:

```sh
git clone https://github.com/Tkingxiao/memu-memory-mcp.git
cd memu-memory-mcp
npm ci
npm run build
node bin/memu-memory-mcp.mjs --help
```

Add the following to the approved project's MCP configuration, replacing both paths with absolute paths on your machine:

```json
{
  "mcpServers": {
    "memu": {
      "type": "stdio",
      "command": "node",
      "args": [
        "D:/Path/To/memu-memory-mcp/bin/memu-memory-mcp.mjs",
        "--data-dir",
        "D:/Path/To/MemoryData/PROJECT"
      ]
    }
  }
}
```

This is a common JSON format, not a universal client schema. Use the [setup guide](docs/setup.md) for your client's configuration location and session or project scope. [Examples](examples/) include native configurations and explicit WebUI shortcuts; copying the repository does not register a server in your client.

### First Conversation

1. Explicitly approve memory use for this conversation. Enabling an MCP connection makes the tools available; it does not grant consent for every conversation.
2. Ask the agent to call `memu_status` and `memu_library_list`, check the data directory, and choose the project's private library.
3. Recall relevant evidence with `memu_private_recall` before saving new facts. Use `memu_private_read` when an excerpt is incomplete.
4. To inspect memory yourself, ask to open the memory workbench. The agent calls `memu_open_webui` and returns an authenticated local link.

The shared [agent instructions](examples/agent-instructions.md) cover consent, provenance and recall before writing. Add them to the instruction file your client actually reads.

## What It Keeps

- **Three retention layers:** short-term drafts, long-term facts, and explicitly pinned memories with a reason and source.
- **Evidence and uncertainty:** source, speaker, confidence, dates and commitments stay attached to each memory. Inferences remain distinguishable from user statements.
- **Reviewable history:** duplicate detection, conflict review, explicit fact versions and archiving preserve context when information changes.
- **Structured context:** entities, relationships, a searchable lexicon, attachments, import/export and backups are available in the workbench.
- **Optional semantic recall:** use managed local embeddings or an OpenAI-compatible embedding endpoint. Check `memu_vector_status` and a real recall result to verify the active route.

The [capability table](docs/capabilities.md) separates tested behavior from configuration examples and previous runtime verification.

## Workbench

These screenshots come from the upstream project's isolated example data, not private user memories. The standalone interface retains those views; host-specific session controls have limited availability.

<table>
  <tr>
    <td><img src="core/assets/screenshots/webui-memory.jpg" alt="Memory libraries and cards" width="480"><br>Memory libraries</td>
    <td><img src="core/assets/screenshots/drawer.jpg" alt="Memory detail editor" width="480"><br>Memory details</td>
  </tr>
  <tr>
    <td><img src="core/assets/screenshots/relations.jpg" alt="Entities and relationship graph" width="480"><br>Relationships</td>
    <td><img src="core/assets/screenshots/settings.jpg" alt="Memory and recall settings" width="480"><br>Recall settings</td>
  </tr>
</table>

An ordinary MCP connection starts no HTTP listener. `memu_open_webui` starts the workbench on demand, bound to `127.0.0.1`. Its authenticated link is private; the listener closes with the MCP process. See [WebUI](docs/webui.md) for authentication and standalone startup.

## Data And Scope

Use a separate `--data-dir` for each project or privacy boundary. Without an override, storage is `%USERPROFILE%\.memu-memory-mcp` on Windows or `~/.memu-memory-mcp` on macOS/Linux; `MEMU_MCP_HOME` also overrides it.

Memory text and provenance live in JSON indexes. SQLite stores vector data. Back up both; the application does not provide encryption at rest. Keep credentials in the data directory's `config.env`, outside shared client configuration and project instructions. See [data layout](docs/data-layout.md).

The server receives no trusted client conversation, role or project identity and cannot read hidden chat history. Only explicitly submitted text enters conversation processing. Role/domain labels describe content; enforce isolation with data directories or a server library pin. Conversation consent is an agent instruction, not a server-verified identity token. Details are in the [memory policy](docs/memory-policy.md).

| Option | Effect |
| --- | --- |
| `--data-dir PATH` | Select the memory data root |
| `--library ID` | Select and restrict access to one existing library |
| `--allowed-libraries ID,ID` | Restrict access to an explicit library allowlist |
| `--read-only` | Disable memory and library writes |
| `--allow-global` | Add restricted, read-only global recall; obtain separate cross-project consent |
| `--allow-management` | Expose owner tools for models, indexes and administration |
| `--background-maintenance` | Enable idle processing of conversations explicitly submitted to this server |

Global reads, owner tools and background maintenance are off by default. Full CLI options: `node bin/memu-memory-mcp.mjs --help`.

## Tools

| Purpose | Tools |
| --- | --- |
| Status and libraries | `memu_status`, `memu_library_list`, `memu_library_create` |
| Private memory | `memu_private_recall`, `memu_private_list`, `memu_private_read`, `memu_private_remember`, `memu_private_update`, `memu_private_archive` |
| Supplied conversations | `memu_conversation` |
| Workbench and jobs | `memu_open_webui`, `memu_vector_status`, `memu_job` |
| Optional global reads | `memu_global_recall`, `memu_global_list` |
| Optional owner operations | `memu_vector_configure`, `memu_manage` |

Write tools are omitted in read-only mode; library creation is omitted when library access is restricted. The service also supplies `memu://guide` and the `memu_consolidate` and `memu_open_webui` prompts. Conversation consolidation uses a separately configured summary endpoint, not the client's hidden transcript or credentials.

## Documentation

- [Client setup](docs/setup.md) and [integration reference](docs/integrations.md) (Chinese): configuration, scopes and native shortcuts.
- [Memory policy](docs/memory-policy.md), [data layout](docs/data-layout.md) and [WebUI](docs/webui.md): storage and operating boundaries.
- [Capabilities](docs/capabilities.md), [architecture](docs/architecture.md) and [porting audit](docs/porting-audit.md): verification and implementation notes.
- [Maintenance](docs/maintenance.md) and [repository guide](AGENTS.md): development and core updates.

## Development

```powershell
npm run build
npm run check
npm test
npm run test:package
```

Build verifies the bundled `core/` snapshot without reading a neighboring checkout. Package smoke installs production dependencies outside the workspace and exercises MCP discovery, writing and recall.

## License

MIT. See [LICENSE](LICENSE) for the adapter and [core/LICENSE](core/LICENSE) for the bundled core. The engine, workbench, icon and example screenshots originate in [dsh-memu-memory](https://github.com/Tkingxiao/dsh-memu-memory); the [porting audit](docs/porting-audit.md) records the source pin and portable changes.
