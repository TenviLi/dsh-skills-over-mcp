# Changelog

## 1.0.0

First release.

- Reads the skills an MCP server publishes with the Skills extension (SEP-2640) and registers them as a skill provider, so they load through the same `skill` tool as the ones on disk.
- Verifies every load: SHA-256 and size against the entry's manifest, and the `SKILL.md` front matter field by field. A mismatch refreshes that one skill with `skills/get` and reads again.
- Writes a loaded skill's files under a cache once checked, so a body that references `references/…` resolves against real files.
- Settings section with an audit panel: negotiated revision per server, extension and `directoryRead` state, per-skill files with digest prefixes, front matter, and use counts. Loads and verifications can be triggered from there, including by URI.
- Configuration: per-server include/exclude, skill cap, timeout and headers, plus namespace, materialization, generated-skill policy, cache directory, refresh interval and description budget. A `Config` schema makes the harness render and validate it.
- Read-only routes: `GET /api/dsh-skills-over-mcp/status`, `GET /api/dsh-skills-over-mcp/config`, `POST /api/dsh-skills-over-mcp/act`.
- Streamable HTTP and stdio, in both protocol eras.
