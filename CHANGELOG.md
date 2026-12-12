# Changelog

## 3.6.0

Two answers to "does importing overwrite my settings?" — one was a real defect.

**The defect.** The JSON view replaced the whole list on every keystroke. Paste a
portable block carrying only `url` and you lost every other server *and* the
policy on the one you pasted — silently, because the field simply vanished.

**The rule now.** A pasted block says *where* a server is; this host already knows
*how it treats it*. So a merge: for a name that exists, the pasted value wins
where it speaks and the existing policy fills what it does not mention. A pasted
`url` moves the server; `enabled: false`, `maxSkills`, `exclude` survive a paste
that never mentioned them. A name the text stops mentioning is still removed —
the code view is an editor of the whole list — but the view reports what changed
before you save: `added / updated / policy kept / removed`, with the names on
hover.

- **The switcher is a segmented control**, not three large buttons: one small
  bordered group, the active segment filled, `视图 表单|JSON` and — inside JSON —
  `形态 完整|通用`. Options are labelled by what they select, which is why the
  old labels read backwards once they became options.
- The shape note no longer competes for space: it sits under the switcher, and
  says in one line that portable means connection only.

## 3.5.0
## 3.5.0

A code view for the server list, and a decision about the format.

**The decision, from first principles.** Every MCP client spells servers the same
way — `{"mcpServers": {"<name>": {command, args, env} | {url, headers}}}` — and
the reason it is portable is that it says *only how to reach a server*. This
plugin also carries policy: whether a server is read, which of its skills are
admitted, what they may cost in context, how failures retry. That policy does not
travel between hosts and must not: a pasted block should not arrive carrying a
decision its author never made.

So storage does not change — the array stays, because it is what the `Config`
schema, the routes and every existing config already use, and changing it would
buy nothing. What was added:

- **A form/JSON toggle** over the server list. Two renderings of one state: the
  form edits rows, the code view parses straight back into them, and neither has
  to merge anything on switch.
- **Two shapes of JSON.** *Full (this plugin)* is the lossless array, policy
  included. *Portable (MCP)* is the canonical `mcpServers` block with policy
  dropped, and the view says so, because an export that silently omitted policy
  would look complete.
- **Import accepts either**, plus a bare name map — which is how people usually
  paste a single server — and reports what it could not read instead of
  returning silence.
- Empty collections are dropped from the portable shape: `"args": []` and no
  `args` mean the same thing, and emitting the noise makes a diff between two
  hosts look bigger than it is.

**A build guard, because I shipped a silent no-op.** The `config-format` import
never landed and `tsdown` built happily: 9 KB of absent code, no error. The
bundle check now asserts a marker string from each client module is present, so a
module that is imported but not bundled, or written but never imported, fails
loudly instead of doing nothing.

## 3.4.0
## 3.4.0

A skill is a directory, and the viewer now shows one.

- **Two panes: a tree, and one file at a time.** Files at each level first, then
  folders; directories fold with a chevron; the open file is highlighted. A flat
  list was wrong on its face — `references/FORMS.md` and
  `references/notes/FORMS.md` are different files, and the body is written
  against that structure.
- **Any file in the manifest can be inspected, not only the body.** The inspect
  route takes a `file=` uri, reads it, and verifies the bytes against that entry
  before showing anything. A uri outside the manifest is refused as a
  verification failure, which is what the specification says it is.
- **Line numbers and a diff gutter.** The body of a changed skill shows `+`/`−`
  per line against the revision last reviewed, not just a count.
- **Extension decides the presentation**, borrowed from the ecosystem's
  `registerFileViewer` idea: JSON is re-indented, everything else is shown as
  written. A binary file is reported by size instead of decoded into mojibake.
- **Still not an editor.** Read-only is a decision: the content belongs to a
  server, and editing it would imply an ownership the user does not have.
- The viewer does not depend on `betterSidebar`. Its `registerFileViewer` keys on
  a filesystem path and an extension, and this content is a remote `skill://`
  served by this plugin's own route. Depending on an optional plugin would also
  mean the core feature disappears when it is not installed.

Verified against a four-file skill: the tree lists all four, a nested file reads
back verified, and `skill://multi/etc/passwd` is refused as not in the manifest.

## 3.3.0
## 3.3.0

