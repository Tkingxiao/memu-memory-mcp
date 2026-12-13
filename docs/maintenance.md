# Maintenance

## Verify a checkout

Use Node.js 22 or 24 and run these commands from the repository root.

```sh
npm ci
npm run build
npm run check
npm test
npm run test:package
```

| Command | What a pass establishes |
| --- | --- |
| `build` | Every file in `core/` except the manifest matches its recorded SHA-256. Missing and extra files fail the check. Known text files use LF for comparison. Binary files are hashed byte for byte. |
| `check` | The adapter passes syntax checks and its memory entry point and runtime load without DSH. |
| `test` | Service, client templates, shared storage, conversations, administration and workbench tests pass. The Codex configuration test skips when the CLI is absent. |
| `test:package` | A temporary installation outside the checkout, with production dependencies and install scripts disabled, can build, start, discover tools, write and recall a memory. |

[CI](https://github.com/Tkingxiao/memu-memory-mcp/actions/workflows/ci.yml) runs the first four steps on Windows and Ubuntu, followed by package verification on Ubuntu. See [capabilities](capabilities.md) for optional model and browser checks.

## Update the bundled core

Normal builds use the checked-in core. For an intentional upstream update, first review the [current source pin and adaptations](porting-audit.md).

1. Check out a published upstream tag in a clean, separate directory. Verify its commit, package version and license before importing.
2. Run `npm run sync:core -- /absolute/path/to/upstream` in a clean MCP checkout. The script copies `lib/`, `requirements.lock` and `LICENSE`, then writes core package metadata and an initial manifest.
3. Compare the resulting file list with the selected tag. The import overlays existing files. Review removed upstream files and `assets/` separately. Reapply the standalone changes for host imports, media and summary connections where still needed.
4. Record the upstream repository, exact commit and adaptations in `core/snapshot.json`. Run `npm run snapshot` after reviewing the changes. Inspect `git diff -- core` and `git status --short` for unexpected files. A hash mismatch during an ordinary build calls for inspection before regenerating the manifest.
5. Run the full checks above and update the source links in both READMEs and the porting audit.

## Distribution

Keep client examples scoped to an approved project or launch. Use placeholders for local paths. Keep real data, API settings, logs, browser profiles, model downloads, dependencies and packed archives out of commits. Check the package inventory with `npm pack --dry-run`.

The repository is public. The npm package is unreleased. Keep `CHANGELOG.md` as a scaffold until release preparation, then update the version, installation instructions and release notes together.
