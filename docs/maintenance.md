# Maintenance

## Source Changes

Keep changes inside the existing ownership boundaries. `lib/` adapts the core to MCP and local HTTP. `core/` is the portable memory engine snapshot. Do not silently merge neighboring `dsh-memu-memory` changes into the core.

When a user explicitly requests a core update, inspect the source version and license, run `npm run sync:core -- <source>`, review all copied files, regenerate the hash manifest, and inspect the final diff. Normal feature work should not need `sync:core`.

## Client Configuration

Examples are host-specific templates and must stay inactive until the user approves the relevant scope. Do not put `--webui` in the default templates. Keep real data paths and tokens out of shared configuration. Never edit a user's client configuration unless the user specifically asks for that change.

## Documentation

Keep the README task-oriented. Put detailed client setup, multi-harness comparisons, privacy boundaries, data layout and WebUI workflow in their dedicated docs. Update the capability table only after actual evidence; distinguish configuration templates from tested host integration and local contract tests from external provider authentication.

`CHANGELOG.md` is a scaffold until a formal release is prepared. At release preparation, write user-visible changes under a version/date heading, then update package version and installation instructions together.

## Generated Files

Do not commit `.local-data/`, model or engine downloads, logs, browser profiles, `node_modules/`, npm cache, temporary installations or packed `.tgz` files. Keep reports and screenshots out of source control unless they become maintained documentation assets.