The one SHOULD that mattered: judging a skill required seeing it.

- **A read-only body viewer.** Read-only is a decision, not a limitation — the
  text belongs to a server, and an editor would imply an ownership the user does
  not have. It goes through the same verification as a load, and it **diffs
  against the body captured when the revision was last marked read**, so a change
  arrives as `+`/`−` lines rather than as a claim. Marking a revision read now
  stores its text; that snapshot is what "what did I approve" means.
- **The diff is a small LCS** (`src/client/diff.js`), tested without a DOM,
  because the failure mode of a wrong diff is worse than none: being told nothing
  changed is how an unread change gets approved.
- **`prefetch` is off by default**, behind `allowPrefetch`. The specification says
  a host must not retrieve files ahead of need; a user-initiated action is still
  that, so it exists only as something turned on deliberately — the button is not
  rendered, and the route answers 403 quoting the rule.
- **The `directoryRead` gap is named**: when a server declares it and this plugin
  does not use it, the server card says so.
- **The cache caveat got the precision it lacked.** Every load re-hashes every
  cached file against the entry — not a digest label, not an mtime, both of which
  the specification says do not count. `status.cache.verifiedAt` is the last
  moment the cache provably matched. What happens between two loads, when the
  model reads a file with its own tools, stays outside this plugin, and the
  conformance document says exactly that.

Conformance: 50 met, 4 partial, 2 not met.


## 3.2.0

An audit against SEP-2640's 54 host obligations, and the fixes it produced.
The full table, with evidence and the two failures, is `docs/CONFORMANCE.md`.

Fixed because the specification says **MUST**:

- **Provenance travels with the content.** A loaded skill now begins with a
  comment naming the server and its uri, and its metadata carries
  `x-mcp-origin` / `x-mcp-uri`. The requirement is that the model can tell an
  MCP-served skill from a local one at the moment the text enters its context —
  a name prefix alone does not survive `namespace: false`.
- **Per-skill limits are enforced.** 512 resources and 16 MiB, counted over the
  manifest, are what every conforming host must accept; a skill beyond them is
  declined with a reason recorded, which the specification also asks for.
- **Same-listing name collisions are disambiguated** by a path segment from the
  uri, instead of letting one entry win silently.
- **Cached files are read-only.** Written once, `chmod 0400`; a replacement
  restores write permission first. This is a partial answer to the cache rule —
  see the failure below.
- **A cache directory inside a `skills` path is refused at activation**, because
  a discovery scan would find those copies and treat them as local skills.
- **Removing a server removes its cached content**, as the specification asks.

Not met, and stated as such in the document rather than buried:

1. The cache rule offers two options — a location only the host can write, or
   re-hashing on every access. The reader here is the model's own file tool, not
   this plugin, so neither can be guaranteed with the model on the same UID.
   `chmod 0400` raises the bar; it is not a boundary.
2. `resources/directory/read` is not implemented. Optional in the specification,
   and materialization already lets the model list a directory with ordinary
   file tools, but the capability is absent.

## 3.1.0
## 3.1.0

The cache had no ceiling: materialized files lived until someone deleted them by
hand. It has one now, with LRU eviction.

- **`cacheMaxBytes`**, default 256 MiB, `0` for unbounded. Before writing a
  skill's files, the least recently used skills are dropped until it fits.
- **Eviction is safe by construction.** A materialized skill is a derived
  artifact: the body is read from the server on every load, so a dropped file
  costs a re-fetch later and never changes what the model sees. That is what
  makes aggressive management acceptable here.
- **The LRU clock is the directory's mtime**, touched on each write. Cheap, and
  it survives a restart — an in-memory list would forget everything and evict
  arbitrarily after a reboot.
- **A skill larger than the whole budget is not written, and not refused.** Its
  files are skipped with a recorded reason, because the body is what the model
  needs and the supporting files are an optimization.
- **The catalog does not have to fit.** Files are written on load, not on
  listing, so a large catalog costs nothing until a skill is actually used —
  which is also why `maxSkills` and `cacheMaxBytes` answer different questions.

Verified live under a 900-byte budget: three skills loaded in turn, two evicted,
one kept, and the audit recorded `dropped 2 least recently used skill(s), 896
byte(s)`.

