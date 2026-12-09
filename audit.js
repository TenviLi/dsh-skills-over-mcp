/**
 * What this plugin did, and what the servers answered.
 *
 * A skill fails verification for reasons nothing else records: the digest
 * matched yesterday and not today, `skills/list` answered with a `ttlMs` of
 * zero, a server took eleven seconds and then refused. The status route shows
 * the present; only a log shows how it got there.
 *
 * Two properties matter more than features here:
 *
 * - **It is bounded.** A log that grows without limit is a memory leak with a
 *   friendly name, so the buffer is fixed and the file is opt-in.
 * - **It cannot leak a secret.** Request headers carry gateway keys, so a
 *   header is recorded by name and never by value. Payloads are recorded only
 *   when a deployment asks for them, and even then through {@link redact}.
 *
 * @module
 */

import { appendFile } from 'node:fs/promises'

/** Where a record came from, in the order a skill's life passes through them. */
export const KINDS = /** @type {const} */ ([
  'connect',
  'discover',
  'initialize',
  'list',
  'get',
  'read',
  'verify',
  'materialize',
  'config',
  'error',
])

/** How long one `detail` string may be, so a message cannot grow the buffer. */
const DETAIL_LIMIT = 400

/**
 * Keys whose values must never reach a log, whatever a caller passes.
 *
 * Matched case-insensitively as a substring, because the shapes that carry a
 * credential vary: `Authorization`, `x-api-key`, `apiKey`, `access_token`.
 */
const SECRET_KEYS = ['authorization', 'cookie', 'api-key', 'apikey', 'token', 'secret', 'password', 'key']

/**
 * Whether a key names something that must not be recorded.
 * @param {string} key - the key to test.
 * @returns {boolean} true when its value must be withheld.
 */
function isSecret(key) {
  const lower = key.toLowerCase()
  return SECRET_KEYS.some((needle) => lower.includes(needle))
}

/**
 * Copy a value with every secret-bearing field replaced.
 *
 * Used for payload previews. Depth and breadth are capped because the input is
 * a server's reply, and a log is not the place to discover a 50 MB array.
 *
 * @param {unknown} value - anything.
 * @param {number} [depth] - remaining nesting allowed.
 * @returns {unknown} a copy safe to record.
 */
export function redact(value, depth = 4) {
  if (value === null || typeof value !== 'object') return value
  if (depth === 0) return '…'
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, depth - 1))
  /** @type {Record<string, unknown>} */
  const out = {}
  let seen = 0
  for (const [key, inner] of Object.entries(value)) {
    if (seen >= 30) {
      out['…'] = 'truncated'
      break
    }
    seen += 1
    out[key] = isSecret(key) ? '«redacted»' : redact(inner, depth - 1)
  }
  return out
}

/**
 * Reduce a message to something a table cell can hold.
 * @param {unknown} value - anything.
 * @returns {string} one bounded line.
 */
function clip(value) {
  const text = typeof value === 'string' ? value : value instanceof Error ? value.message : String(value ?? '')
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > DETAIL_LIMIT ? `${flat.slice(0, DETAIL_LIMIT - 1)}…` : flat
}

/**
 * A bounded record of what happened, optionally mirrored to a file.
 *
 * Records are appended to a fixed-size ring, so the newest {@link maxEntries}
 * survive and the rest are forgotten. A file, when configured, receives one
 * JSON object per line — the shape `jq` and every log shipper already read.
 */
export class Audit {
  /**
   * @param {object} [options] - how much to keep and where.
   * @param {number} [options.maxEntries] - how many records the ring holds.
   * @param {string} [options.file] - a JSONL file to mirror into; empty keeps it in memory only.
   * @param {boolean} [options.bodies] - whether payload previews are recorded.
   */
  constructor({ maxEntries = 500, file = '', bodies = false } = {}) {
    /** @type {Record<string, any>[]} */
    this.records = []
    this.maxEntries = Math.max(1, Number(maxEntries) || 500)
    this.file = typeof file === 'string' ? file : ''
    this.bodies = bodies === true
    /** Counts by kind, for a header that must not walk the whole ring. */
    this.counts = Object.create(null)
    /** Whether the last write to the file failed, so the panel can say so once. */
    this.fileError = undefined
    /**
     * Writes are chained rather than fired in parallel.
     *
     * `appendFile` calls started together land in whatever order the filesystem
     * finishes them, so two records could reach the file reversed — a log whose
     * lines are out of order is worse than no log.
     * @type {Promise<void>}
     */
    this.pending = Promise.resolve()
  }

