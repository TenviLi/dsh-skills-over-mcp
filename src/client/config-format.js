/**
 * Two shapes for the same server list, and the rule that keeps them honest.
 *
 * Every MCP client in the ecosystem spells servers the same way:
 * `{"mcpServers": {"<name>": {command, args, env} | {url, headers}}}`. That
 * shape says *how to reach a server* and nothing else, which is exactly why it
 * is portable — a block copied out of Cursor means the same thing here.
 *
 * This plugin also carries policy: whether a server is read, which of its skills
 * are admitted, how much context they may cost, how a failure is retried. None
 * of that travels between hosts, and none of it should: a pasted block must not
 * arrive carrying a policy its author never considered, and an exported block
 * must not pretend the policy does not exist.
 *
 * So: the canonical shape is what this plugin *accepts* and can *show*, and the
 * full shape is what it *stores*. Import never invents policy beyond defaults;
 * export of the canonical shape says, in the code, that policy stays behind.
 *
 * @module
 */

/** Connection fields, the ones every MCP client understands. */
const CONNECTION = ['command', 'args', 'env', 'url', 'headers']
/** Host-policy fields, the ones only this plugin understands. */
const POLICY = ['enabled', 'include', 'exclude', 'userOnly', 'maxSkills', 'rank', 'maxFileBytes', 'timeoutMs', 'retries', 'retryDelayMs']

/**
 * One server in the canonical `mcpServers` shape.
 *
 * Empty collections and empty strings are dropped: a pasted config that carries
 * `"args": []` and one that omits `args` mean the same thing, and emitting the
 * noise makes a diff between two hosts look bigger than it is.
 *
 * @param {{name: string} & Record<string, any>} server - one of this plugin's rows.
 * @returns {Record<string, any>} the portable subset, or an empty object when the row has no connection at all.
 */
export function toCanonicalServer(server) {
  /** @type {Record<string, any>} */
  const out = {}
  for (const key of CONNECTION) {
    const value = server?.[key]
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value) && value.length === 0) continue
    if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) continue
    out[key] = value
  }
  return out
}

/**
 * The whole list as a canonical block.
 *
 * Rows with no name are skipped rather than emitted under an empty key: a
 * nameless server is a half-filled form, not a server.
 *
 * @param {Array<Record<string, any>>} servers - this plugin's rows.
 * @returns {{mcpServers: Record<string, Record<string, any>>}} the portable block.
 */
export function toCanonical(servers) {
  /** @type {Record<string, Record<string, any>>} */
  const mcpServers = {}
  for (const server of Array.isArray(servers) ? servers : []) {
    const name = typeof server?.name === 'string' ? server.name.trim() : ''
    if (name === '') continue
    const connection = toCanonicalServer(server)
    mcpServers[name] = connection
  }
  return { mcpServers }
}

/**
 * Read whatever was pasted, in either shape.
 *
 * Accepts the canonical `{mcpServers: {...}}` block, a bare map of name to
 * connection, and this plugin's own array. Policy fields are honoured when
 * present — that is how a full export round-trips — but never invented.
 *
 * @param {unknown} value - parsed JSON, or a JavaScript value from the form.
 * @returns {{servers: Array<Record<string, any>>, shape: 'canonical'|'array'|'unknown', error?: string}} the rows and which shape they came from.
 */
export function fromAnyShape(value) {
  if (Array.isArray(value)) {
    const rows = value.filter((row) => row !== null && typeof row === 'object')
    return { servers: rows.map((row) => normalizeRow(row, row?.name)), shape: 'array' }
  }
  if (value === null || typeof value !== 'object') {
    return { servers: [], shape: 'unknown', error: 'expected an object or an array' }
  }
  const map = value.mcpServers !== undefined && typeof value.mcpServers === 'object' && value.mcpServers !== null
    ? value.mcpServers
    : looksLikeNameMap(value) ? value : undefined
  if (map === undefined) {
    return { servers: [], shape: 'unknown', error: 'no mcpServers block and no server map found' }
  }
  const servers = Object.entries(map)
    .filter(([, v]) => v !== null && typeof v === 'object')
    .map(([name, v]) => normalizeRow(/** @type {any} */ (v), name))
  return { servers, shape: 'canonical' }
}