`status.cache.bytes` reports `null` rather than a stale number once a write has
happened; `GET /cache` computes the exact figure.

## 3.0.1
## 3.0.1

Four defects the panel's own screenshots exposed, all in the configure tab.

- **Adding a server collapsed the panel that holds it.** The `<details>` had
  `open` derived from `servers.length === 0`, so adding the first server set it
  to `undefined`, which React reads as "remove the attribute". It now has its own
  state, and the render suite clicks "+ add server" to prove it stays open.
- **A stale footer rendered on every tab** — the old `Cache … · refresh …s ·
  generated skills …` line, left over from before the tabs existed. Its
  information is in Diagnostics and Advanced.
- **Save was only reachable at the very bottom** of a long form. It is a sticky
  bar now, so it stays on screen while the form scrolls.
- **Saving reported "0 skills" beside "1 server"**, because reconfiguring drops
  the catalog and nothing re-listed it. A save now lists before answering.

Also verified live, and previously unproven: the injection scan fires on a real
server response — `asks the model to ignore its instructions; asks for a
credential` — recorded without blocking anything, which is the intended shape.


## 3.0.0

The trust model was wrong, and the reason is worth writing down.

2.x treated every revision of a skill as something to authorise. It could not
work: judging a skill requires reading it, a checkbox is not reading, and a
server that maintains its own skills now costs a click every time it does the
thing you connected it for. Gating a revision also bought less than it looked
like — a skill is prompt text, not code, so it cannot exceed the tool
permissions the session already has.

So the trust boundary moved back to where the decision actually is: the server
you chose to connect. Three policies, default `review`:

| `newSkills` | first sighting | later revisions |
| --- | --- | --- |
| `trust` | enters | enters, no mark |
| `review` (default) | enters, marked **new** | accepted, marked **unread** |
| `pin` | waits for approval | waits for approval |

`quarantine` (2.x) maps to `pin`; `on` maps to `trust`, so existing patches keep
their meaning.

- **Nothing is gated by default**, and what changed is a **reading record**: the
  panel shows how many revisions nobody has read, with a one-click "mark read"
  that clears the count. It records that you looked, not that you permitted.
- **Mechanical guards replace human gates** where they can: `maxSkillBytes`
  (default 64 KiB) refuses a body too large for the context, `allowed-tools`
  being declared is recorded as a signal rather than honoured (the specification
  requires ignoring it), and a narrow set of injection patterns is **reported,
  never blocking** — a heuristic that blocks eventually blocks real work.

On the question of reusing the harness's own approval: the inline card is a
session-scoped slot driven by `approval.request()`, which requires an open turn
and a tool identity. The settings panel has neither, and letting the model
initiate an approval that expands what the model can see would make the
requester the beneficiary, which is not a control. Panel keeps its own confirm
step; the card stays where it belongs.

## 2.2.1
## 2.2.1

- **The pending count moved out of the header row into its own banner**, where it
  has room to say two things the header could not: the count, and *as of when*.
  A number that decides whether quarantine is worth keeping should not compete
  with the protocol chips for attention.
- **Approve-all now pins the moment.** The confirm sentence names the count and
  the listing it came from, and says the obvious thing that was previously only
  true: skills the server adds afterwards are counted separately. Before, "approve
  all" could be read as a standing instruction rather than a decision about what
  was on screen.

## 2.2.0
## 2.2.0

Bulk consent, and a way to stop asking.

Quarantine without a bulk path is a feature nobody keeps: forty skills, forty
clicks, and the first thing anyone does is switch it off. But a single "approve
everything" button is worse if it hides what it approved.

- **Approve all, scoped to a server, in two steps.** The first click opens a
  sentence naming the count, the second does it. Not a modal — a dialog that
  steals focus mid-task is the wrong shape for something reversible. Scoped
  because approving a new server's skills is one decision; approving two
  unrelated servers in one press is a different one.
- **Following.** A per-skill delegation: accept future revisions without asking.
  The other three levels are per revision, which is strict and, for a server
  someone actually trusts, exhausting — every edit it makes would cost a click.
  Following still records each revision it accepted, and the row stays marked so
  nobody forgets they chose it. Reversible.
- The server header now carries its pending count, so the number that decides
  whether to bother with quarantine is visible where the decision is made.