  /**
   * Record one event.
   *
   * @param {object} event - what happened.
   * @param {string} event.kind - one of {@link KINDS}.
   * @param {string} [event.server] - the server it concerned.
   * @param {string} [event.method] - the JSON-RPC method, when it was a call.
   * @param {'info'|'warn'|'error'} [event.level] - how it went.
   * @param {string} [event.detail] - one line a person can read.
   * @param {number} [event.ms] - how long it took.
   * @param {number} [event.bytes] - how many bytes moved.
   * @param {boolean} [event.ok] - whether it succeeded, when that is meaningful.
   * @param {unknown} [event.payload] - a reply to preview, recorded only when bodies are on.
   * @returns {Record<string, any> | undefined} the stored record, or undefined when the kind is unknown.
   */
  record(event) {
    if (!KINDS.includes(/** @type {any} */ (event.kind))) return undefined
    const entry = {
      at: new Date().toISOString(),
      kind: event.kind,
      level: event.level ?? (event.ok === false ? 'error' : 'info'),
    }
    if (event.server !== undefined) entry.server = event.server
    if (event.method !== undefined) entry.method = event.method
    if (event.ok !== undefined) entry.ok = event.ok
    if (Number.isFinite(event.ms)) entry.ms = Math.round(/** @type {number} */ (event.ms))
    if (Number.isFinite(event.bytes)) entry.bytes = /** @type {number} */ (event.bytes)
    if (event.detail !== undefined) entry.detail = clip(event.detail)
    if (this.bodies && event.payload !== undefined) entry.payload = redact(event.payload)

    this.records.push(entry)
    this.counts[entry.kind] = (this.counts[entry.kind] ?? 0) + 1
    if (this.records.length > this.maxEntries) this.records.splice(0, this.records.length - this.maxEntries)

    if (this.file !== '') {
      this.pending = this.pending.then(() => this.#append(entry))
    }
    return entry
  }

  /**
   * Mirror one record into the file, remembering a failure instead of raising.
   * @param {Record<string, any>} entry - the record to write.
   * @returns {Promise<void>} resolves whether or not the write landed.
   */
  async #append(entry) {
    try {
      await appendFile(this.file, `${JSON.stringify(entry)}\n`)
      this.fileError = undefined
    } catch (error) {
      // Reported once through the panel rather than on every record: a log
      // that cannot be written must not become a log of failing to write.
      const message = error instanceof Error ? error.message : String(error)
      if (this.fileError === undefined) {
        this.fileError = message
        this.record({ kind: 'error', level: 'warn', detail: `cannot write the audit file: ${message}` })
      }
    }
  }

  /**
   * The records, newest first.
   *
   * @param {object} [filter] - what to keep.
   * @param {number} [filter.limit] - how many to return.
   * @param {string} [filter.kind] - only this kind.
   * @param {string} [filter.server] - only this server.
   * @param {'info'|'warn'|'error'} [filter.level] - only this level or worse.
   * @param {string} [filter.since] - only records at or after this ISO instant.
   * @returns {Record<string, any>[]} matching records, newest first.
   */
  list({ limit = 200, kind, server, level, since } = {}) {
    const severities = { info: 0, warn: 1, error: 2 }
    const floor = level === undefined ? undefined : (severities[level] ?? 0)
    const from = since === undefined ? undefined : Date.parse(since)
    const out = []
    for (let i = this.records.length - 1; i >= 0 && out.length < limit; i -= 1) {
      const entry = this.records[i]
      if (kind !== undefined && entry.kind !== kind) continue
      if (server !== undefined && entry.server !== server) continue
      if (floor !== undefined && (severities[entry.level] ?? 0) < floor) continue
      if (from !== undefined && Number.isFinite(from) && Date.parse(entry.at) < from) continue
      out.push(entry)
    }
    return out
  }

  /** How many records are held, and how many of each kind were ever recorded. */
  get size() {
    return {
      held: this.records.length,
      max: this.maxEntries,
      total: Object.values(this.counts).reduce((n, v) => n + v, 0),
      byKind: { ...this.counts },
      file: this.file === '' ? undefined : this.file,
      fileError: this.fileError,
      bodies: this.bodies,
    }
  }

  /**
   * Wait for the writes already queued to finish.
   *
   * Nothing in the plugin needs this — a record must not make a caller wait on
   * a disk — but a test and a shutdown hook both do.
   *
   * @returns {Promise<void>} resolves once the queue is empty.
   */
  async flush() {
    await this.pending
  }

  /** Forget every record. The file, when there is one, is left as it was. */
  clear() {
    this.records.length = 0
  }

  /**
   * Take on new settings without losing what was already recorded.
   *
   * Re-reading a catalog must not blank the log that explains why, so the ring
   * is kept and only its bound changes.
   *
   * @param {{maxEntries?: number, file?: string, bodies?: boolean}} options - the new settings.
   * @returns {void}
   */
  configure({ maxEntries, file, bodies } = {}) {
    if (Number.isFinite(maxEntries)) this.maxEntries = Math.max(1, /** @type {number} */ (maxEntries))
    if (typeof file === 'string') {
      this.file = file
      this.fileError = undefined
    }
    if (typeof bodies === 'boolean') this.bodies = bodies
    if (this.records.length > this.maxEntries) this.records.splice(0, this.records.length - this.maxEntries)
  }
}
