# WebUI

The MCP server does not open a listener for the WebUI when it starts normally. Once this MCP has been explicitly enabled in an approved project, ask Codex to run the `memu-webui` Skill or invoke `$memu-webui`; it calls `memu_open_webui`, which starts the authenticated UI on demand and returns a local link. The legacy `MEMU_WEBUI` environment variable does not start the listener; use the explicit tool or a direct CLI flag.

The checkout's skill is stored in `.agents/skills/memu-webui/` and has implicit invocation disabled. For another project or a packaged install, copy `examples/codex/skills/memu-webui/SKILL.md` to that project's `.agents/skills/memu-webui/SKILL.md`. It runs only after explicit selection. The returned link contains a bearer token generated for the running WebUI; the page exchanges it for a local, HttpOnly, SameSite cookie and removes the token from the address bar. The token remains valid for that WebUI process, so keep the link private. Restarting the process generates a new token.

The UI binds to `127.0.0.1`, checks the Host and Origin headers, and closes when its MCP process exits. If the default port is occupied, it tries a nearby port. It uses the same data directory and library policy as the MCP process.

Standalone manual launch is available when the user directly requests it:

```powershell
node bin/memu-memory-mcp.mjs --webui-only --data-dir PATH
```

`--webui` explicitly starts the UI alongside stdio MCP at process startup. Do not add it to the default client example; the on-demand tool is the normal path.

Codex references: [skills](https://developers.openai.com/codex/skills), [slash command picker](https://developers.openai.com/codex/slash-commands).
