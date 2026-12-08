# Client Setup

The repository ships examples only. It does not edit a client configuration or register a server during install.

## Codex

Codex supports user-level and project-level MCP configuration. Use the project-level option for a project you trust. Project configuration is only loaded for trusted projects. This repository intentionally contains no active `.codex/config.toml`; `examples/codex.toml` is a template and sets `enabled = false`.

1. Create `.codex/config.toml` in the project where memory is allowed.
2. Copy `examples/codex.toml` into it.
3. Replace the executable and data paths. Give this project its own data directory, or set `--library` / `--allowed-libraries` to a library you have reviewed.
4. Keep `enabled = false` until you explicitly approve using memory in this project. Change it to `true` only for the project where access is allowed.
5. Keep the normal Codex tool approval flow enabled. Review writes and `memu_open_webui` requests when Codex asks for approval.

The project configuration applies to Codex sessions in that trusted project; Codex does not provide a per-thread MCP config file. If approval must be narrower than a project, leave this entry disabled and use an isolated Codex profile/home for the approved session. Do not copy it into the global user config.

For Codex slash-command access to the WebUI, copy `examples/codex/skills/memu-webui/SKILL.md` into the approved project's `.agents/skills/memu-webui/SKILL.md`. The source checkout already carries this skill at `.agents/skills/memu-webui/`. Explicitly invoke `$memu-webui` or choose it from Codex's skill command picker; implicit invocation is disabled.

Codex references: [MCP server configuration](https://developers.openai.com/codex/mcp), [configuration precedence](https://developers.openai.com/codex/config-basic).

## Claude Code

Copy `examples/claude-code.mcp.json` to `.mcp.json` in the approved project. Replace the executable and data paths. Keep the file project-local and accept the server only after reviewing its filesystem scope and tools. Do not use `claude mcp add --scope user` for a project-private memory store.

## Other MCP Clients

Copy `examples/mcp.json` into the client's project-level MCP configuration and replace both paths. The example uses stdio, so the client launches the server process only when that project configuration is enabled.

## Choose An Isolation Boundary

Use one data directory per project for the strongest simple boundary. If projects intentionally share a data directory, configure a dedicated library and pin the server to it. Never point a new MCP at an existing DSH data directory unless the user explicitly requests an import or migration.

Private memory tools are available by default. Global memory tools are absent until `--allow-global` is enabled. Management operations are absent until `--allow-management` is enabled.