Verified end to end against a live server: three skills quarantined, approved in
one action, returned to pending when the server changed a byte, and then one of
them followed — accepted through two further revisions while the other two stayed
pending.

## 2.1.0
## 2.1.0

Consent, which the plugin did not have. It could prove a skill was the one the
server advertised; it could not represent a person agreeing to it.

The model follows fast-agent, whose documentation states the rule: *installation
signals your approval for running*, and `/skills update` treats any change to the
file set as a new revision. Three independent controls, because they answer three
different questions:

- **`newSkills`** — `on` (default) or `quarantine`. In quarantine a skill enters
  the catalog but not the model's means of starting it; it shows as pending until
  approved. Deliberately not a modal: a prompt during a task is worse than a
  marker in a list.
- **Approval is bound to a revision, not a name.** A revision covers every file's
  uri, digest and size, sorted — so adding, removing, renaming or rewriting any
  file makes the old approval inapplicable and the skill returns to pending.
  Verified end to end: approve a skill, change one byte on the server, and it is
  pending again. Approvals persist in `approvals.json` beside the config, because
  re-quarantining everything on restart would train people to click approve
  without reading.
- **`userOnly`** per server — patterns the model may not start while the user
  still can. Between "on" and "excluded", which was previously the only choice.
- **Generated skills are never model-invocable.** They have no revision, so
  nothing can be pinned to them; `allowDynamic` now means the user may load one,
  not that the model may start one.

The same rule fast-agent states in bold is worth repeating here: integrity is not
trust. A matching digest says the bytes are the ones the server listed, not that
the server deserves it.

## 2.0.1
## 2.0.1

- The empty state said "add one below", which stopped being true when the form moved to its own tab. It now says where the form is and carries a button that switches to it.
- The render suite grew a case for that jump, since a hint that points at the wrong place is exactly the kind of thing only a rendered page shows.


## 2.0.0

A major version because the browser half changed shape: it is JSX, built by tsdown (rolldown), and the artifact is now `lib/client.js`.

