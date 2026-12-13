# 客户端接入指南

每个客户端都通过 stdio 启动同一个服务。先选好项目数据目录，再决定只在本次启动使用，还是让指定项目长期可用。所有示例都保存在 `examples/`，需要手动复制或合并到对应客户端。

## 1. 安装并检查入口

准备 Node.js 22 或更高版本。在终端克隆公开仓库并完成安装。当前通过源码运行，npm 包尚未发布。

```sh
git clone https://github.com/Tkingxiao/memu-memory-mcp.git
cd memu-memory-mcp
npm ci
npm run build
node bin/memu-memory-mcp.mjs --help
```

构建会核对随包核心。最后一条命令应打印帮助并退出。默认词法召回无需 Python、模型下载或 API 密钥。

## 2. 选择连接范围

从[客户端配置表](integrations.md#harness-矩阵)选择对应模板。把 `D:/PATH/TO/...` 改成 `bin/memu-memory-mcp.mjs` 的绝对路径，把数据目录占位符改成该项目专用的目录。macOS 和 Linux 使用 `/` 开头的绝对路径。

- **单次启动**可用 Codex CLI 的独立 profile，或 Claude Code、Qoder 和 WorkBuddy Code 的[命令行参数](integrations.md#cli-单次启用)。
- **项目常驻**可将对应模板合并到受信项目的配置。只在整个项目获准时解除禁用。请保留已有服务条目。
- **通用 stdio 客户端**可参考 [JSON 模板](../examples/mcp.json)。命令为 `node`，第一个参数为入口路径。通过 `--data-dir` 或环境变量 `MEMU_MCP_HOME` 指定记忆目录。

把[共用指引](../examples/agent-instructions.md)合并到客户端实际读取的项目规则。启用连接后客户端可能自动启动进程。每个新对话仍需单独取得记忆使用许可。

## 3. 验证连接

在新对话中可以直接发送这段话。

> 允许本次对话使用当前项目的私有记忆。请调用 `memu_status` 和 `memu_library_list`，告诉我数据目录、默认库 ID 和是否只读。暂时不要写入记忆。

确认 `dataDir` 和 `defaultLibraryId` 符合预期。普通可写实例会创建或复用 `MCP Default`。如果只配置了允许列表或只读模式，默认库可能为空，调用私有工具时需明确提供 `libraryId`。

若要限制到一个已有库，将 `--library` 和实际 ID 加到启动参数中，然后重连。库名与 ID 不同。全部选项及组合见[记忆策略](memory-policy.md#choose-a-private-library)。

## 4. 按需打开工作台

明确要求打开工作台后，客户端调用 `memu_open_webui`。也可将 [Codex Skill](../examples/codex/skills/memu-webui/SKILL.md) 复制到项目 `.agents/skills/memu-webui/SKILL.md`，或将 [Claude Code Skill](../examples/claude/skills/memu-webui/SKILL.md) 复制到 `.claude/skills/memu-webui/SKILL.md`。启动参数、认证与端口排查见 [WebUI 指南](webui.md)。

## 常见问题

| 现象 | 检查方法 |
| --- | --- |
| 客户端找不到服务 | 在同一环境运行 `node --version`，检查客户端能否找到 `node`、入口是否为绝对路径、模板是否仍被禁用。GUI 客户端可用 Node 可执行文件的绝对路径。 |
| 启动提示库不存在或已归档 | 核对数据目录及 `--library`。在有权限的实例中通过 `memu_library_list` 确认活动库 ID。 |
| 看不到写入、建库或管理工具 | 检查 `--read-only`、库限制及 `--allow-management`。不要为了恢复单个工具而放开无关权限。 |
| 搜索不到旧项目的记录 | 先核对根目录和库 ID。跨项目读取需要另外许可。迁移前请查看[备份范围](data-layout.md#back-up-or-move-a-project)。 |
| 对话整理任务失败 | 用 `memu_job` 查看任务结果，检查总结端点和模型。基础读写无需总结服务。 |
