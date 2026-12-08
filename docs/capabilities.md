# Portable Feature Acceptance

This table tracks the independent MCP/WebUI implementation. A feature is accepted
only after its portable runtime path has been exercised; copied source is not a pass.

| Capability | Status | Verification |
| --- | --- | --- |
| Memory CRUD, provenance, layers, dates and commitments | Accepted | MCP integration and real stdio client tests pass |
| Library scopes and read-only mode | Accepted | Scope isolation and read-only tests pass |
| Engine installation and lifecycle | Accepted | Managed engine installed and reported healthy in the local data root |
| Local embedding runtime, model installation, indexing and retrieval | Accepted | 512-dimension BGE embeddings persisted in SQLite; semantic route returned `managed-vector-rrf` |
| Remote embedding configuration, health and indexing | Accepted for OpenAI-compatible endpoints | After setting both JS and Python config paths, a local HTTP endpoint backed by real BGE ONNX passed indexing and semantic recall; external vendor auth was not tested |
| Independent WebUI pages and layout | Accepted | 15 pages, conversation flow and mobile layout passed previously; lazy startup and authenticated link are covered by the current lifecycle test |
| Archive restore, reviews, import/export and backups | Accepted | Portable management tests pass |
| Graph, entities, relationships and lexicon | Accepted | Portable management tests pass |
| Media import, original files, previews and ZIP bundles | Accepted | Media round-trip test passes |
| Portable conversations and consolidation | Accepted | Supplied transcript, deduplication and background job tests pass |
| Global curation | Accepted | Evidence-grounded commit test passes |
| Maintenance and diagnostics | Accepted | Review and maintenance evidence tests pass |
| Codex MCP project opt-in and semantic recall | Previously accepted | Codex CLI called status, library list and vector-backed recall before the global entry was removed; the project example is now disabled by default |
| Production package smoke | Accepted | Version `0.2.0` installed outside the workspace after adding the on-demand WebUI tool; MCP discovery, write and recall passed |

The current WebUI lifecycle is covered by a dedicated test. Codex config parsing is checked in an isolated `CODEX_HOME`; the real Codex memory recall was verified before the global registration was removed.

MCP does not grant access to a client's chat history, model credentials or pre-step
hooks. Portable conversation ingestion/context tools supply the corresponding data;
automatic prompt injection requires the client's own supported hooks. No DSH process
or API is required.
