# Verification and limits

[GitHub Actions](https://github.com/Tkingxiao/memu-memory-mcp/actions/workflows/ci.yml) checks Node.js 22 and 24 on Windows and Ubuntu. The package job installs a production tarball outside the checkout. See [maintenance](maintenance.md) for the commands.

## Automated checks

| Area | What the test exercises |
| --- | --- |
| [MCP over stdio](../tests/integration.test.mjs) | Discovery, persistence across restarts, recall, pagination, provenance, commitments, edits, archiving, visibility and errors |
| [Runtime options](../tests/config.test.mjs) | Storage selection independent of DSH, library selection and invalid settings |
| [Concurrent writes](../tests/shared-store.test.mjs) | Two independent Node processes write 16 records to a shared private library and read them back |
| [Administration](../tests/admin.test.mjs) | Library limits, review and restore, graph and lexicon, media ZIP round trip, exports, backups, conversation jobs and HTTP authentication |
| [Conversation processing](../tests/consolidation.test.mjs) | Local summary endpoint contract, checkpoint retention on failure, evidence checks for global curation and commitment closure |
| [Workbench lifecycle](../tests/webui-lifecycle.test.mjs) | Explicit startup and authenticated access through the MCP tool |
| [Client configuration](../tests/client-config.test.mjs) | Template structure and opt-in rules. When installed, Codex CLI reads a disabled project example and a separate launch profile in an isolated directory. |
| [Production package](../scripts/package-smoke.mjs) | No DSH dependencies, expected examples, successful build, tool discovery, memory write and recall |

## Separate runtime checks

Earlier local checks covered the following paths. The standard CI run does not download models or exercise third-party provider accounts.

- A managed Python engine and local BGE model produced 512-dimensional vectors in SQLite. Semantic recall returned `managed-vector-rrf`.
- A local OpenAI-compatible HTTP endpoint backed by BGE ONNX served remote indexing and recall. External vendor authentication remains unverified.
- Browser checks covered 15 workbench pages, conversation flow and mobile layout. The current automated suite checks HTTP behavior separately.

The [client reference](integrations.md) includes DSH, Claude Code, TRAE, Qoder, WorkBuddy and OpenCode templates. They have not all been tested in their respective clients. The concurrent write test covers private memory indexing only. Run model migrations and restores from one process at a time.
