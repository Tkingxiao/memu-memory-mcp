# Local workbench

## Open from an MCP client

Ask the agent to open the memory workbench. It calls `memu_open_webui` and returns a private link. Open it on the machine running the MCP process. An ordinary stdio connection leaves the HTTP listener off. Repeating the request reuses the running workbench.

The [Codex shortcut](../examples/codex/skills/memu-webui/SKILL.md) and [Claude Code shortcut](../examples/claude/skills/memu-webui/SKILL.md) call the same tool after an explicit request. Installation locations are in the [client guide](setup.md).

## Open from a terminal

From the repository root, replace the example path with the same absolute directory used by your client.

```sh
node bin/memu-memory-mcp.mjs --webui-only --data-dir "/absolute/path/to/project-memory" --webui-port 0
```

Open the full URL printed in the terminal. Press Ctrl+C to stop the standalone process. Include the same `--library`, `--allowed-libraries` or `--read-only` flags to reproduce a restricted client. `--webui` starts the workbench alongside stdio and is unnecessary in the default client configuration.

## Access and troubleshooting

The listener binds to `127.0.0.1`. The browser exchanges the URL fragment for an HttpOnly, SameSite=Strict cookie and removes the fragment from the address bar. The original link remains valid until the server stops. Keep it out of screenshots and shared logs. Closing the browser tab leaves the listener running.

| Symptom | What to check |
| --- | --- |
| Old link fails or the page requests authentication | Reopen the complete link from the current process. A restart generates a new token. |
| The port differs from 3210 | A busy port triggers retries on nearby ports. Use the returned URL or request a free port with `--webui-port 0`. |
| Expected memories are missing | Compare the data directory and library flags with the client. A standalone process has its own launch settings. |
| Settings or backups are unavailable | A pinned library blocks operations on the whole store. Read-only mode blocks edits. `--allow-management` controls owner tools exposed to the MCP client; it does not gate the authenticated workbench. |
| No host conversations appear | Use explicitly supplied text in Conversations. The server cannot browse the client's chat history. |

See [memory policy](memory-policy.md) and [backup coverage](data-layout.md) before sharing or moving a library.
