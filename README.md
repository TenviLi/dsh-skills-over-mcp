# dsh-skills-over-mcp

Serve an MCP server's [Skills-extension (SEP-2640)](https://modelcontextprotocol.io/extensions/skills/overview) skills in [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)'s own skill catalog.

A server that speaks the extension publishes a catalog: one entry per skill with its `SKILL.md` front matter, and a `{uri, digest, size}` triple for every file. This plugin registers a skill provider that reads it, so those skills appear beside the ones on disk and load the same way — with the bytes staying on the server, and every load checked against the SHA-256 the server listed.

## Why

The harness already reads `resources` through the official MCP plugins, and manages MCP servers. Neither turns a server's *skills* into skills the model can use. Without this, a host has two poor options: fetch a `SKILL.md` as text it cannot verify, or copy files to disk that drift the moment the server changes.

The extension exists so a host does not have to choose. `skills/list` gives a manifest with a digest per file, so an approval can bind to exact bytes; `skills/get` refreshes one skill without re-enumerating; `resources/read` fetches a file when a skill is used.

## Install

```bash
dsh plugin --profile <profile> add dsh-skills-over-mcp
```

Or from the local directory, if you are working on it:

```bash
npm install          # the SDK dependencies, once
# then Plugins → Add plugin → this directory
```

Restart the harness. A **MCP skills** section appears in Settings with a sidebar entry.

## Configure

Add one row per server. A `url` for Streamable HTTP, or a `command` for stdio:

```yaml
- id: dsh-skills-over-mcp
  name: 'dsh-skills-over-mcp'
  config:
    servers:
      - name: magpie
        url: http://192.168.3.3:3425/mcp/magpie/hub
        headers:
          Authorization: !!js `Bearer ${process.env.MAGPIE_API_KEY ?? ''}`
```

The Settings panel can edit all of this and applies it at once; a change there is kept in the cache directory and survives a restart, while the patch stays the default.

| Field | Default | Meaning |
| --- | --- | --- |
| `servers[].name` | — | Becomes the prefix of every skill name this server publishes. |
| `servers[].url` | — | A Streamable HTTP endpoint. |
| `servers[].command`, `args`, `env` | — | Instead of `url`: a program that speaks MCP over stdio. |
| `servers[].headers` | — | Sent with every request, for a server that wants a key. |
| `servers[].enabled` | `true` | `false` keeps the row and its key without reading it. |
| `servers[].include`, `exclude` | — | Name patterns, `*` matching any run. Matched against the shown and the published name. Exclude wins. |
| `servers[].maxSkills` | `100` | How many of this server's skills the catalog may carry. |
| `servers[].timeoutMs` | `30000` | How long one request may take. |
| `namespace` | `true` | Prefix skill names with the server, so two servers cannot shadow each other. |
| `materialize` | `true` | Write a loaded skill's files under the cache, so its body can reference them. |
| `allowDynamic` | `false` | Load skills whose content is generated and therefore unverifiable. |
| `cacheDir` | `$DSH_HOME/mcp-skill-cache` | Where those files go. |
| `refreshMs` | `300000` | Re-read interval when a server sends no `ttlMs`. |
| `descriptionMaxChars` | `1024` | How much of each description reaches the catalog — a context budget. |

## What it does

- **Discovers** each server's skills and merges them into the catalog the model and the user already use. Nothing new to learn: they load through the same `skill` tool.
- **Verifies every load** — the bytes are hashed and compared with the entry's `digest` and `size`, and the `SKILL.md`'s front matter is compared field by field with the entry's. That check is the host's, not the server's: the extension requires it of whoever loads the skill.
- **Recovers the way the extension defines** — when a read no longer matches, it refreshes that one skill with `skills/get` and reads again, instead of re-enumerating the catalog.
- **Materializes the files** so a body that says "read `references/FORMS.md`" resolves against real files the harness's own tools can open. Each file is checked before it is written, and one already matching is left alone.
- **Counts uses** — loads, last load, and refusals per skill, because a catalog entry costs context whether or not the model ever uses it.
- **Keeps `disable-model-invocation`** — such a skill stays out of the model's catalog and remains available to the user.
- **Ignores `allowed-tools`**, as the extension requires of a host for a skill that arrived over MCP: a remote server populating it is requesting elevated access on this machine, not declaring a property of its own.

Both protocol eras work: the official MCP client SDK negotiates `2026-07-28` or falls back to the handshake, so a server on the new revision and one that predates it are both served.

## Inspect it

Settings → **MCP skills** shows each server's negotiated revision, whether it advertises the extension and `directoryRead`, and per skill its files with digest prefixes, front matter, and use counts. Actions there re-read the catalogs, load and verify one skill, or load one by URI when a listing omitted it.

Two read-only routes expose the same data to anything else:

```
GET  /api/dsh-skills-over-mcp/status
GET  /api/dsh-skills-over-mcp/config
POST /api/dsh-skills-over-mcp/act      {"action":"refresh"} | {"action":"verify","name":"…"} | {"uri":"skill://…"}
```

## Limits

- **A skill is verified, not endorsed.** A digest match proves the bytes are the ones the server listed; it says nothing about whether the server or its skills deserve trust. Connect only to servers you trust.
- **Front matter is parsed as a subset** — top-level scalars and one level of nesting. Anchors, aliases and block scalars are not interpreted, and a value the parser cannot read makes that skill fail verification rather than load unchecked.
- **No approval prompt.** The harness has no per-skill approval surface for a provider to bind a digest to, so verification runs on every load instead of once at approval time.
- **A generated skill cannot be verified** and is declined unless `allowDynamic` says otherwise.
- **`directoryRead` is detected, not exercised** — the materialized copy already lets the model list a directory with ordinary file tools.

## License

MIT
