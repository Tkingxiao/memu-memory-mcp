# Maintenance

## Source Changes

Keep changes inside the existing ownership boundaries. `lib/` adapts the core to MCP and local HTTP. `core/` is the portable memory engine snapshot. Do not silently merge neighboring `dsh-memu-memory` changes into the core.

When a user explicitly requests a core update, inspect the source version and license, run `npm run sync:core -- <source>`, review all copied files, regenerate the hash manifest, and inspect the final diff. Normal feature work should not need `sync:core`.

## Client Configuration

Examples are opt-in project templates. The Codex example must remain disabled by default, must not include `--webui`, and should require approval for writes. Do not edit a user's global Codex or Claude configuration unless the user specifically asks for that change. Never add secret tokens or a live data directory to examples.

## Documentation

Keep the README short and task-oriented. Put client setup, privacy boundaries, data layout and WebUI workflow in their dedicated docs. Update the capability table only after actual evidence; distinguish local contract tests from external provider authentication.

`CHANGELOG.md` is a scaffold until a formal release is prepared. At release preparation, write user-visible changes under a version/date heading, then update package version and installation instructions together.

## Generated Files

Do not commit `.local-data/`, model or engine downloads, logs, browser profiles, `node_modules/`, npm cache, temporary installations or packed `.tgz` files. Keep reports and screenshots out of source control unless they become maintained documentation assets.
