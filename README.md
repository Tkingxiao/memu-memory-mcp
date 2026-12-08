<p align="center">
  <img src="core/assets/icon-256.png" width="88" height="88" alt="dsh-memu-memory 图标">
</p>

<h1 align="center">MemU Memory MCP</h1>

<p align="center">
  <strong>面向 Codex、Claude Code 与其他 MCP 客户端的独立、本地优先记忆服务</strong><br>
  移植自 <a href="https://github.com/Tkingxiao/dsh-memu-memory">dsh-memu-memory</a>，保留记忆引擎与 WebUI，并移除对 DSH 宿主的运行依赖。
</p>

<p align="center">
  <img alt="Node.js 22+" src="https://img.shields.io/badge/Node.js-22%2B-43853d">
  <img alt="MCP stdio" src="https://img.shields.io/badge/MCP-stdio-4d6bfe">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-4d6bfe"></a>
  <img alt="尚未正式发布" src="https://img.shields.io/badge/status-not%20released-lightgrey">
</p>

---

MemU Memory MCP 把 [`dsh-memu-memory`](https://github.com/Tkingxiao/dsh-memu-memory) 的记忆核心作为独立 MCP 服务运行。它通过 stdio 与客户端通信，使用单独的数据目录，不要求安装或运行 DSH。MCP 不会读取客户端聊天历史；只有客户端明确提交的对话文本才会进入记忆流程。

启用 MCP 就是允许当前客户端项目使用对应的数据目录。MCP 本身拿不到可信的角色、人物、项目或对话身份，所以按**项目或隐私边界**配置独立数据目录，或把服务固定到指定记忆库。全局记忆默认关闭。

> 项目尚未正式发布，目前从源码仓库安装。`CHANGELOG.md` 暂作为首发准备框架，正式发布时再填写版本记录。

## WebUI 截图

以下截图来自原项目的隔离示例数据，不包含真实用户记忆。

<table>
  <tr>
    <td align="center"><img src="core/assets/screenshots/webui-memory.jpg" alt="记忆库和记忆卡片" width="480"><br><em>记忆库与记忆卡片</em></td>
    <td align="center"><img src="core/assets/screenshots/drawer.jpg" alt="记忆详情抽屉" width="480"><br><em>查看与编辑记忆详情</em></td>
  </tr>
  <tr>
    <td align="center"><img src="core/assets/screenshots/relations.jpg" alt="记忆关系图谱" width="480"><br><em>实体与关系图谱</em></td>
    <td align="center"><img src="core/assets/screenshots/settings.jpg" alt="记忆设置" width="480"><br><em>记忆与召回设置</em></td>
  </tr>
  <tr>
    <td align="center"><img src="core/assets/screenshots/stats.jpg" alt="记忆统计" width="480"><br><em>使用与库状态统计</em></td>
    <td align="center"><img src="core/assets/screenshots/mobile.jpg" alt="移动端记忆工作台" width="480"><br><em>移动端布局</em></td>
  </tr>
</table>

## 能力概览

### 记忆模型

- **三种留存层级：** `short_term` 用于短期草稿，`long_term` 保存长期事实，`must_remember` 保存明确要求记住且附有理由和来源的重要信息。重要记忆可以随时间降低召回强度，不会为了腾出容量而被静默删除。
- **来源与证据：** 记忆可标注 `user_said`、`assistant_said`、`told`、`imagined`、`inferred`、`tool` 等来源，并保留说话人、置信度、披露方式、日期和未了事项。没有原始对话证据时应使用 `inferred`，不能把推断写成用户原话。
- **谨慎处理重复与矛盾：** 重复内容可能被拒绝，矛盾事实可以进入待复核状态。明确标注为同一事实的不同版本可以并存；明确取代旧事实时会保留旧记录，不静默抹除历史。
- **时间语义：** 可区分每年重复的 `MM-DD` 与一次性的 `YYYY-MM-DD`，并记录生效区间、事件时间和带证据的承诺状态。
- **结构化关联：** 记忆核心还支持实体、带证据的关系、可搜索词典、附件、复核队列、导入导出和备份管理。

### 词法与向量召回

- **默认使用词法召回。** 不需要 embedding 服务、模型下载、Python 安装或 API 密钥即可运行。
- **可选本地语义召回。** 安装受管 embedding 运行时和模型后，可通过 SQLite 向量库检索。记忆正文仍以 JSON 索引为准，SQLite 保存向量数据及相关索引。
- **可选远程 embedding。** 可配置兼容 OpenAI API 的向量端点；远程端点配置与本地运行时相互独立。
- **检查实际召回路径。** `memu_status` 和 `memu_vector_status` 会报告当前后端。仅配置向量后端并不能证明语义召回成功，应检查健康状态并实际执行一次召回。

本地模型安装、引擎设置、远程端点配置和索引重建属于管理员操作，只有显式启用 `--allow-management` 后才向 MCP 客户端提供。下载模型或切换索引需要工具参数明确确认。

### MCP 接入边界

- **不会自动注册：** 客户端配置仅作为模板提供。Codex 示例是项目级配置，且默认 `enabled = false`。只有在获准的项目中显式启用后，客户端才会启动 MCP 进程。
- **不会读取隐藏的对话历史：** 服务无法访问 Codex、Claude Code 或其他客户端的历史。只把明确选择要保存的对话文本提交给对话工具或整理提示词。
- **没有可信角色或领域身份：** MCP 不提供 DSH 会话里的角色、人物、频道、世界线、分支或 `coding` / `rp` / `mixed` 身份。模型传入的领域标签不能充当访问控制。需要隔离时，为不同项目或隐私边界使用不同数据目录，或固定库 ID / 允许列表。
- **全局记忆默认关闭：** 通过 `--allow-global` 才启用普通工具的全局只读召回。全局库会跨项目共享，只在确实需要跨项目复用时启用。
- **可启用只读模式：** `--read-only` 会隐藏记忆写入和库创建工具。客户端对写入及管理工具的审批应保持开启。

## 安装与接入

### 环境要求

- Node.js 22 或更新版本。
- 支持 stdio 传输的 MCP 客户端。
- 使用语义召回时，需要受管本地运行时与模型，或已配置的 OpenAI 兼容 embedding 端点。

项目尚未发布到 npm，请从源码仓库安装：

```powershell
git clone <repository-url>
cd memu-memory-mcp
npm ci
npm run build
node bin/memu-memory-mcp.mjs --help
```

默认数据目录为 Windows `%USERPROFILE%\.memu-memory-mcp`，macOS/Linux `~/.memu-memory-mcp`。使用 `MEMU_MCP_HOME` 或 `--data-dir` 可指定其他位置。源码目录与记忆数据目录相互独立。

### Codex

只在你信任且允许记忆访问的项目中配置项目级 MCP：

1. 将 [`examples/codex.toml`](examples/codex.toml) 复制到该项目的 `.codex/config.toml`。
2. 把 MCP 程序路径和数据目录替换为本机的绝对路径。
3. 检查库范围；确认允许此项目使用后，再将 `enabled = false` 改为 `true`。
4. 保持 Codex 工具审批开启。项目私有记忆不要注册到用户级全局配置。

示例为项目指定独立数据目录。若多个项目确实要共用数据根目录，可用 `--library ID` 或 `--allowed-libraries ID,ID` 限定库，详见[客户端接入指南](docs/setup.md)。Codex MCP 配置按项目生效，不是单条对话级权限；需要更细隔离时使用独立配置目录或数据根目录。

如需在 Codex 中通过 `$memu-webui` 显式打开界面，将[示例 Skill](examples/codex/skills/memu-webui/SKILL.md)复制到获准项目的 `.agents/skills/memu-webui/SKILL.md`。该 Skill 已关闭隐式调用。

### Claude Code 与其他客户端

Claude Code 从 [`examples/claude-code.mcp.json`](examples/claude-code.mcp.json) 开始配置；其他 stdio MCP 客户端可参考 [`examples/mcp.json`](examples/mcp.json)。请保持项目级接入，替换程序与数据目录的绝对路径，并为每个隐私边界使用独立数据目录。详细步骤见[客户端接入指南](docs/setup.md)。

## 首次使用

在获准项目中显式启用 MCP 后：

1. 调用 `memu_status`，检查数据目录、默认库、只读状态和全局记忆开关。
2. 调用 `memu_library_list` 查看可用记忆库，选定或创建当前项目专用的库。
3. 先用 `memu_private_recall` 查找相关记忆；摘要被截断时用 `memu_private_read` 读取完整正文。
4. 仅保存有价值且有证据支持的信息；保存敏感内容或跨项目共享内容前先征得用户明确同意。
5. 用户明确要求查看或管理记忆时，再调用 `memu_open_webui`；Codex 也可显式运行 `$memu-webui`。

项目可加入[示例 Agent 指引](examples/agent-instructions.md)，要求模型先查询、保留来源、区分私有库与全局库，并遵守用户确认。指引只约束模型行为；要形成可执行的数据边界，仍须配置独立目录或服务端库限制。

## MCP 工具

服务仅公开已适配为独立 MCP 的操作，不会把依赖宿主会话的 DSH 工具原样暴露。每个工具说明也包含证据要求和记忆库范围。

| 工具 | 用途 | 可用条件 |
| --- | --- | --- |
| `memu_status` | 查看数据目录、库范围、只读状态、向量路由和 WebUI 状态 | 始终可用 |
| `memu_library_list` | 查看当前服务进程允许访问的记忆库 | 始终可用 |
| `memu_private_recall` | 在一个私有库中搜索，返回有限长度的片段和来源 | 始终可用 |
| `memu_private_list` | 分页浏览可读的活跃记忆元数据 | 始终可用 |
| `memu_private_read` | 按准确 ID 读取正文，支持带修订号的分页 | 始终可用 |
| `memu_private_remember` | 保存有依据的事实、偏好、决定或承诺 | 非只读模式 |
| `memu_private_update` / `memu_private_archive` | 更新或归档可读记忆 | 非只读模式 |
| `memu_library_create` | 创建命名记忆库 | 非只读且未固定库范围 |
| `memu_global_recall` / `memu_global_list` | 读取符合条件的全局记忆 | 启用 `--allow-global` 后 |
| `memu_conversation` | 创建、追加、列出或整理用户明确提交的对话文本 | 运行时启用且非只读 |
| `memu_open_webui` | 按需启动认证后的本地工作台 | 标准 MCP 运行时 |
| `memu_vector_status` / `memu_job` | 查看向量健康状态和长时任务 | 标准 MCP 运行时 |
| `memu_vector_configure` / `memu_manage` | 配置模型和端点，执行管理员操作 | 启用 `--allow-management` 且非只读 |

服务还提供 `memu://guide` 资源，以及用于整理用户提供文本的 `memu_consolidate` 提示词。管理界面涵盖图谱与实体、词典、复核与恢复、媒体、备份及导入导出；有破坏性的操作需要明确确认。

## 按需打开 WebUI

普通 MCP 连接**不会启动 HTTP 监听**。在已获准启用 MCP 的项目中，明确要求客户端调用 `memu_open_webui`，或在 Codex 中运行 `$memu-webui`。工具返回认证后的本机链接，打开后即可使用。服务只绑定 `127.0.0.1`，链接令牌短时有效，通过 Cookie 完成认证；MCP 进程退出时 WebUI 一并关闭。

也可以在用户明确要求时直接启动独立 WebUI：

```powershell
node bin/memu-memory-mcp.mjs --webui-only --data-dir "D:\Path\To\MemoryData"
```

`--webui` 会在 MCP 进程启动时同时打开界面。这两个启动方式都不会出现在默认客户端示例中。认证与生命周期细节见 [WebUI 指南](docs/webui.md)。

## 数据位置

默认数据根目录是 Windows `%USERPROFILE%\.memu-memory-mcp` 或 macOS/Linux `~/.memu-memory-mcp`。可以通过 `MEMU_MCP_HOME` 或 `--data-dir` 覆盖。

```text
<数据目录>/
├─ state.json                    记忆库元数据和设置
├─ index/<library-id>.json       私有记忆正文、来源和索引元数据
├─ index/global.json             全局记忆正文
├─ index/vector-active.json      当前本地向量索引代次
├─ libraries/*.sqlite3           向量数据库
├─ attachments/<library-id>/     导入或明确提供的媒体文件
├─ conversations.json            明确提交给本 MCP 的对话文本
├─ downloads/embeddings/         embedding 模型和受管运行时
├─ engine/                       独立的可选 MemU 引擎环境
├─ config.env                    embedding 与总结端点设置
├─ backups/                      管理备份
└─ logs/                         运行和维护诊断
```

JSON 记忆索引是真实数据源；SQLite 保存向量召回数据。迁移或备份数据目录时应保留两者。数据保存在本地，但**应用不提供静态加密**；需要更强隔离时使用独立的操作系统目录与权限。库 ID 是应用层边界，不是加密。

不要让新的 MCP 默认指向原 `dsh-memu-memory` 数据目录。本项目不会自动转换 DSH 数据；如需迁移，请先通过受支持的导入导出流程准备数据，再检查目标库。完整目录说明见[数据布局](docs/data-layout.md)，隐私边界见[记忆与隐私策略](docs/memory-policy.md)。

## 配置选项

| 参数或环境变量 | 作用 |
| --- | --- |
| `--data-dir PATH` / `MEMU_MCP_HOME` | 指定独立数据目录 |
| `--library ID` / `MEMU_LIBRARY_ID` | 指定并固定默认私有库 |
| `--allowed-libraries IDS` / `MEMU_ALLOWED_LIBRARIES` | 将访问限制到逗号分隔的库 ID 列表 |
| `--read-only` / `MEMU_MCP_READ_ONLY` | 隐藏私有记忆写入和库创建工具 |
| `--allow-global` / `MEMU_MCP_ALLOW_GLOBAL` | 启用受限的全局只读召回 |
| `--allow-management` / `MEMU_MCP_ALLOW_MANAGEMENT` | 启用管理员和向量配置工具 |
| `--background-maintenance` / `MEMU_MCP_BACKGROUND_MAINTENANCE` | 空闲时整理明确提交给本服务的对话 |
| `--webui-port PORT` / `MEMU_WEBUI_PORT` | WebUI 首选端口；设为 `0` 使用空闲端口 |
| `--webui` | 随 MCP 进程显式启动 WebUI |
| `--webui-only` | 只启动独立 WebUI，不连接 stdio MCP |

完整选项见 `node bin/memu-memory-mcp.mjs --help`。`--library` 同时限制进程可访问的库；建议与项目专属数据目录一起使用。

## 开发与验收

```powershell
npm ci
npm run build          # 校验 core 文件与快照清单
npm run check          # 语法及仓库一致性检查
npm test               # 单元和集成测试
npm run test:package   # 在仓库外安装生产包并执行 MCP 冒烟检查
```

`core/` 保存随包分发的记忆核心。常规构建不会读取相邻的 DSH 工作区；核心更新属于显式维护操作。源码分层、快照和更新流程见 [AGENTS.md](AGENTS.md) 与[维护指南](docs/maintenance.md)。

## 文档

- [客户端接入](docs/setup.md)：Codex、Claude Code 和通用 MCP 客户端的项目级配置。
- [记忆与隐私策略](docs/memory-policy.md)：身份边界、私有库/全局库和审批约定。
- [能力验收表](docs/capabilities.md)：已测试能力及其适用范围。
- [数据布局](docs/data-layout.md)：记忆、向量库、模型、运行时和备份文件。
- [WebUI](docs/webui.md)：显式启动、本机认证和监听生命周期。
- [架构](docs/architecture.md)：MCP 适配层、移植核心、向量召回和打包。
- [移植检查](docs/porting-audit.md)：解除 DSH 运行依赖时的处理与边界。
- [维护流程](docs/maintenance.md)：核心更新、打包、生成文件和发布准备。
- [仓库指南](AGENTS.md)：源码责任范围和贡献约定。

## 许可与来源

独立 MCP 适配层和随包分发的记忆核心均使用 MIT 许可，分别见 [`LICENSE`](LICENSE) 与 [`core/LICENSE`](core/LICENSE)。记忆引擎、WebUI、图标和示例截图移植自 [`dsh-memu-memory`](https://github.com/Tkingxiao/dsh-memu-memory)。
