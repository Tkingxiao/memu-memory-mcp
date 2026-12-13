# 客户端接入指南

本仓库提供同一个 stdio MCP 服务和多种 Harness 配置模板。模板保存在 `examples/`，不会自动修改或注册到任何客户端。替换程序和数据路径后，只在用户允许的 Harness 范围内安装。

> 将配置启用后，Harness 通常会在项目/客户端启动时自动拉起 stdio 进程。这是客户端的 MCP 生命周期。服务自身不会替你注册客户端，也不会在普通启动时打开 WebUI；WebUI 只在显式调用 `memu_open_webui` 后监听本机端口。

## 安装服务

GitHub 源码仓库已公开，npm 包尚未发布。克隆项目并在仓库目录运行：

```sh
git clone https://github.com/Tkingxiao/memu-memory-mcp.git
cd memu-memory-mcp
npm ci
npm run build
node bin/memu-memory-mcp.mjs --help
```

把以下命令和数据目录放入目标客户端的 stdio server 配置：

```json
{
  "type": "stdio",
  "command": "node",
  "args": ["D:/PATH/TO/memu-memory-mcp/bin/memu-memory-mcp.mjs"],
  "env": {
    "MEMU_MCP_HOME": "D:/Users/YOU/.memu-memory-mcp/PROJECT"
  }
}
```

如果客户端不支持 `env`，可在 `args` 中加 `--data-dir PATH`。默认根目录为 Windows `%USERPROFILE%\.memu-memory-mcp`、macOS/Linux `~/.memu-memory-mcp`。项目私有数据优先用每个项目单独的根目录。

## Harness 配置

