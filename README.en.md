<div align="center">

<img src="icon.svg" width="88" height="88" alt="MCP skills">

# dsh-skills-over-mcp

[简体中文](README.md) · [**English**](README.en.md)

[![npm](https://img.shields.io/npm/v/dsh-skills-over-mcp?color=2f81f7)](https://www.npmjs.com/package/dsh-skills-over-mcp)
[![downloads](https://img.shields.io/npm/dm/dsh-skills-over-mcp)](https://www.npmjs.com/package/dsh-skills-over-mcp)
[![ci](https://github.com/TenviLi/dsh-skills-over-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/TenviLi/dsh-skills-over-mcp/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/dsh-skills-over-mcp)](https://github.com/TenviLi/dsh-skills-over-mcp/blob/main/LICENSE)
[![stars](https://img.shields.io/github/stars/TenviLi/dsh-skills-over-mcp)](https://github.com/TenviLi/dsh-skills-over-mcp/stargazers)
[![node](https://img.shields.io/badge/node-%E2%89%A522-1f883d)](https://www.npmjs.com/package/dsh-skills-over-mcp)

Serve an MCP server's [Skills-extension (SEP-2640)](https://modelcontextprotocol.io/extensions/skills/overview) skills<br>
in [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)'s own skill catalog.

</div>

A server publishes a catalog: one entry per skill with its `SKILL.md` front matter, and a `{uri, digest, size}` triple for every file. This plugin registers a skill provider that reads it — so those skills appear beside the ones on disk and load the same way, with the bytes staying on the server, and every load checked against the SHA-256 the server listed.

![How a server's skill reaches the harness](assets/how-it-works.svg)

## Why

The harness already has two MCP plugins: **MCP resources** (reads `resources`) and **MCP server management** (configures servers, reports their state). Neither touches the *skill* concept.

Without this plugin a host has two poor options:

- **Fetch the `SKILL.md` as text** — nothing to verify it against. The user approved a string; when the server changes the content, that approval silently carries over.
- **Copy the files to disk** — they drift the moment the server changes, so something has to run on a schedule, and the copy is no longer the skill the Library holds.

The extension exists so a host does not have to choose: `skills/list` gives a manifest with a digest per file, so an approval can bind to exact bytes; `skills/get` refreshes one skill without re-enumerating; `resources/read` fetches a file when a skill is used.

## Install

One package ships everything (the skill provider, the Web GUI settings section, and three read-only routes):

```sh
dsh plugin --profile web add dsh-skills-over-mcp         # from npm
# or straight from git:
dsh plugin --profile web add github:TenviLi/dsh-skills-over-mcp
```

Restart `dsh web`. The settings panel gains an "MCP skills" section, and the sidebar gains its entry.

> **Desktop app**: the `desktop` profile is managed exclusively by the Electron application, and the CLI refuses it (`profile "desktop" is managed exclusively by the Electron application`). Use **Plugins → Add plugin** and give `dsh-skills-over-mcp`.
>
> **Local directory, while developing**: the directory is linked rather than copied, so run `npm install` first, then pick the directory in the interface.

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
          Authorization: 'Bearer ${MAGPIE_API_KEY}'
```

**The Settings panel edits all of it and applies at once**; a change made there is kept in the cache directory and survives a restart, while the patch stays the default.

> [!NOTE]
> **Configured separately from the two shipped MCP plugins.** Those cover reading `resources` and managing server connections; a server this plugin should read skills from is named again here. The reason is concrete: their server list lives in each plugin row's `config`, and DSH gives a third-party plugin no way to enumerate another plugin's configuration — only its own row.
>
> The key itself can live in one place: **a `headers` value supports `${NAME}`, expanded from the environment**, so the patch holds a name rather than the secret. A name that is not set is left exactly as written, rather than becoming an empty string.

### Global

| Field | Default | Meaning |
| --- | --- | --- |
| `verifyEveryLoad` | `true` | Hash and compare on every load. Off verifies a version once and trusts it afterwards |
| `namespace` | `true` | Prefix skill names with their server, so two servers cannot shadow each other |
| `materialize` | `true` | Write a loaded skill's files under the cache, so its body can reference them |
| `allowDynamic` | `false` | Let the **user** load a generated skill; the model never starts one |
| `newSkills` | `'review'` | Trust policy: `trust` never gates, `review` marks without gating, `pin` waits for each revision (old `on`→`trust`, `quarantine`→`pin`) |
| `maxSkillBytes` | `65536` | Refuse a body larger than this — the body goes straight into the context |
| `cacheDir` | `$DSH_HOME/mcp-skill-cache` | Where those files go; in `~/.dsh/mcp-skill-cache` when `DSH_HOME` is unset |
| `cacheMaxBytes` | `268435456` | Ceiling for the cache; the least recently written skill is dropped past it. `0` is unbounded |
| `refreshMs` | `300000` | Re-read interval when a server sends no `ttlMs` |
| `catalogCacheMs` | `30000` | The longest a catalog is reused without asking again; `0` disables reuse. **The lower of this and the server's `ttlMs`** |
| `descriptionMaxChars` | `1024` | How much of each description reaches the catalog — a **context budget** |
| `audit` | `true` | Record every call and what each server answered |
| `auditMaxEntries` | `500` | How many records the ring holds; the oldest are dropped |
| `auditFile` | — | A JSONL file to mirror into; empty keeps it in memory |
| `auditBodies` | `false` | Record reply payloads too, with secret-bearing fields redacted |

### Per server

| Field | Default | Meaning |
| --- | --- | --- |
| `name` | — | Becomes the prefix of every skill name this server publishes |
| `url` | — | A Streamable HTTP endpoint |
| `command` / `args` / `env` | — | For stdio, instead of `url` |
| `headers` | — | Sent with every request, such as a gateway key |
| `enabled` | `true` | `false` keeps the row and its key without reading it |
| `include` / `exclude` | — | Name patterns, `*` matching any run; matched against the shown and the published name; `exclude` wins |
| `userOnly` | — | Name patterns the model may not start; the user still can |
| `maxSkills` | `100` | How many of this server's skills the catalog may carry |
| `rank` | `600` | Name precedence: of two sources offering one name, the lower rank wins |
| `maxFileBytes` | `0` | Skip a skill with a file larger than this; `0` uses the specification's 16 MiB |
| `timeoutMs` | `30000` | One request's timeout |
| `retries` | `1` | How many times a failed call is tried again; each wait doubles |
| `retryDelayMs` | `400` | The first retry wait |

## What it does

### 🔍 Discovery and loading

- Reads every page of `skills/list` and merges them into the catalog the harness **already** has — nothing new to learn, the model loads them with the same `skill` tool.
- Re-reads when the server's `ttlMs` is up; the panel can re-read on demand, or load one skill at a time.
- A listing may be partial, so **a known URI is enough to load one**, whether or not it was listed.
- Speaks Streamable HTTP or stdio; the official MCP client SDK negotiates the era (`2026-07-28`, falling back to the handshake).

### ✅ Trust policy

**The trust boundary is the server you connected, not each revision** — a skill is prompt text, not code, so it cannot exceed the tool permissions the session already has; and approving what you cannot see is a formality.

| `newSkills` | first sighting | later revisions |
| --- | --- | --- |
| `trust` | enters | enters, unmarked |
| **`review` (default)** | enters, marked **new** | accepted, marked **unread** |
| `pin` | waits for approval | waits for approval |

A change is a **reading record**, not a gate: the panel shows how many revisions nobody has read, with one click to clear the count. It records that you looked, not that you permitted.

### ✅ Consent (under `pin`)

- **Approve all, per server, in two steps.** The pending count gets its own banner rather than sharing the server's header row, and states both the count and *as of when*. The first click names the count and says that anything added later is counted separately; the second does it. Not a modal: focus-stealing dialogs are the wrong shape for a reversible action.
- **Following:** a per-skill delegation that accepts future revisions without asking. The other levels are per revision — strict, and exhausting for a server one actually trusts. Each accepted revision is still recorded, the row stays marked, and it is reversible.
- **A new skill can arrive quarantined** (`newSkills: 'quarantine'`): it appears in the catalog, but the model has no way to start it until you approve it. Deliberately not a modal — a prompt during a task is worse than a marker in a list.
- **Approval binds to a revision, not to a name.** A revision covers every file's uri, digest and size, sorted, so a server adding, removing, renaming or rewriting any file makes the old approval inapplicable and the skill returns to pending. Verified end to end: approve one skill, change a byte on the server, and it is pending again.
- Approvals live in `approvals.json` beside the configuration. Re-quarantining everything on restart would train people to approve without reading.
- **A generated skill is never model-invocable**: it has no revision, so nothing can be bound to it. `allowDynamic` means the user may load one, not that the model may start one.

### 🛡 Integrity

- **Every load is checked**: SHA-256 over the bytes, the byte count, and the `SKILL.md` front matter compared **field by field** with the entry. That is the host's obligation under the specification, not the server's.
- On a mismatch it recovers the way the specification defines: `skills/get` refreshes **that one** skill, then it reads again — never a re-enumeration of the catalog.
- **Verify-once is available** (`verifyEveryLoad: false`): it skips the hash on every load, at the cost of not noticing content that changes later. Trust is keyed by `uri@digest`, so a manifest that moves to a new digest is checked again — it is not keyed by time or by count.
- A generated skill (`"resources": "dynamic"`) publishes no digest and is **declined by default**; `allowDynamic` admits it.
- A skill with `disable-model-invocation` stays out of the model's catalog and remains available to the user.
- `allowed-tools` is **ignored** — the specification requires a host to ignore it for a skill that arrived over MCP; a remote server filling it in is asking for elevated access on this machine.

### 📁 Files

- Verified files are written to a cache, so a body that says "read `references/FORMS.md`" resolves against something the harness's own file tools can open.
- A file already matching is **not fetched again**; one that no longer matches is.
- If they cannot be written, the skill is still readable and verified — only the reason is reported.

### 🏷 Naming and filtering

- Skill names get a `<server>-` prefix by default, so two servers cannot shadow each other; `rank` decides a name two of them both offer.
- `include`/`exclude` globs filter by name, matched against both the shown and the published name; `exclude` wins.
- A per-server `maxSkills` cap and a global `descriptionMaxChars` budget — **a catalog entry costs context whether or not it is ever used**, and these two are what control that cost.

### 📊 Observability

- **An audit log** of every JSON-RPC call: which revision `server/discover` negotiated, how many skills and files `skills/list` returned, which URI `resources/read` fetched and how large it was, whether verification passed or was refused, how many files were written — each with its duration.
- A ring buffer (500 by default), optionally mirrored to JSONL, one object per line, which `jq` and any log shipper already read.
- **A key is recorded by name, never by value**: a gateway key in a request header never reaches the log, and payloads are off by default — when on, fields such as `authorization`, `token`, `api-key` and `cookie` are replaced first.
- **The catalog is reused**: `ttlMs` is the server's own statement of how long its listing may be kept, so reuse is sanctioned rather than assumed. The window is `min(ttlMs, catalogCacheMs)` — a server saying zero is never second-guessed, and the local ceiling stops a server claiming an hour from hiding a new skill for an hour. The panel's re-read and `invalidate()` go straight through.
- **What the catalog costs is visible**: the header shows the whole catalog's token estimate, how many skills were never loaded, and how many changed. Each row carries its own cost and load count.
- **One-click exclude** for a skill that is never used or expensive: the pattern goes into that server's `exclude` and the skill leaves the catalog at once; delete the pattern to bring it back.
- **Content-change detection**: the digest signature of each skill is remembered, so a server rewriting one shows as `● changed` with the previous and current digest, and is written to the audit log. The baseline is in memory, so a restart rebuilds it rather than reporting everything as changed.
- **Pull**: fetch every skill of a server (or of all of them) into the cache, checked, so a first real use does not wait on the network.
- **The cache has a ceiling, with LRU eviction**: room is made before writing, oldest mtime first — touched on every write, and it survives a restart. Eviction is always safe because a materialized skill is derived: the body is read from the server on every load. A skill larger than the whole budget is not written but still loads, since the body is what the model needs. A large catalog costs nothing until a skill is used, because files are written on load.
- **The server list has a code view**: the form and the JSON are two renderings of one state, switched by a segmented control. The JSON comes in **two shapes** — *full (this plugin)* keeps the policy fields, *portable (MCP)* is the `mcpServers` block with connection data only, ready to paste into any MCP client. Import accepts both, and a bare name map too.

> [!IMPORTANT]
> **A paste does not erase your policy.** For a server that already exists, the pasted connection takes effect and **every policy field the block does not mention is kept** — the `url` moves, `enabled`/`exclude`/`maxSkills` do not. A server the text stops mentioning is still removed, because the code view edits the whole list, but the counts for `added / updated / policy kept / removed` appear before you save, with the names on hover.
- **Read the body and its directory**: each skill row has "View body" — a **tree** on the left (foldable, files before folders) and a **line-numbered read-only view** on the right. Every file in the manifest can be opened, each verified against its entry; a uri outside the manifest is refused. A changed body shows `+`/`−` per line against the last reviewed revision. JSON is re-indented, a binary is reported by size. **Not an editor**: the content belongs to a server, and editing it would imply an ownership the user does not have.
- **The cache, listed**: what has been materialized, with its file count, size and write time, removable one at a time or wholesale — removing one leaves the catalog alone, and the next load fetches it again.
- **A connectivity probe**: one click times reaching each server and a `skills/list` round trip, kept on its card, with the last twenty samples. A catalog says what a server published; a probe says whether it is healthy **now**.
- **Loads, last load and refusals** per skill.
- The panel shows each server's negotiated revision, whether it advertises the extension and `directoryRead`, and per skill its file table (with digest prefixes) and front matter.
- Three read-only routes expose the same data to scripts: `status`, `config`, `act`.

### ⚙️ Configuration

- **Sixteen settings**, editable in the panel, applied immediately, kept across restarts; a `Config` schema lets the harness render and validate a native form.
- What the panel saves lives in the cache directory, with the profile's patch as the default.

## Settings panel

<img src="assets/panel.png" alt="The MCP skills settings panel: totals, a server with its skill table, and the configuration form" width="880">

Settings → **MCP skills**, in three pages split by **what you came to do** rather than by object:

| Tab | The question it answers | What is there |
| --- | --- | --- |
| **Skills** | What is in the catalog, is it healthy, is it worth the context? | Catalog cost, totals, each server with its skill table, load by URI |
| **Configure** | How does it connect, how does it behave? | Server form, behaviour toggles, advanced (cache, interval, description cap, audit), one save |
| **Diagnostics** | Something is wrong — what happened? | The audit log, the cache inventory |

A server appears on both Skills and Configure, and those are two different jobs: one is "what state is it in and what is it costing", the other is "I want to change it". Putting them on one page is what made the old layout a long scroll.

On Skills: the cards at the top are the totals; the server row carries its negotiated revision, whether it advertised the Skills extension, and `directoryRead`; the table gives each skill its file count, size, digest prefix and load count, and expanding a row shows its full front matter.

Three buttons, three different jobs — deliberately not one:

| Button | What it does | Talks to servers |
| --- | --- | --- |
| **Refresh** | Re-reads the numbers on this page | No |
| **Re-read catalogs** | Asks each server to enumerate again (one `skills/list` each) | Yes |
| **Prefetch** | Downloads the listed skills' files into the cache; the catalog is unchanged | Yes |

A skill row can also be **loaded and verified** on its own, or **loaded by URI** when a listing was partial or absent.

The same data is readable over routes, for a script or a support thread:

```
GET    /api/dsh-skills-over-mcp/status
GET    /api/dsh-skills-over-mcp/config
POST   /api/dsh-skills-over-mcp/act    {"action":"refresh"}
                                       {"action":"verify","name":"…"}
                                       {"uri":"skill://…/SKILL.md"}
                                       {"action":"probe"} | {"action":"probe","name":"…"}
                                       {"action":"pull"} | {"action":"pull","name":"…"}
GET    /api/dsh-skills-over-mcp/log    ?limit=&kind=&server=&level=&since=
DELETE /api/dsh-skills-over-mcp/log    forget the records held in memory
GET    /api/dsh-skills-over-mcp/cache  what is materialized, and how large
DELETE /api/dsh-skills-over-mcp/cache  ?server=&skill= one, a server, or all
```

## Conformance

Checked against the 54 host obligations in SEP-2640: **50 met, 4 partial, 2 not met**, with the evidence and the two failures written out — [docs/CONFORMANCE.md](docs/CONFORMANCE.md).

## Limits

> [!WARNING]
> **Verified is not endorsed.** A digest match proves the bytes are the ones the server listed; it says nothing about whether the server or its skills deserve trust. Connect only to servers you trust — this is not provenance.

- **Front matter is parsed as a subset**- **Front matter is parsed as a subset**: top-level scalars and one level of nesting. Anchors, aliases and block scalars are not interpreted, and a value the parser cannot read makes that skill **fail verification** rather than load unchecked.
- **No approval prompt.** The harness has no per-skill approval surface for a provider to bind a digest to, so verification runs on every load instead of once at approval time.
- **A generated skill cannot be verified** unless `allowDynamic` allows it.
- **`status.json` is written only when it changed**: one disk write per listing, and a listing may happen every turn.
- **`verifyEveryLoad: false` is a real trade**: it replaces "prove the bytes every load" with "this version was proven once". A verified version swapped out and its manifest updated to match will **not** be caught. The default verifies every load, for the reason in the warning above.
- **The log records server addresses** (never header values). Read it before pasting it somewhere.
- **`directoryRead` is detected, not exercised** — the materialized copy already lets the model list a directory with ordinary file tools.

## Development

```bash
npm install            # dependencies (prepare builds the browser half)
npm run build          # tsdown: src/client/index.jsx → lib/client.js
npm test               # node --test, 97 checks
npm run test:watch     # while editing
npm run test:coverage  # Node's own coverage, no extra dependency
npm run test:render    # vitest + jsdom: mounts the settings page
```

Tests run on Node's built-in `node --test` rather than vitest: the plugin is plain JavaScript with no build, and `node --test` already gives grouping, `--watch` and `--experimental-test-coverage`.

What the suite protects is the path that decides whether a skill loads:

| File | What it covers |
| --- | --- |
| `verify.test.mjs` | Digest, size and field-by-field front matter; generated skills and a missing entry |
| `frontmatter.test.mjs` | The parsed subset: nesting, CRLF, quotes/numbers/booleans, comments |
| `digest.test.mjs` | The `sha256:` form, over raw bytes rather than a string |
| `config.test.mjs` | The `Config` defaults — what a fresh install runs on |
| `audit.test.mjs` | The ring's bound, redaction, the JSONL mirror, a write failure reported once |
| `routes.test.mjs` | The three documented routes, including that config reads back as written |
| `stdio.test.mjs` | **A real child process** over stdio: connect, list, load and materialize, and a missing binary that fails without hanging |
| `hygiene.test.mjs` | The token estimate, the digest signature, a rewrite being recorded |
| `retry.test.mjs` | An answered error is not retried: a numeric code means a reply arrived |
| `provider.test.mjs` | **An in-process fake MCP server** through discovery, verification and materialization; a path that leaves the skill folder, tampered bytes, and the conformance suite's `no-prefetch` rule |

The fake server in `provider.test.mjs` answers only the extension's methods, and exists to prove the two things that must not go wrong: a file the manifest names outside the skill is **not written**, and a skill whose bytes no longer match its digest is **not loaded**.

Layout:

| File | Role |
| --- | --- |
| `index.js` | Host half: skill provider, materialization, status/config/act routes, `Config` schema |
| `mcp.js` | The official MCP client, plus the SHA-256 / size / frontmatter check |
| `audit.js` | The audit log: ring buffer, redaction, JSONL mirror |
| `src/client/index.jsx` | The browser half's source (JSX): three tabs, audit panel, forms |
| `lib/client.js` | The built artifact `exports["./client"]` points at |
| `scripts/to-jsx.mjs` | The one-off `h()` → JSX conversion, kept for the record |
| `docs/DETAIL.md` | The detail page shown in Plugin Manager |
| `test/*.test.mjs` | `node --test` cases, including the in-process fake server |

## Contributing

Say what went wrong; a complete report is not a precondition. The single most useful thing is usually that server card in the settings panel — it records the negotiated revision, whether the server advertised the Skills extension, and the error text when something failed. Paste that and it locates far more than "it does not work".

If the problem is on the server's side, include its `server/discover` and `skills/list` replies, with keys and addresses redacted. The specification's edge cases are where this plugin is most likely to be wrong, and a real response beats a description of one.

Change the code directly — you do not need an issue first. One request: when you add a verification rule, add a case with it. The ones already in `test/verify.test.mjs` are the template, each standing for a specific way to be wrong — refused when it should have admitted, or admitted when it should have refused. The suite runs in seconds, and a case costs far less than the regression it stops.

For a change to protocol behaviour, say what it rests on: which sentence of SEP-2640, or which scenario in the conformance suite. This plugin's value is that it keeps to the rules, not that it does more.

## License

[MIT](LICENSE)
