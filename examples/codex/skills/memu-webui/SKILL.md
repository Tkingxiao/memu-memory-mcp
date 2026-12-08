---
name: memu-webui
description: Open the authenticated MemU Memory WebUI for this explicitly enabled project.
metadata:
  short-description: Open MemU WebUI
  allow_implicit_invocation: false
---

# Open MemU WebUI

Use this skill only when the user explicitly invokes it to open the memory interface.

1. Check that the `memu_open_webui` MCP tool is available in this conversation.
2. Call `memu_open_webui` once. The tool starts the loopback-only WebUI on demand and returns an authenticated local URL.
3. Present the returned URL as a clickable Markdown link. Do not copy its token into unrelated messages, save it in project files, or call memory tools as part of opening the interface.
4. If the MCP tool is unavailable, explain that the user must enable the project-scoped MCP configuration first. Do not start the server with shell commands.
