---
name: memu-webui
description: Open the MemU memory workbench when the user explicitly asks.
disable-model-invocation: true
---

Open the memory workbench only because the user invoked this command.

1. Confirm `memu_open_webui` is available from the configured MCP server.
2. Call `memu_open_webui` once and return its authenticated local URL.
3. Do not read, write, or summarize memory as part of opening the UI.
4. If the tool is unavailable, explain that the project MCP must be approved and connected. Do not launch a server from the shell.
