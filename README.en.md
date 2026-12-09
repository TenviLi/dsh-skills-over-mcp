# dsh-skills-over-mcp

**English** · [简体中文](README.md)

Serve an MCP server's [Skills-extension (SEP-2640)](https://modelcontextprotocol.io/extensions/skills/overview) skills in [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)'s own skill catalog.

A server publishes a catalog: one entry per skill with its `SKILL.md` front matter, and a `{uri, digest, size}` triple for every file. This plugin registers a skill provider that reads it — so those skills appear beside the ones on disk and load the same way, with the bytes staying on the server, and every load checked against the SHA-256 the server listed.

```
server skills/list ──┐
                     ├─▶ verify (sha256 + size + frontmatter)
resources/read ──────┘        │
                              ├─▶ harness skill catalog (loaded by the same `skill` tool)
                              └─▶ cache (so a body can read references/…)
```

## Why

The harness already has two MCP plugins: **MCP resources** (reads `resources`) and **MCP server management** (configures servers, reports their state). Neither touches the *skill* concept.

Without this plugin a host has two poor options:

- **Fetch the `SKILL.md` as text** — nothing to verify it against. The user approved a string; when the server changes the content, that approval silently carries over.
- **Copy the files to disk** — they drift the moment the server changes, so something has to run on a schedule, and the copy is no longer the skill the Library holds.

The extension exists so a host does not have to choose: `skills/list` gives a manifest with a digest per file, so an approval can bind to exact bytes; `skills/get` refreshes one skill without re-enumerating; `resources/read` fetches a file when a skill is used.

## Install

```bash
dsh plugin --profile <profile> add dsh-skills-over-mcp
```

From a local checkout:

```bash
npm install        # the SDK dependencies, once
# then Plugins → Add plugin → this directory
```

Restart the harness. Settings gains an **MCP skills** section with a sidebar entry.

## Configure

One row per server. A `url` for Streamable HTTP, or a `command` for stdio:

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

**The Settings panel edits all of it and applies at once**; a change made there is kept in the cache directory and survives a restart, while the patch stays the default.

### Global

| Field | Default | Meaning |
| --- | --- | --- |
| `namespace` | `true` | Prefix skill names with their server, so two servers cannot shadow each other |
| `materialize` | `true` | Write a loaded skill's files under the cache, so its body can reference them |
| `allowDynamic` | `false` | Load skills whose content is generated and therefore unverifiable |
| `cacheDir` | `$DSH_HOME/mcp-skill-cache` | Where those files go; a temporary directory without a profile |
| `refreshMs` | `300000` | Re-read interval when a server sends no `ttlMs` |
| `descriptionMaxChars` | `1024` | How much of each description reaches the catalog — a **context budget** |

### Per server

| Field | Default | Meaning |
| --- | --- | --- |
| `name` | — | Becomes the prefix of every skill name this server publishes |
| `url` | — | A Streamable HTTP endpoint |
| `command` / `args` / `env` | — | For stdio, instead of `url` |
| `headers` | — | Sent with every request, such as a gateway key |
| `enabled` | `true` | `false` keeps the row and its key without reading it |
| `include` / `exclude` | — | Name patterns, `*` matching any run; matched against the shown and the published name; `exclude` wins |
| `maxSkills` | `100` | How many of this server's skills the catalog may carry |
| `timeoutMs` | `30000` | One request's timeout |

## What it does

- **Discovers** each server's skills and merges them into the catalog the model and the user already use. Nothing new to learn — they load through the same `skill` tool.
- **Verifies every load**: the bytes are hashed and compared with the entry's `digest` and `size`, and the `SKILL.md` front matter is compared **field by field** with the entry's. That is the host's obligation under the specification, not the server's.
- **Recovers the way the specification defines**: when a read no longer matches, it refreshes that **one** skill with `skills/get` and reads again, instead of re-enumerating the catalog.
- **Materializes the files**, so a body that says "read `references/FORMS.md`" resolves against real files the harness's own tools can open. One already matching is not fetched again.
- **Counts uses**: loads, last load and refusals per skill. A catalog entry costs context whether or not it is ever used, so which skills earn that budget is worth knowing.
- **Honors `disable-model-invocation`**: such a skill stays out of the model's catalog and remains available to the user.
- **Ignores `allowed-tools`**, as the specification requires of a host for a skill that arrived over MCP — a remote server populating it is **requesting elevated access on this machine**, not declaring a property of its own.
- **Speaks both protocol eras**: the official MCP client SDK negotiates `2026-07-28` or falls back to the handshake, so a server on the new revision and one that predates it are both served.

## Inspect it

Settings → **MCP skills** shows each server's negotiated revision, whether it advertises the extension and `directoryRead`, and per skill: its file table (with digest prefixes), front matter, and use counts.

From there: re-read the catalogs, load and verify one skill, or **load one by URI** when a listing was partial or absent.

Three routes expose the same data to anything else:

```
GET  /api/dsh-skills-over-mcp/status
GET  /api/dsh-skills-over-mcp/config
POST /api/dsh-skills-over-mcp/act    {"action":"refresh"}
                                     {"action":"verify","name":"…"}
                                     {"uri":"skill://…/SKILL.md"}
```

## Limits

- **Verified is not endorsed.** A digest match proves the bytes are the ones the server listed; it says nothing about whether the server or its skills deserve trust. Connect only to servers you trust.
- **Front matter is parsed as a subset**: top-level scalars and one level of nesting. Anchors, aliases and block scalars are not interpreted, and a value the parser cannot read makes that skill **fail verification** rather than load unchecked.
- **No approval prompt.** The harness has no per-skill approval surface for a provider to bind a digest to, so verification runs on every load instead of once at approval time.
- **A generated skill cannot be verified** unless `allowDynamic` allows it.
- **`directoryRead` is detected, not exercised** — the materialized copy already lets the model list a directory with ordinary file tools.

## Development

```bash
npm install                # dependencies
node test/selftest.mjs     # verification, front matter, naming, config parsing
```

Layout:

| File | Role |
| --- | --- |
| `index.js` | Host half: skill provider, materialization, status/config/act routes, `Config` schema |
| `mcp.js` | The official MCP client, plus the SHA-256 / size / frontmatter check |
| `client.js` | Browser half: the settings page (audit panel and forms) |
| `docs/DETAIL.md` | The detail page shown in Plugin Manager |

## License

[MIT](LICENSE)
