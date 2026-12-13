<p align="center">
  <img src="core/assets/icon-256.png" width="88" height="88" alt="MemU Memory MCP">
</p>

<h1 align="center">MemU Memory MCP</h1>

<p align="center">保留值得记住的事，让来源可查、记忆可管理。</p>

<p align="center">
  <img alt="Node.js 22+" src="https://img.shields.io/badge/Node.js-22%2B-43853d">
  <img alt="MCP stdio" src="https://img.shields.io/badge/MCP-stdio-4d6bfe">
  <a href="https://github.com/Tkingxiao/memu-memory-mcp/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Tkingxiao/memu-memory-mcp/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-4d6bfe"></a>
</p>

<p align="center"><a href="README.md">English</a> | 中文</p>

MemU Memory MCP 保存跨对话的事实、偏好、决定和未完成承诺。它是独立运行的 stdio MCP 服务，使用自己的数据目录，并提供本地 WebUI 来浏览、编辑和复核记忆。

记忆引擎和 WebUI 移植自 [dsh-memu-memory](https://github.com/Tkingxiao/dsh-memu-memory)，源代码基线为其公开的 [v1.5.0 版本](https://github.com/Tkingxiao/dsh-memu-memory/tree/v1.5.0)。本仓库提供独立 MCP 服务和 WebUI，运行时无需 DSH。默认词法召回不需要 Python、模型下载或 API 密钥；也可以按需启用本地或远程向量召回。

## 快速开始

需要 **Node.js 22+** 和支持 stdio MCP 的客户端。GitHub 源码仓库已公开，npm 包尚未发布。克隆并构建：

```sh
git clone https://github.com/Tkingxiao/memu-memory-mcp.git
cd memu-memory-mcp
npm ci
npm run build
node bin/memu-memory-mcp.mjs --help
```

在允许使用记忆的项目中添加 MCP 配置，将以下两处路径替换为本机绝对路径：

```json
{
  "mcpServers": {
    "memu": {
      "type": "stdio",
      "command": "node",
      "args": [
        "D:/Path/To/memu-memory-mcp/bin/memu-memory-mcp.mjs",
        "--data-dir",
        "D:/Path/To/MemoryData/PROJECT"
      ]
    }
  }
}
```

这是常见 JSON 格式，各客户端的配置结构和位置可能不同。[接入指南](docs/setup.md)说明具体位置、单次启动与项目范围；[examples](examples/) 提供原生配置和显式打开 WebUI 的快捷入口。复制仓库不会自动注册客户端。

### 首次对话

1. 明确允许本次对话使用记忆。启用 MCP 连接只是让工具可用，不代表每段对话都已获得许可。
2. 让 agent 调用 `memu_status` 和 `memu_library_list`，检查数据目录，选择当前项目的私有库。
3. 保存新事实前，先用 `memu_private_recall` 查询已有证据；片段不完整时用 `memu_private_read` 读取正文。
4. 需要亲自查看记忆时，要求打开记忆工作台。agent 调用 `memu_open_webui` 后返回带认证的本地链接。

[共用 Agent 指引](examples/agent-instructions.md)包含对话许可、保留来源和先查后写的约定，可合并到客户端实际读取的项目指令文件。

## 能记住什么

- **三种留存层级：** 短期草稿、长期事实，以及附有理由和来源的置顶重要记忆。
- **保留证据与不确定性：** 每条记忆可记录来源、说话人、置信度、日期和承诺；推断与用户原话分开保存。
- **可复核的历史：** 重复检测、矛盾复核、明确的事实版本和归档，让信息变化时仍有上下文可查。
- **结构化关联：** 工作台支持实体、关系图谱、可搜索词典、附件、导入导出和备份。
- **可选语义召回：** 使用受管本地模型或兼容 OpenAI API 的 embedding 端点。通过 `memu_vector_status` 和实际召回结果检查当前路径。

[能力验收表](docs/capabilities.md)区分已测试行为、配置模板和此前完成的运行验证。

## 记忆工作台

以下截图来自原项目的隔离示例数据，不包含真实用户记忆。独立界面保留这些视图，依赖宿主会话的控件存在使用限制。

<table>
  <tr>
    <td><img src="core/assets/screenshots/webui-memory.jpg" alt="记忆库和记忆卡片" width="480"><br>记忆库</td>
    <td><img src="core/assets/screenshots/drawer.jpg" alt="记忆详情编辑器" width="480"><br>记忆详情</td>
  </tr>
  <tr>
    <td><img src="core/assets/screenshots/relations.jpg" alt="实体与关系图谱" width="480"><br>关系图谱</td>
    <td><img src="core/assets/screenshots/settings.jpg" alt="记忆和召回设置" width="480"><br>召回设置</td>
  </tr>
</table>

普通 MCP 连接不会启动 HTTP 监听。`memu_open_webui` 按需启动工作台，只绑定 `127.0.0.1`。认证链接应保密；MCP 进程退出时监听一并关闭。认证和独立启动方式见 [WebUI 指南](docs/webui.md)。

## 数据与范围

为每个项目或隐私边界指定独立的 `--data-dir`。未覆盖时，Windows 默认使用 `%USERPROFILE%\.memu-memory-mcp`，macOS/Linux 使用 `~/.memu-memory-mcp`；也可以通过 `MEMU_MCP_HOME` 指定目录。

记忆正文和来源保存在 JSON 索引中，SQLite 保存向量数据，备份时应保留两者。应用不提供静态加密。API 凭据放在数据目录的 `config.env`，不要写进共享客户端配置或项目指令。完整结构见[数据布局](docs/data-layout.md)。

服务无法取得可信的客户端对话、角色或项目身份，也无法读取隐藏聊天历史；只有明确提交的文本进入对话整理流程。角色和领域标签只描述内容，隔离应通过数据目录或服务端固定库实现。对话许可由 agent 指令约束，不是服务器验证过的身份凭据，详见[记忆策略](docs/memory-policy.md)。

| 参数 | 作用 |
| --- | --- |
| `--data-dir PATH` | 指定记忆数据目录 |
| `--library ID` | 选定并限制为一个已有记忆库 |
| `--allowed-libraries ID,ID` | 将可访问库限制到明确的允许列表 |
| `--read-only` | 禁止记忆和记忆库写入 |
| `--allow-global` | 增加受限的全局只读召回，跨项目使用需另行许可 |
| `--allow-management` | 开放模型、索引和管理工具 |
| `--background-maintenance` | 空闲时处理明确提交给本服务的对话 |

全局读取、管理工具和后台整理默认关闭。完整参数见 `node bin/memu-memory-mcp.mjs --help`。

## 工具

| 用途 | 工具 |
| --- | --- |
| 状态与记忆库 | `memu_status`、`memu_library_list`、`memu_library_create` |
| 私有记忆 | `memu_private_recall`、`memu_private_list`、`memu_private_read`、`memu_private_remember`、`memu_private_update`、`memu_private_archive` |
| 明确提交的对话 | `memu_conversation` |
| 工作台与任务 | `memu_open_webui`、`memu_vector_status`、`memu_job` |
| 可选全局读取 | `memu_global_recall`、`memu_global_list` |
| 可选管理员操作 | `memu_vector_configure`、`memu_manage` |

只读模式不公开写入工具，限制库范围后不公开库创建工具。服务还提供 `memu://guide` 资源，以及 `memu_consolidate` 和 `memu_open_webui` 提示词。对话整理使用单独配置的总结端点，不会使用客户端隐藏的聊天记录或凭据。

## 文档

- [客户端接入](docs/setup.md)与[集成参考](docs/integrations.md)：配置、作用域和原生快捷入口。
- [记忆策略](docs/memory-policy.md)、[数据布局](docs/data-layout.md)与 [WebUI](docs/webui.md)：存储和使用边界。
- [能力验收](docs/capabilities.md)、[架构](docs/architecture.md)与[移植审查](docs/porting-audit.md)：验证结果和实现说明。
- [维护流程](docs/maintenance.md)与[仓库指南](AGENTS.md)：开发和核心更新。

## 开发与验证

```powershell
npm run build
npm run check
npm test
npm run test:package
```

构建只校验随包分发的 `core/` 快照，不读取相邻源码仓库。打包冒烟检查会在工作区外安装生产依赖，实际验证 MCP 工具发现、写入和召回。

## 许可

MIT。适配层许可见 [LICENSE](LICENSE)，随包核心许可见 [core/LICENSE](core/LICENSE)。记忆引擎、工作台、图标和示例截图来自 [dsh-memu-memory](https://github.com/Tkingxiao/dsh-memu-memory)；来源版本和独立适配内容见[移植审查](docs/porting-audit.md)。
