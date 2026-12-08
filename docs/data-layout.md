# Data Layout

The data directory is selected by `--data-dir`, then `MEMU_MCP_HOME`, then the per-user default. It is independent from the source checkout and from DSH data unless the user explicitly points it there.

| Path | Contents |
| --- | --- |
| `state.json` | Library metadata and settings |
| `index/<library>.json` | Private memory facts, provenance, and index metadata |
| `index/global.json` | Global memory facts |
| `libraries/*.sqlite3` | MemU vector databases for private and global libraries |
| `index/vector-active.json` | Active local-vector profile and database generation map |
| `downloads/embeddings/` | Downloaded embedding models and managed ONNX runtime |
| `attachments/<library-id>/` | Media explicitly imported into a library |
| `conversations.json` | Conversation text explicitly supplied to this MCP |
| `engine/` | Isolated MemU Python engine and its virtual environment |
| `config.env` | MemU embedding and summary endpoint settings for this data root |
| `backups/` | Managed data backups |
| `logs/` | Runtime and maintenance diagnostics |

Default paths:

- Windows: `%USERPROFILE%\.memu-memory-mcp`
- macOS/Linux: `~/.memu-memory-mcp`

For a shared data root, library separation is a policy choice, not encryption at rest. Use filesystem permissions or separate roots when the data requires stronger isolation. SQLite vector databases supplement the JSON memory index; do not delete either side independently.

The folder `.local-data/` in this development checkout is ignored acceptance data and is not the install default.
