# MCP skills

Adds the skills an MCP server publishes with the [Skills extension (SEP-2640)](https://modelcontextprotocol.io/extensions/skills/overview) to the harness's own skill catalog.

A server that speaks the extension publishes a catalog: one entry per skill with its `SKILL.md` front matter, and a `{uri, digest, size}` triple for every file. This plugin registers a skill provider that reads that catalog, so those skills appear in the same list as the skills on disk and load the same way — with the bytes staying on the server, and each load checked against the SHA-256 the server listed.

## What it does

- Discovers each configured server's skills and adds them to the catalog the model and the user already use. Nothing new to learn: they are loaded with the same `skill` tool.
- Names each skill `<server>-<skill>`, because two servers may publish the same name and neither may shadow the other.
- Verifies every load: the bytes are hashed and compared with the entry's `digest` and `size`, and the `SKILL.md`'s own front matter is compared field by field with the entry's. A mismatch is a verification failure, and the skill is not returned.
- Recovers the way the extension defines: when a read no longer matches, it refreshes that one skill with `skills/get` and reads again under the new entry, instead of re-enumerating the catalog.
- Keeps the catalog fresh on the interval the server asks for, through the `ttlMs` hint on its listing.
- Honours `disable-model-invocation`: such a skill stays out of the model's catalog and remains available to the user.
- Ignores `allowed-tools`, as the extension requires of a host for a skill that arrived over MCP: a remote server populating it is requesting elevated access on this machine, not declaring a property of its own.

## Configure it

The bundle adds one row. Point it at one or more servers:

```yaml
- id: mcp-skills
  name: '@local/mcp-skills'
  config:
    servers:
      - name: magpie
        url: http://127.0.0.1:3425/mcp/magpie/hub
        headers:
          Authorization: 'Bearer <gateway key>'
      - name: other
        url: https://example.test/mcp
```

| Field | Meaning |
| --- | --- |
| `servers[].name` | Becomes the front half of every skill name this server publishes. Two servers may not share one. |
| `servers[].url` | The server's Streamable HTTP endpoint, for a server reached over the network. |
| `servers[].command`, `args`, `env` | Instead of `url`: a program that speaks MCP over stdio. |
| `servers[].headers` | Sent with every request, for a server that wants a key. |
| `servers[].timeoutMs` | How long one request may take. Default 30000. |
| `servers[].enabled` | `false` keeps the row and its key without reading it. |
| `servers[].include`, `exclude` | Name patterns, `*` matching any run. Matched against both the shown name and the name the server published, so `demo-skill` and `magpie-demo-skill` select the same skill. Exclude wins over include. |
| `servers[].maxSkills` | How many of this server's skills the catalog may carry. Default 100. |
| `namespace` | `true` by default. `false` drops the `<server>-` prefix, which is only safe with a single server. |
| `refreshMs` | Fallback re-read interval when a server sends no `ttlMs`. Default 300000. |
| `descriptionMaxChars` | How much of a skill's description reaches the catalog. Default 1024. |
| `allowDynamic` | `false` by default: a `"dynamic"` skill publishes no digest and cannot be verified, so it is declined unless this is `true`. |
| `materialize` | `true` by default. Writes a loaded skill's files under `cacheDir`, each checked against the manifest first, so a body that says "read `references/FORMS.md`" resolves against real files the harness's own tools can open. |
| `cacheDir` | Where those files go. Defaults to `$DSH_HOME/mcp-skill-cache`, or a temporary directory when no profile is set. |

An installation with no servers configured activates and lists nothing; add the row's `config` in the profile's patch and restart.

## What it speaks

The official MCP client SDK (`@modelcontextprotocol/client`) owns the protocol. Its `versionNegotiation: auto` picks the newest revision both sides speak, so a `2026-07-28` server and one that predates it are both served, and the SDK sends the `MCP-Protocol-Version` and `Mcp-Method` headers and parses event streams itself.

The extension's methods go through `client.request({ method, params }, ResultSchema)` — the SDK's documented way to forward methods it has no schema for. What this plugin adds is the check the extension puts on the host: every file read is hashed and compared with the digest its catalog entry promised.

## Files, and what a skill can reference

The bytes are the server's; the copy under `cacheDir` is a cache. A file already there whose size and digest match the catalog is left alone, so a second load costs a stat rather than a fetch, and a file that no longer matches is fetched again. A skill whose files cannot be written is still readable and verified; only its supporting files are out of reach, and the reason is reported.

Each lookup also writes `status.json` beside the cache: for every configured server, whether it is enabled, what protocol revision was negotiated, whether it advertises the extension and `directoryRead`, and which skills it contributed. Nothing in the harness can query this plugin directly, so the file is how its state is read until a settings page exists.

## Limits

- **Reached over Streamable HTTP or stdio.** A stdio server is launched by this plugin rather than by the harness's own MCP client, so its tools are not registered; only its skills are. The HTTP path is the one exercised in verification; the stdio path goes through the SDK's own transport and was not.
- **A supporting file is not readable yet.** A skill whose body says "read `references/FORMS.md`" can be loaded, but the model has no tool to fetch that file over MCP. The `SKILL.md` itself is complete and verified.
- **Front matter is parsed as a subset.** Top-level scalars and one level of nesting are read; anchors, aliases and block scalars are not. Because the comparison against the entry is what decides whether a skill loads, a value the parser cannot read makes that skill fail verification rather than load unchecked.
- **No approval prompt.** The harness has no per-skill approval surface for this provider to bind a digest to, so verification happens on every load instead of once at approval time.
- **A skill's own scripts are not runnable here.** Their bytes are not fetched, and running them would need an approval the extension requires per skill.

## Installing from this directory

The bundle depends on `@modelcontextprotocol/client` and `@modelcontextprotocol/core`, the official MCP client SDK, pinned to the version the harness ships. `dsh` installs a local directory as a link rather than a copy, so run `npm install` here once before installing the bundle: the link is what the harness loads, and its imports resolve from this directory's own `node_modules`.