- **A render test suite, and the blank page it found.** `vitest` + `jsdom` mount the actual settings section, with `react` resolved the way the shell resolves it. Eight cases: the three tabs and their counts, the catalog cost bar, the server and skill rows, switching tabs, the empty state, and a malformed payload that must degrade rather than vanish.
- **The white screen's cause.** `ServerCard` called `t(...)` while never declaring it — an edit had removed the line that did. It rendered fine with no servers and threw the moment data arrived, which is exactly the reported symptom: click refresh, page goes blank. Fixed, and the render suite now fails if it comes back.
- **JSX migration.** `scripts/to-jsx.mjs` converted 206 `h()` calls in one pass: `h(Tag, props, ...children)` becomes `<Tag {...props}>children</Tag>`, with props kept as one spread so the transform could not reinterpret a prop. It runs once; the result is committed and reviewed like any other source. The traversal is post-order because `.map()` callbacks are not direct children — the first attempt converted 18 calls and left the rest.
- **The build.** `tsdown` emits CJS with the `__ModuleLoader__` factory wrapper, React and `react/jsx-runtime` external (the shell's module table carries both). `exports["./client"]` points at `lib/client.js`; CI builds before typechecking and testing.
- `tsc --checkJs` still covers the three host files at zero errors. The browser half is not in it: its noise was `createElement` overloads, and that is now gone with the JSX — the render suite is what proves it instead.

## 1.8.0
## 1.8.0

- **`tsc --checkJs` over the three host files, at zero errors**, plus `docs/TOOLING.md` recording what the mature plugins in this ecosystem actually use and why the browser half is not bundled yet.
- It paid for itself immediately, with two real defects:
  - **`timeoutMs` never took effect.** The per-server ceiling was passed to the `Client` constructor, but the SDK's timeout is a per-request option — so the setting was accepted and ignored.
  - **A duplicate `tokens` key** in the candidate literal, the second silently overriding the first.
  - It also showed that `readConfig`'s JSDoc still claimed three settings where there are sixteen; both shapes are now one declared `ResolvedSettings`.
- `npm run check` runs typecheck and tests; CI runs typecheck before them.
- The browser half stays out of `checkJs` for now, and the doc says why: its noise is React's `createElement` overloads, which the JSX migration removes — pretending it passes would be worse than saying so.

## 1.7.0

- **The settings section is three pages, split by intent.** Everything used to be one scroll: totals, server cards, the server form, behaviour toggles, advanced settings, the cache inventory and the audit log. The tabs are **Skills** (what is in the catalog, is it healthy, what does it cost — plus loading one by URI), **Configure** (servers, behaviour, advanced; one save), and **Diagnostics** (the audit log and the cache inventory). A server appears on both Skills and Configure on purpose: "what state is it in" and "I want to change it" are different jobs.
- **The catalog cost bar is rendered.** The status route has carried `catalogBudget` since 1.5.0 and the panel never showed it — the token estimate, the never-loaded count and the changed count were computed, translated, and dropped.
- The skill table's column grid had six tracks for five columns; the header and the row now agree.

## 1.6.0

Performance, measured first. A baseline with 100 skills: `list()` took 10ms and
made one `skills/list` round trip each time; loading was already 1ms.

- **The catalog is reused for `min(ttlMs, catalogCacheMs)`**, default ceiling 30s, `0` disables. `ttlMs` is the server's statement of how long its listing may be kept, so reuse is sanctioned rather than assumed — but a server claiming an hour must not hide a new skill for an hour, which is what the local ceiling is for. A server saying zero is never second-guessed. The panel's re-read and `invalidate()` bypass it. Measured: 3 listings no longer make 3 round trips but 1.
- **`status.json` is written only when its content changed.** It was rewritten on every listing, and a listing may happen every turn.
- **A retry is only made when no answer arrived.** A numeric code means the server replied with a JSON-RPC error — it is alive and said no — while a string code is the transport failing. Before this, a skill whose bytes stopped matching its digest spent the backoff on a `skills/get` that could only answer with an error, turning a certain failure into a slow one (~800ms each with `retries: 1`).

## 1.5.0

- **The catalog's cost is visible.** A skill's description is prompt text carried on every request whether or not the model ever uses that skill; nothing showed what that added up to. The header now reports the whole catalog's token estimate, how many skills were never loaded, and how many changed, and each row carries its own cost. The estimate admits what it is: CJK near one token per character, Latin near one per four.
- **One-click exclude** for a skill that is never used or expensive — the pattern is written into that server's `exclude` and applied immediately, and deleting the pattern brings the skill back.
- **Content-change detection.** The digest signature of each skill is remembered, so a server rewriting one shows as `● changed` with both digests and lands in the audit log. Before this the only way to learn was a verification failure at the moment of use. The baseline is in memory, so a restart rebuilds it instead of reporting every skill as changed.
- **stdio is tested**, which it was not. Every other test spoke Streamable HTTP, so `command` was a claim with nothing behind it. A fixture child process now covers spawning, line-delimited JSON framing, listing, loading and materialization, and a missing binary that must fail rather than hang.
- **Connections close on unload.** The stdio test is what exposed this: the plugin never closed its servers, so a reload left child processes and sockets behind and a second activation opened a second one. `ctx.effect` now registers the disposal.
- Fixed: excluding a skill blanked the catalog until a manual refresh, because the reconfigure that applies the pattern drops the catalog.

## 1.4.0

- **A render error can no longer blank the settings page.** The panel is wrapped in an error boundary: a plugin that throws while rendering used to take the whole page down, leaving white and nothing to report. It now shows the message with a retry, and the rest of Settings keeps working.
- **The three buttons say what they are.** Refresh re-reads the numbers and touches no server; Re-read catalogs asks each server to enumerate again; Prefetch downloads files into the cache without changing the catalog. Each carries that sentence as a tooltip, and the README has the same table.
- Prefetch (formerly "Pull"), the cache inventory with per-skill removal, and per-server `retries`/`retryDelayMs` from 1.3.0's follow-up work are documented and tested.

## 1.3.0

Two things other implementations do that this one did not, both from watching how they behave rather than from reading their feature lists.

- **A connectivity probe.** A catalog says what a server published; it cannot say whether that server is healthy now. `{"action":"probe"}` times reaching each server and a `skills/list` round trip, keeps the last twenty samples, and the panel shows the result on the server's card. A server answering in eleven seconds is a problem the catalog cannot show.
- **Verify-once, if you ask for it.** `verifyEveryLoad: false` checks a skill when its version first appears and trusts it afterwards — fast-agent's install-time model. Trust is keyed by `uri@digest`, so a manifest that moves is checked again; it is not keyed by time or by count. The default stays verify-every-load, because the trade it makes is a real one and belongs in the README's warning block rather than in a default.

## 1.2.0

- **An audit log.** Every JSON-RPC call is recorded with its duration and what came back: the revision `server/discover` negotiated, how many skills and files `skills/list` returned, which URI `resources/read` fetched, whether verification passed, how many files were written. The status route shows the present; this shows how it got there.
- Bounded by design: a fixed-size ring (500 by default) with an optional JSONL mirror, one object per line.
- It cannot record a credential. Headers are never logged by value, and payload previews are off unless asked for — and redacted when on (`authorization`, `token`, `api-key`, `cookie`, `secret`, `password`).
- New route: `GET /api/dsh-skills-over-mcp/log` with `limit`/`kind`/`server`/`level`/`since`, and `DELETE` to clear.
- A panel section with the same records, filterable by kind and level.
- Four settings: `audit`, `auditMaxEntries`, `auditFile`, `auditBodies`.
- Fixed while building it: the connect record was written before the capabilities were read, so it claimed `skills extension: no` about servers that declared it — a misleading log is worse than none. File writes are also serialized, because two `appendFile` calls started together land in whatever order the filesystem finishes them.

## 1.1.2

Documentation only.

- The settings panel has a picture in both READMEs, drawn from the component's own styles rather than captured from a connected install.
- "Inspect it" is now "Settings panel" — a heading should name the thing, and no other second-level heading carries an emoji.
- Contributing reads as prose instead of a list of rules, and no longer repeats the commands the Development section already gave.

## 1.1.1

- `engines.dsh` is `>=0.2.0-rc.1` rather than a list of rc lines copied from another manifest. The manager rejects an install whose range the running version misses, so this is a gate and not metadata; the value was confirmed by installing against it.
- Both READMEs gain a Contributing section, written as prose rather than as a list of rules.
- The settings panel has a screenshot in both READMEs. It is a mock, drawn from the panel's own styles: no real server was connected to make it.

## 1.1.0

- **`${NAME}` in a header value** expands from the environment, so a gateway key is written once and never in the patch's own text. A name that is not set is left as written, rather than becoming an empty string.
- **`rank`** per server: which source wins a skill name two of them offer.
- **`maxFileBytes`** per server: a local ceiling below the extension's own 16 MiB.
- **Load a skill by URI** (`POST /api/dsh-skills-over-mcp/act` with `{"uri": …}`), for a listing that omitted it.
- The Client module registers under the package's own name; a mismatch meant the browser half was looked up under an id no package carried. CI fails if the two drift again.
- Tests moved to `node --test`: **48 checks**, line coverage 90%, including the three routes and the conformance suite's `no-prefetch` requirement that a listing must not read a skill's files.
- Two diagrams, one per language, drawn as SVG.
- The install section covers the CLI (`dsh plugin --profile web add`) as well as the desktop interface, and says which profile the CLI refuses.

## 1.0.0

First release.

- Reads the skills an MCP server publishes with the Skills extension (SEP-2640) and registers them as a skill provider, so they load through the same `skill` tool as the ones on disk.
- Verifies every load: SHA-256 and size against the entry's manifest, and the `SKILL.md` front matter field by field. A mismatch refreshes that one skill with `skills/get` and reads again.
- Writes a loaded skill's files under a cache once checked, so a body that references `references/…` resolves against real files.
- Settings section with an audit panel: negotiated revision per server, extension and `directoryRead` state, per-skill files with digest prefixes, front matter, and use counts. Loads and verifications can be triggered from there, including by URI.
- Configuration: per-server include/exclude, skill cap, timeout and headers, plus namespace, materialization, generated-skill policy, cache directory, refresh interval and description budget. A `Config` schema makes the harness render and validate it.
- Read-only routes: `GET /api/dsh-skills-over-mcp/status`, `GET /api/dsh-skills-over-mcp/config`, `POST /api/dsh-skills-over-mcp/act`.
- Streamable HTTP and stdio, in both protocol eras.
