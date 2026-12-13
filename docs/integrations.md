# 客户端配置与授权范围

先按[接入指南](setup.md)安装服务。下表列出不同客户端读取配置的位置、可用范围和指令入口。只需为目标客户端选择一种方式。模板里的程序路径和数据目录都需改为绝对路径。

## Harness 矩阵

| 客户端 | 配置位置与范围 | 指令及快捷入口 | 建议与限制 |
| --- | --- | --- | --- |
| **DSH** | DSH MCP Client 由 Cordis Profile 的 `cordis.patch.yml` 注册，可配置 agent scope | `agent-instructions`；MCP Prompt 不受支持，使用 MCP 工具 | 使用 [`examples/dsh/mcp-server.yml`](../examples/dsh/mcp-server.yml)。Profile 是持久作用域，不代表单对话许可；工具名带 `mcp__memu__` 前缀 |
| **Codex CLI** | 单次启动使用 `codex --profile memu-session`，项目配置使用 `.codex/config.toml` | `AGENTS.md`；`.agents/skills/` 显式 Skill | 单次使用时复制 [`examples/codex-session.config.toml`](../examples/codex-session.config.toml) 到 `CODEX_HOME/memu-session.config.toml`；项目模板 [`examples/codex.toml`](../examples/codex.toml) 默认禁用。IDE 通常按项目配置 |
| **Claude Code CLI** | 本次启动 `claude --strict-mcp-config --mcp-config <file>`；也支持项目 `.mcp.json` | `CLAUDE.md`；`.claude/skills/` 显式 Skill；MCP Prompt 命令 | 单次使用 [`examples/mcp-session.json`](../examples/mcp-session.json)，由该 CLI 进程读取；持续项目连接用 [`examples/claude-code.mcp.json`](../examples/claude-code.mcp.json) 并接受项目授权 |
| **TRAE IDE** | 创建绑定 MemU 的自定义 Agent 并在获准对话中选择，也可用项目 `.trae/mcp.json` | `.trae/rules/`、Agent/插件 Prompt | 自定义 Agent 可以配置 MCP toolset。项目 MCP 配置则持续作用于该项目；模板见 [`examples/trae/mcp.json`](../examples/trae/mcp.json)。本仓库尚未发布 TRAE Marketplace 插件包 |
| **Qoder CLI** | 单次启动 `qoder --strict-mcp-config --mcp-config <file>`；也支持项目 `.mcp.json` 与 `.qoder/settings.local.json` | `AGENTS.md`、项目规则、Qoder Plugin Commands/Skills | 单次使用 [`examples/mcp-session.json`](../examples/mcp-session.json)；持久本机设置见 [`examples/qoder/settings.local.json`](../examples/qoder/settings.local.json)，默认 `disabled: true` |
| **Qoder IDE** | IDE 的 MCP 设置或项目 MCP 配置，随版本/信任范围而异 | Qoder Rules/Skills 或插件 | 插件可封装 MCP 与 Skills；不要把 CLI 的单次启动参数当作 IDE 的会话机制 |
| **WorkBuddy Code CLI** | 单次启动 `codebuddy --strict-mcp-config --mcp-config <file>`；或 `codebuddy mcp add --scope local` / `project` | `AGENTS.md`、Skill、MCP Prompt 命令 | 项目模板见 [`.mcp.json`](../examples/workbuddy-code/.mcp.json)。单次使用 [`examples/mcp-session.json`](../examples/mcp-session.json)。Prompt 名称映射为 `/memu:memu_open_webui`。`local` 是当前工作区配置，不是单个会话 |
| **WorkBuddy IDE / 用户级配置** | 自定义 MCP 文件 `~/.codebuddy/mcp.json`，不是会话级 | IDE/插件提供的 Skill 与指令；插件可按产品 scope 分发 | [`examples/workbuddy-ide/mcp.json`](../examples/workbuddy-ide/mcp.json) 用 `disabled: true` 保持关闭。不要将其当作单对话开关或指向单项目私库 |
| **OpenCode** | 项目 `opencode.json`/`opencode.jsonc` 或用户配置；项目 MCP 可 `disabled: true` | 项目指令和 Agent | 使用 [`examples/opencode/opencode.json`](../examples/opencode/opencode.json)，当前 [JSON Schema](https://opencode.ai/config.json) 的 `mcp.servers.memu` 使用 `type: "local"`、命令数组和 `disabled: true` |
| **其他 MCP 客户端** | 客户端 MCP 设置中的 stdio server 项；范围由该客户端决定 | 可用项目指令或客户端自己的显式命令 | [`examples/mcp.json`](../examples/mcp.json) 是常见 JSON 格式的参考，不代表所有客户端都使用这个配置文件名 |

客户端的实际测试范围见[能力验收](capabilities.md)。将[共用指引](../examples/agent-instructions.md)放入目标客户端读取的项目规则。项目授权只决定连接范围，每段对话的记忆使用许可见[记忆策略](memory-policy.md#conversation-consent)。

## CLI 单次启用

先复制 [`examples/mcp-session.json`](../examples/mcp-session.json)，替换 MCP 程序和数据目录。下面的 `--strict-mcp-config` 表示本次 CLI 只使用该文件列出的 MCP；如果本次对话还要使用别的 server，合并到同一文件或去掉 strict 参数：

```powershell
claude --strict-mcp-config --mcp-config "D:\Path\To\mcp-session.json"
qoder --strict-mcp-config --mcp-config "D:\Path\To\mcp-session.json"
codebuddy --strict-mcp-config --mcp-config "D:\Path\To\mcp-session.json"
```

Codex CLI 用显式 profile 而非常驻项目条目：将 [`examples/codex-session.config.toml`](../examples/codex-session.config.toml) 复制到 `$CODEX_HOME/memu-session.config.toml`，替换路径，然后只在获准启动中执行 `codex --profile memu-session`。这不会改动 base `config.toml` 中的 MCP 列表；不要把该 profile 参数加入全局 shell 启动脚本。

## 共享数据与管理

同一信任范围内的多个客户端可以指定相同的数据目录和私有库 ID。文件锁协调记忆索引写入，模型切换、向量迁移与恢复备份建议一次只从一个客户端执行。不同项目使用各自的目录。

普通客户端通过 `memu_private_*` 操作私有记忆。全局只读工具需要 `--allow-global` 和单独的跨项目许可。向 MCP 客户端开放管理工具需要 `--allow-management`。用户也可明确要求调用 `memu_open_webui`，在本机[工作台](webui.md)中直接管理。

## 配置参考

配置选项随客户端版本变化。遇到差异时，请对照当前安装版本的文档。

- [Codex MCP configuration](https://developers.openai.com/codex/mcp) 与 [Codex configuration precedence](https://developers.openai.com/codex/config-basic)
- [Claude Code MCP](https://code.claude.com/docs/en/mcp)、[Claude Code plugins](https://code.claude.com/docs/en/plugins) 与 [Claude Code skills](https://code.claude.com/docs/en/skills)
- [TRAE IDE: Add MCP Servers](https://docs.trae.ai/ide/add-mcp-servers)
- [TRAE IDE: Custom Agents](https://docs.trae.cn/ide/agent/custom-agent) 与 [Plugins](https://docs.trae.cn/ide/marketplace/plugin)
- [Qoder CLI: MCP reference](https://docs.qoder.com/cli/mcp-reference)、[Qoder plugins](https://docs.qoder.com/user-guide/plugins) 与 [Qoder skills](https://docs.qoder.com/user-guide/skills)
- [WorkBuddy Code CLI MCP](https://www.workbuddy.ai/docs/zh/cli/mcp)、[CLI 参数](https://www.workbuddy.ai/docs/zh/cli/cli-reference)、[WorkBuddy IDE MCP](https://www.workbuddy.ai/docs/zh/ide/User-guide/MCP)、[CLI plugins](https://www.workbuddy.ai/docs/zh/cli/plugins-reference) 与 [IDE plugins](https://www.workbuddy.ai/docs/zh/ide/plugins)
- [OpenCode MCP servers](https://opencode.ai/docs/mcp-servers)
- DSH [MCP porting notes](https://github.com/Tkingxiao/dsh-memu-memory/blob/v1.5.0/docs/mcp-porting.md)
