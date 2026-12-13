# 多 Harness 集成设计

核对日期：2026-12-09。MCP 工具服务共用同一套 stdio 实现；安装位置、信任确认、项目范围、提示词与 Skill 发现仍由各 Harness 决定。本文区分官方文档确认的配置方式、仓库提供的模板，以及尚未在本仓库实测的客户端。Harness 行为会随版本变化，升级后请复核对应官方文档。

本项目是独立的 MCP 适配层，核心依据 [dsh-memu-memory 的公开 v1.5.0 版本](https://github.com/Tkingxiao/dsh-memu-memory/tree/v1.5.0)移植；源版本、移植范围和不适用的宿主功能见[移植审查](porting-audit.md)。

## 统一分层

不要为每个 Harness 复制一套记忆业务逻辑。按职责分成四层：

| 层 | 归属 | 本项目做法 |
| --- | --- | --- |
| 存储、私有库限制、召回、写入、向量、管理、WebUI API | MCP 服务 | 同一个 stdio MCP 服务器；用启动参数限制数据根目录和库 |
| 对话是否获准使用、当前角色/领域、何时读写及何时询问用户 | 项目指令 | 以 [`examples/agent-instructions.md`](../examples/agent-instructions.md) 为唯一内容源，复制到 Harness 实际读取的规则文件 |
| 有明确入口的操作流程，例如打开 WebUI | Skill 或 MCP Prompt | Skill 用于带命令面板的 Harness；支持 MCP Prompts 的客户端可把 Prompt 映射成斜杠命令；始终保留直接调用工具的方式 |
| 配置格式、信任/审批、连接生命周期 | Harness 适配器 | 每个 Harness 一份薄配置模板；只描述怎样连接同一个 MCP 服务 |

MCP 工具是最可靠的共同能力。MCP Instructions、Prompts、Resources、Slash Commands、Skills 和 Hooks 的支持及触发规则并不一致，因此不要把关键隐私规则只放在某个 Prompt/Skill，也不要为跨 Harness 兼容默认安装自动 Hooks。管理和向量维护工具通过 `--allow-management` 单独开放，全局召回通过 `--allow-global` 开放，避免在普通项目中一次暴露所有工具。

## Harness 矩阵

| Harness / 形态 | 配置位置与范围 | 指令及快捷入口 | 建议与限制 |
| --- | --- | --- | --- |
| **DSH** | DSH MCP Client 由 Cordis Profile 的 `cordis.patch.yml` 注册，可配置 agent scope | `agent-instructions`；MCP Prompt 不受支持，使用 MCP 工具 | 使用 [`examples/dsh/mcp-server.yml`](../examples/dsh/mcp-server.yml)。Profile 是持久作用域，不代表单对话许可；工具名带 `mcp__memu__` 前缀 |
| **Codex CLI** | 选项 A：`codex --profile memu-session` 显式按启动选择；选项 B：项目 `.codex/config.toml` | `AGENTS.md`；`.agents/skills/` 显式 Skill | 单次使用复制 [`examples/codex-session.config.toml`](../examples/codex-session.config.toml) 到 `CODEX_HOME/memu-session.config.toml`；项目模板 [`examples/codex.toml`](../examples/codex.toml) 默认禁用。IDE 通常按项目配置 |
| **Claude Code CLI** | 本次启动 `claude --strict-mcp-config --mcp-config <file>`；也支持项目 `.mcp.json` | `CLAUDE.md`；`.claude/skills/` 显式 Skill；MCP Prompt 命令 | 单次使用 [`examples/mcp-session.json`](../examples/mcp-session.json)，由该 CLI 进程读取；持续项目连接用 [`examples/claude-code.mcp.json`](../examples/claude-code.mcp.json) 并接受项目授权 |
| **TRAE IDE** | 首选：创建一个仅带 MemU MCP 的自定义 Agent，在获准对话创建时选择；备选：项目 `.trae/mcp.json` | `.trae/rules/`、Agent/插件 Prompt | 自定义 Agent 可以配置 MCP toolset。项目 MCP 配置则持续作用于该项目；模板见 [`examples/trae/mcp.json`](../examples/trae/mcp.json)。本仓库尚未发布 TRAE Marketplace 插件包 |
| **Qoder CLI** | 单次启动 `qoder --strict-mcp-config --mcp-config <file>`；也支持项目 `.mcp.json` 与 `.qoder/settings.local.json` | `AGENTS.md`、项目规则、Qoder Plugin Commands/Skills | 单次使用 [`examples/mcp-session.json`](../examples/mcp-session.json)；持久本机设置见 [`examples/qoder/settings.local.json`](../examples/qoder/settings.local.json)，默认 `disabled: true` |
| **Qoder IDE** | IDE 的 MCP 设置或项目 MCP 配置，随版本/信任范围而异 | Qoder Rules/Skills 或插件 | 插件可封装 MCP 与 Skills；不要把 CLI 的单次启动参数当作 IDE 的会话机制 |
| **WorkBuddy Code CLI** | 单次启动 `codebuddy --strict-mcp-config --mcp-config <file>`；或 `codebuddy mcp add --scope local` / `project` | `AGENTS.md`、Skill、MCP Prompt 命令 | 单次使用 [`examples/mcp-session.json`](../examples/mcp-session.json)。Prompt 名称映射为 `/memu:memu_open_webui`。`local` 是当前工作区配置，不是单个会话 |
| **WorkBuddy IDE / 用户级配置** | 自定义 MCP 文件 `~/.codebuddy/mcp.json`，不是会话级 | IDE/插件提供的 Skill 与指令；插件可按产品 scope 分发 | [`examples/workbuddy-ide/mcp.json`](../examples/workbuddy-ide/mcp.json) 用 `disabled: true` 保持关闭。不要将其当作单对话开关或指向单项目私库 |
| **OpenCode** | 项目 `opencode.json`/`opencode.jsonc` 或用户配置；项目 MCP 可 `disabled: true` | 项目 instructions/agents；MCP Prompt 可生成 `/memu:memu_open_webui` | 使用 [`examples/opencode/opencode.json`](../examples/opencode/opencode.json)，默认禁用。OpenCode 会传 `sessionID` 元数据，但不是可信授权令牌，本服务不以它推断用户许可 |
| **其他 MCP 客户端** | 客户端 MCP 设置中的 stdio server 项；范围由该客户端决定 | 可用项目指令或客户端自己的显式命令 | [`examples/mcp.json`](../examples/mcp.json) 是常见 JSON 格式的参考，不代表所有客户端都使用这个配置文件名 |

除 Codex CLI 配置发现与 MCP stdio 冒烟外，新增 Harness 配置是按官方配置格式整理的模板，不代表本仓库已在所有对应产品版本中完成端到端验证。Harness 升级后以其官方文档和实际启动结果为准。

## 安全启用流程

每个新对话都遵循同一个许可流程：

1. 项目安装或 Harness 配置只代表当前作用域有能力连接 MCP，不代表每段对话都获准读取或写入记忆。
2. 开始使用记忆前先等用户明确同意本次对话使用记忆；不同意或没有回复就不调用任何记忆工具。
3. 同意后默认使用当前项目的私有库。角色、人物或领域会影响记忆语义时，询问用户应该使用哪一个；标签只记录语义，不授予访问权。
4. 跨项目全局记忆要另行确认。仅当服务器配置了 `--allow-global` 时才有只读全局工具；禁止把私有项目事实自行复制到全局库。
5. 对敏感记忆、永久删除、导入迁移和模型/向量下载保留单独确认。

推荐的一次性提示语：

> 要在本次对话中使用记忆吗？默认只使用当前项目的私有记忆；如果涉及角色或其他记忆域，请告诉我。跨项目全局记忆需要另外确认。

### 对话级许可的边界

标准 MCP 连接没有可信的用户、Harness 项目、角色或当前对话身份。服务器能硬性执行的是进程配置的数据目录、只读状态、库固定/允许列表、全局开关和管理员开关；它不能证明一个模型传入的“用户已同意”是否真实，也不能把某次同意绑定到一个可信线程 ID。

因此，项目指令能要求模型先询问，但这属于 Harness 的行为规则，不是服务端授权令牌。若必须硬性保证“只有获批的线程能连接”，应使用 Harness 自己支持的会话级 MCP 连接/工具批准功能；没有这种功能时，将私有数据目录只配置给专用 profile、项目或 WorkBuddy Connector，不要共用用户级全局配置。即使在获批范围内，用户仍可对本次对话选择不使用记忆。

### CLI 单次启用

先复制 [`examples/mcp-session.json`](../examples/mcp-session.json)，替换 MCP 程序和数据目录。下面的 `--strict-mcp-config` 表示本次 CLI 只使用该文件列出的 MCP；如果本次对话还要使用别的 server，合并到同一文件或去掉 strict 参数：

```powershell
claude --strict-mcp-config --mcp-config "D:\Path\To\mcp-session.json"
qoder --strict-mcp-config --mcp-config "D:\Path\To\mcp-session.json"
codebuddy --strict-mcp-config --mcp-config "D:\Path\To\mcp-session.json"
```

Codex CLI 用显式 profile 而非常驻项目条目：将 [`examples/codex-session.config.toml`](../examples/codex-session.config.toml) 复制到 `$CODEX_HOME/memu-session.config.toml`，替换路径，然后只在获准启动中执行 `codex --profile memu-session`。这不会改动 base `config.toml` 中的 MCP 列表；不要把该 profile 参数加入全局 shell 启动脚本。

TRAE 对话级用法是创建一个绑定 MemU MCP server 的自定义 Agent，并只在获准对话的开始选用它；不要在未获准项目中常开 `.trae/mcp.json`。TRAE Marketplace 插件也能组合 MCP 和技能，但本仓库尚未发布对应插件包。DSH 的 Cordis Profile 不是一次对话启动参数，严格隔离时用专属 Profile，并按 agent scope 限定 MCP 工具。

## 功能应该放在哪里

| 用户需求 | 主要承载方式 | 不应依赖 |
| --- | --- | --- |
| 搜索、保存、分页读取、更新、归档 | `memu_private_*` MCP Tools | 自动读取 Harness 转录 |
| 对话/文本整理 | 用户明确提交文本的 `memu_conversation` 或 `memu_consolidate` | DSH Fork、某个 Harness 的后台会话 API |
| 项目私有与共享隔离 | 单独 data root，或 `--library` / `--allowed-libraries` | 模型传入的 `domain`、`role` 或项目名 |
| 跨项目资料 | 只读全局工具 + 单独用户许可 + `--allow-global` | 默认召回所有 global 记录 |
| 引擎、向量、批量管理 | WebUI；需要时显式启用 owner tools | 默认把维护工具开放给每个 Agent |
| 打开工作台 | `memu_open_webui` Tool；支持时用 `memu_open_webui` MCP Prompt 映射为快捷命令 | MCP 启动时自动监听端口 |
| 自动写入/自动压缩 | 暂不设跨 Harness 默认行为 | 未经同意安装 Hooks 或把未提供的历史写入记忆 |

WebUI 工具只在调用时启动 loopback HTTP 服务。安装模板本身不启动服务器；将模板复制并在 Harness 中启用后，Harness 会按照自己的连接生命周期启动 stdio 进程。

同一信任边界内，可让 DSH、Codex、Claude Code、TRAE、Qoder 和 WorkBuddy 指向同一个数据目录/库，跨进程文件锁协调记忆索引写入；这不是项目隔离。不要让不相关项目共用私有库，向量切换与管理操作一次只从一个 Harness 执行。仓库包含专门的跨进程共享库并发回归测试。

## 配置样例

所有路径示例都必须替换为本机绝对路径。文件放在 `examples/` 不会被客户端发现；仅在允许的 Harness scope 中安装或启用后才会连接服务。

- DSH：[`examples/dsh/mcp-server.yml`](../examples/dsh/mcp-server.yml)
- Codex：[`examples/codex.toml`](../examples/codex.toml)
- Claude Code 与通用 JSON：[`examples/claude-code.mcp.json`](../examples/claude-code.mcp.json)、[`examples/mcp.json`](../examples/mcp.json)
- TRAE：[`examples/trae/mcp.json`](../examples/trae/mcp.json)
- CLI 单次启用共用配置：[`examples/mcp-session.json`](../examples/mcp-session.json)，适用于 Claude Code、Qoder 和 WorkBuddy Code CLI
- Codex CLI 单次 profile：[`examples/codex-session.config.toml`](../examples/codex-session.config.toml)
- Qoder 项目级配置：[`examples/qoder/settings.local.json`](../examples/qoder/settings.local.json)，默认禁用
- WorkBuddy Code CLI：[`examples/workbuddy-code/.mcp.json`](../examples/workbuddy-code/.mcp.json)
- WorkBuddy IDE 用户级配置：[`examples/workbuddy-ide/mcp.json`](../examples/workbuddy-ide/mcp.json)，通过 `disabled: true` 默认保持关闭
- OpenCode：[`examples/opencode/opencode.json`](../examples/opencode/opencode.json)，项目级并默认禁用

不要将含真实用户路径、私库数据根目录或密钥的配置提交到共享仓库。实际 API 密钥写在 MCP 所在数据根目录的 `config.env`，不要放进 agent 指令或项目示例。

## 调研来源

以下资料于 2026-12-09 核对。Harness 行为可能随产品版本变化：

- [Codex MCP configuration](https://developers.openai.com/codex/mcp) 与 [Codex configuration precedence](https://developers.openai.com/codex/config-basic)
- [Claude Code MCP](https://code.claude.com/docs/en/mcp)、[Claude Code plugins](https://code.claude.com/docs/en/plugins) 与 [Claude Code skills](https://code.claude.com/docs/en/skills)
- [TRAE IDE: Add MCP Servers](https://docs.trae.ai/ide/add-mcp-servers)
- [TRAE IDE: Custom Agents](https://docs.trae.cn/ide/agent/custom-agent) 与 [Plugins](https://docs.trae.cn/ide/marketplace/plugin)
- [Qoder CLI: MCP reference](https://docs.qoder.com/cli/mcp-reference)、[Qoder plugins](https://docs.qoder.com/user-guide/plugins) 与 [Qoder skills](https://docs.qoder.com/user-guide/skills)
- [WorkBuddy Code CLI MCP](https://www.workbuddy.ai/docs/zh/cli/mcp)、[CLI 参数](https://www.workbuddy.ai/docs/zh/cli/cli-reference)、[WorkBuddy IDE MCP](https://www.workbuddy.ai/docs/zh/ide/User-guide/MCP)、[CLI plugins](https://www.workbuddy.ai/docs/zh/cli/plugins-reference) 与 [IDE plugins](https://www.workbuddy.ai/docs/zh/ide/plugins)
- [OpenCode MCP servers](https://opencode.ai/docs/mcp-servers)
- DSH 本地移植核对：[MCP porting notes](https://github.com/Tkingxiao/dsh-memu-memory/blob/main/docs/mcp-porting.md)
- 多 Harness 插件组合参考：[Qwen-MM-Plugins](https://github.com/QwenLM/Qwen-MM-Plugins) 将能力目录、插件包装和 Harness 安装流程分开；[AssetPlex](https://github.com/wynter-cai/assetplex) 则把不同 Agent 的原生 MCP/Skill 配置汇总到同一安装器。

从这些项目归纳的可移植模式是“一个稳定的 MCP 核心 + 一份共用 Agent 策略 + 每个 Harness 的薄配置或原生插件”。Qoder、Claude Code 与 WorkBuddy 插件可以组合 Skills、Commands 和 MCP，但格式与授权范围不完全相同。未来做一键安装时，应采用显式选择 Harness、先检查/预览、备份已有配置、幂等合并、验证连接和可撤销安装的流程；不要默认覆盖配置或批量开启全局服务。当前仓库提供公开源码和独立模板，尚未发布 npm 包或 Harness 市场插件。
