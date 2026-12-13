# Data layout and backups

`--data-dir PATH` takes precedence over `MEMU_MCP_HOME`. The default is `%USERPROFILE%\.memu-memory-mcp` on Windows and `~/.memu-memory-mcp` on macOS and Linux. Use an absolute path outside the checkout. The CLI selects this directory before loading the engine, even if the parent shell has a DSH profile.

## What lives in the data directory

| Path | Contents |
| --- | --- |
| `state.json` | Library definitions and settings. Some custom provider settings can include credentials. |
| `index/<id>.json`, `index/global.json` | Private and global memory text, provenance, revisions and retention metadata |
| `index/<id>.*.json`, `lexicon/`, `attachments/<id>/` | Related indexes, library dictionaries and original media |
| `libraries/*.sqlite3`, `global.sqlite3` | Vector databases, created as needed |
| `index/vector-active.json` | Active local vector profile and database generation map |
| `conversations.json` | Explicitly appended messages and their consolidation checkpoints |
| `portable-jobs.json` | The latest 100 job records, including results or errors |
| `config.env` | Embedding and summary connection settings for this data directory |
| `prompts/`, `logs/` | Customized prompts and diagnostic records |
| `engine/`, `downloads/` | Optional Python engine, managed runtime and models |
| `backups/` | Managed snapshots of the memory store |

## Back up or move a project

The workbench keeps the latest three complete managed backups by default. They include library state, JSON indexes, SQLite snapshots, attachments, lexicons, prompts and available core ledgers. The [backup code](../core/lib/backup.js) excludes deleted-memory undo stashes. It also **leaves out `conversations.json`, `portable-jobs.json` and `config.env`**. Restoring a managed backup therefore does not roll back submitted transcripts, job history or endpoint settings.

For a complete move, stop every process using the directory, copy the full directory to a private location and point the new client at the copy. Keep the original until you have checked the library IDs, a known memory, any attachments and the recall route. On a different platform, the optional engine or model runtime may need reinstalling.

The application does not encrypt files at rest. Protect backups and exports as carefully as the live store. Keep SQLite databases, their generation map and the JSON indexes together. See [memory policy](memory-policy.md) for project boundaries.
