# 移植范围与来源

MemU Memory MCP 是独立维护的衍生项目。记忆引擎和工作台基于 [dsh-memu-memory v1.5.0](https://github.com/Tkingxiao/dsh-memu-memory/tree/v1.5.0)，对应提交 [ab03c4d](https://github.com/Tkingxiao/dsh-memu-memory/commit/ab03c4d1ac050ac1c8e2c09180bf37e21b48ad4e)。[核心清单](../core/snapshot.json)记录来源、版本、完整提交号和文件摘要。[适配层](../LICENSE)和[随包核心](../core/LICENSE)均采用 MIT 许可。

## 随包核心

`core/` 保留上游的 `lib/`、`assets/`、`requirements.lock` 和许可证。独立的 `package.json` 标记模块类型，保留原有的 worker、提示词、图标和前端资源相对路径。与该版本逐文件对照后，有以下运行时差异。

| 上游文件 | 独立适配及原因 |
| --- | --- |
| `lib/rpc.js`、`lib/maintenance-review.js` | 延迟加载 DSH 对话整理与模型接口，使普通 stdio 启动无需安装 DSH 宿主包。 |
| `lib/media.js` | 增加 `storeImageBytes` 和 `portableAttachment`，供独立工作台上传、预览图片。检查格式、大小及关联记忆的可见性。 |
| `lib/memu-config.js` | 允许本机回环地址上的总结服务免密钥运行。远程总结端点需要配置密钥。 |

`lib/engine.js` 和 `lib/text-similarity.js` 仅有空白或注释差异。上游已经提供 `lib/port-memory.js`，本仓库直接使用该入口。

## 独立服务负责什么

| 使用场景 | 实现与边界 |
| --- | --- |
| 私有记忆 | `lib/server.mjs` 声明工具参数，`lib/service.mjs` 校验库范围和读写权限。业务错误通过 MCP `isError` 返回。 |
| 对话整理 | `lib/conversations.mjs` 处理明确提交的文本。`memu_conversation` 可启动总结任务，`memu_consolidate` 提示词则让客户端根据给定证据整理。 |
| 工作台与管理 | `lib/web.mjs` 负责本机访问和认证，`lib/admin.mjs` 处理管理操作。MCP 管理工具需显式启用。 |
| 宿主功能 | DSH 角色、逐轮注入、会话转交和 `dsh-fish` 连接申请依赖宿主。独立服务没有可信的客户端会话身份，无法自动读取聊天记录。 |

依赖及版本以 [package.json](../package.json) 和锁文件为准。基础词法召回只需 Node.js 和生产依赖。Python 引擎、模型及外部端点按需配置。

## 如何复核

`npm run build` 校验随包文件清单。`npm run check` 检查适配层语法并加载独立入口。`npm run test:package` 在工作区外仅安装生产依赖，验证工具发现、记忆写入和召回。以上流程都不依赖相邻仓库。

参阅[能力验收](capabilities.md)、[架构](architecture.md)和[维护流程](maintenance.md)，了解自动化覆盖、实机验证与后续更新步骤。