/**
 * Whether an object looks like `{name: {connection}}` rather than a config.
 * @param {Record<string, any>} value - the object to test.
 * @returns {boolean} true when every value is an object carrying a connection key.
 */
function looksLikeNameMap(value) {
  const entries = Object.entries(value)
  if (entries.length === 0) return false
  return entries.every(([, v]) =>
    v !== null && typeof v === 'object' && !Array.isArray(v) && CONNECTION.some((key) => key in v),
  )
}

/**
 * Turn one pasted block into a row this plugin can store.
 *
 * A block carrying an `httpUrl` or a `type` is not something this host reads, so
 * it is dropped rather than silently mangled into something that connects to the
 * wrong place.
 *
 * @param {Record<string, any>} block - the pasted connection and any policy.
 * @param {unknown} name - the key it arrived under.
 * @returns {Record<string, any>} a complete row.
 */
function normalizeRow(block, name) {
  /** @type {Record<string, any>} */
  const row = {}
  const resolved = typeof block.name === 'string' && block.name.trim() !== '' ? block.name.trim() : name
  if (typeof resolved === 'string') row.name = resolved
  for (const key of CONNECTION) {
    if (block[key] !== undefined) row[key] = block[key]
  }
  for (const key of POLICY) {
    if (block[key] !== undefined) row[key] = block[key]
  }
  return row
}

/**
 * Apply a pasted list onto the rows already held, without erasing policy.
 *
 * The rule this enforces: a portable block says **where** a server is, and this
 * host already knows **how it treats it**. Pasting must not silently undo a
 * decision nobody re-made — so for a name that already exists, the existing
 * policy fills every field the pasted block does not mention, and the pasted
 * value wins where it speaks.
 *
 * Names absent from the pasted list are removed, because the code view is an
 * editor of the whole list and a deletion typed there is a deletion. What the
 * caller must do is report the counts, so nothing leaves silently.
 *
 * @param {Array<Record<string, any>>} existing - rows currently held.
 * @param {Array<Record<string, any>>} incoming - rows parsed from the text.
 * @returns {{servers: Array<Record<string, any>>, added: string[], updated: string[], removed: string[], keptPolicy: string[]}} the merged rows and what changed.
 */
export function mergeRows(existing, incoming) {
  const before = new Map()
  for (const row of Array.isArray(existing) ? existing : []) {
    if (typeof row?.name === 'string' && row.name !== '') before.set(row.name, row)
  }
  const servers = []
  const added = []
  const updated = []
  const keptPolicy = []
  for (const row of Array.isArray(incoming) ? incoming : []) {
    const name = typeof row?.name === 'string' ? row.name : ''
    if (name === '') continue
    const previous = before.get(name)
    if (previous === undefined) {
      added.push(name)
      servers.push(row)
      continue
    }
    // Existing policy first, incoming on top: a field the block mentions is the
    // user's newer intent; a field it omits is not an instruction to forget.
    /** @type {Record<string, any>} */
    const merged = { ...previous }
    for (const key of POLICY) if (!(key in previous)) delete merged[key]
    for (const [key, value] of Object.entries(row)) {
      if (value !== undefined) merged[key] = value
    }
    const preserved = POLICY.filter((key) => key in previous && !(key in row))
    if (preserved.length > 0) keptPolicy.push(name)
    updated.push(name)
    servers.push(merged)
  }
  const kept = new Set(servers.map((row) => row.name))
  const removed = [...before.keys()].filter((name) => !kept.has(name))
  return { servers, added, updated, removed, keptPolicy }
}

/**
 * Parse the text of the code view.
 * @param {string} text - what the user typed.
 * @returns {{servers?: Array<Record<string, any>>, shape?: string, error?: string}} rows, or why it did not parse.
 */
export function parseServersText(text) {
  const trimmed = String(text ?? '').trim()
  if (trimmed === '') return { servers: [], shape: 'array' }
  let value
  try {
    value = JSON.parse(trimmed)
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
  const read = fromAnyShape(value)
  return read.error === undefined ? read : { error: read.error }
}