| Harness | 项目配置或启用范围 | 模板 / 操作 |
| --- | --- | --- |
| DSH | 目标 Cordis Profile 的 `cordis.patch.yml`，并按用户允许的 agent scope 加载 | 合并 [`examples/dsh/mcp-server.yml`](../examples/dsh/mcp-server.yml)；Profile 持续作用，不是单对话配置 |
| Codex CLI | 显式 profile，仅在本次启动指定 | 将 [`examples/codex-session.config.toml`](../examples/codex-session.config.toml) 复制到 `$CODEX_HOME/memu-session.config.toml`，替换路径；启动本次对话用 `codex --profile memu-session` |
| Codex IDE / 项目 | 受信项目 `.codex/config.toml` | 复制 [`examples/codex.toml`](../examples/codex.toml)；默认 `enabled = false`。启用后该项目中的会话都可连接，不是单对话许可 |
| Claude Code CLI | 本次启动显式指定 MCP 配置 | 用 [`examples/mcp-session.json`](../examples/mcp-session.json)：`claude --strict-mcp-config --mcp-config examples/mcp-session.json` |
| Claude Code 项目 | 受信项目 `.mcp.json` | 复制 [`examples/claude-code.mcp.json`](../examples/claude-code.mcp.json)；检查并接受项目 MCP 后使用 |
| TRAE IDE | 首选对话启动时选用含 MemU 工具的自定义 Agent/插件；项目级 `.trae/mcp.json` 为持续连接 | 用项目模板 [`examples/trae/mcp.json`](../examples/trae/mcp.json)，仅当整个项目都获准时启用；对话级用法在[集成设计](integrations.md#harness-矩阵)说明 |
| Qoder CLI | 本次启动 `qoder --strict-mcp-config --mcp-config <file>`；也支持 `.mcp.json` / `.qoder/settings.local.json` | 单次连接用 [`examples/mcp-session.json`](../examples/mcp-session.json)；持久项目模板 [`examples/qoder/settings.local.json`](../examples/qoder/settings.local.json) 默认 `disabled = true` |
| Qoder IDE | IDE MCP 设置或项目 MCP 配置 | 按目标版本的 IDE 入口添加服务；不要把 CLI 的启动参数当作 IDE 会话控制 |
| WorkBuddy Code CLI | 单次启动 `codebuddy --strict-mcp-config --mcp-config <file>`；也支持 `--scope local` / `project` | 单次连接用 [`examples/mcp-session.json`](../examples/mcp-session.json)；workspace-local 与 project scope 会持续可用 |
| WorkBuddy IDE 用户配置 | 用户级 `~/.codebuddy/mcp.json` | [`examples/workbuddy-ide/mcp.json`](../examples/workbuddy-ide/mcp.json) 用 `disabled: true` 保持关闭。解除禁用后可能在多个项目中可用；不要在用户级配置中放单项目私库 |
| OpenCode | 项目 `opencode.json` / `opencode.jsonc` | [`examples/opencode/opencode.json`](../examples/opencode/opencode.json) 项目级 MCP 模板默认 `disabled: true`；用户明确允许时才解除禁用 |
| 其他 stdio MCP 客户端 | 客户端自己的设置页或项目配置 | 参考 [`examples/mcp.json`](../examples/mcp.json) 的 `mcpServers` 结构；设置文件名和启用范围由客户端决定 |

详细的能力分层、单次启动方案、授权范围和官方资料见[多 Harness 集成设计](integrations.md)。这些配置模板不等于该 Harness 的实机认证记录；目前跨客户端运行证据以 [`docs/capabilities.md`](capabilities.md) 为准。

### 项目指令与快捷命令

将 [`examples/agent-instructions.md`](../examples/agent-instructions.md) 的共用策略放进目标项目实际读取的指令文件：

- Codex、Qoder CLI、WorkBuddy Code CLI：可将它合并进项目 `AGENTS.md`。
- Claude Code：合并进 `CLAUDE.md`；如用插件，也可把相同政策作为插件 Skill/说明。
- TRAE IDE：放入项目 `.trae/rules/` 并在 IDE 中启用对应规则。
- WorkBuddy IDE：使用产品支持的项目指令或 IDE 插件；不要假设它会自动读取 `AGENTS.md`。
- DSH：使用 DSH 的 `agent-instructions`；修改完成后需通过宿主实际支持的刷新方式更新指令。

项目指令应保留以下约定：每个新对话先等用户许可；许可后默认私有库；角色/领域需要用户说明；全局召回另外确认；来源与事实区分。**MCP 无法验证这些规则是否被遵守**，详细限制见[记忆与隐私策略](memory-policy.md#conversation-consent)。

Codex 的显式 `$memu-webui` Skill 在 `.agents/skills/memu-webui/`；Claude Code 的 `/memu-webui` Skill 示例在 [`examples/claude/skills/memu-webui/SKILL.md`](../examples/claude/skills/memu-webui/SKILL.md)，复制到项目 `.claude/skills/memu-webui/SKILL.md`。WorkBuddy Code CLI 可用 MCP Prompt 命令 `/memu:memu_open_webui`；Claude Code 会把已连接 MCP 提供的 Prompts 加入命令菜单。TRAE、Qoder、DSH 或不支持 MCP Prompts 的客户端，用户明确要求后直接调用 `memu_open_webui` 工具即可。普通 MCP 启动都不会打开 WebUI。

WorkBuddy Code CLI 单次对话启动最适合本次明确获准的场景：

```powershell
codebuddy --strict-mcp-config --mcp-config "D:\Path\To\memu-memory-mcp\examples\mcp-session.json"
```

只有当整个工作区都获准时，才改用持久 `codebuddy mcp add --scope local|project` 或项目 `.mcp.json` 配置。

## 工具授权分组

默认仅提供基本私有记忆读写、状态查询及 WebUI 按需入口。根据使用场景进一步缩小或开放功能：

- **仅允许读取：** 添加 `--read-only`，服务器不公开记忆写入和库创建工具。
- **只准进入一个项目库：** 添加 `--library ID`；需要少量多个库时使用 `--allowed-libraries ID,ID`。
- **允许跨项目只读查询：** 只有用户明确需要且已配置 global 数据时才添加 `--allow-global`。
- **需要改模型、索引、图谱、词典或备份：** 单独启用 `--allow-management`；下载、迁移和删除仍需管理工具显式确认。

MCP 服务不提供可信对话/角色身份，也不能以用户提供的 `domain` 字符串实施访问控制。强隔离使用不同数据目录或服务进程配置的库允许列表。

## 隔离与许可

在任何记忆工具调用前，要求用户明确同意在当前对话使用记忆。不同意或未回复时，不查询 `memu_status`、库列表、召回或写入。私有库是默认范围；全局记忆跨项目，需单独许可和 `--allow-global`。

需要注意的是，MCP 没有跨 Harness 通用的“本对话允许记忆”身份凭据。对话指令和用户审批流程用于引导模型；要强制限制连接范围，还要使用 Harness 提供的 scope、项目确认和工具批准。某些产品只有用户级 MCP 配置，此时该连接可能出现在所有项目中，不能用其承载单项目私库。

不要把新的 MCP 指向现有 DSH 数据目录，除非用户明确选择共享或迁移。API 凭据放在 MCP 数据根目录的 `config.env`；不要提交到客户端配置、Skill、`AGENTS.md` 或截图。

同一信任边界内，多个 Harness 可以配置相同的数据根目录和库 ID，共用一份记忆；记忆索引写入使用跨进程文件锁。不要因此让不同项目共享私有库。全局库是否跨项目可读仍由 `--allow-global` 单独控制。向量模型/索引更新和管理操作建议只从一个 Harness 的 WebUI 执行。
