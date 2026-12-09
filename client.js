window.__ModuleLoader__.load({
  id: 'dsh-skills-over-mcp',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'dsh-skills-over-mcp'
    const DICT = {
      zh: {
        title: 'MCP 技能',
        intro: 'MCP 服务器通过 Skills 扩展发布的技能，进入 harness 自己的技能目录。每次加载都按服务器列出的 SHA-256 校验；技能的文件会写入缓存，正文里引用的 relative 路径才用得上。',
        refreshNow: '刷新状态',
        reread: '重新读取目录',
        rereadHint: '让服务器重新枚举一次技能清单（会发一次 skills/list）。目录没更新时用它。',
        refreshHint: '只重新读本页的数字，不联系服务器。',
        pullHint: '把已列出的技能文件提前下载到缓存，首次使用时不用再等网络。不改变目录。',
        serversOn: '在线服务器',
        skills: '技能',
        files: '文件',
        published: '发布体积',
        loads: '加载次数',
        refused: '被拒次数',
        noServers: '还没有服务器。',
        noServersHint: '在下面添加：走 Streamable HTTP 的填 url，走 stdio 的填 command。',
        configure: '服务器',
        behaviour: '行为',
        add: '+ 添加服务器',
        save: '保存',
        saving: '保存中…',
        remove: '移除',
        loading: '读取中…',
        test: '加载并校验',
        testing: '测试中…',
        never: '从未',
        updated: '更新于',
        serversSection: '服务器',
        behaviour: '行为',
        addServer: '+ 添加服务器',
        nameField: '名称',
        nameHint: '会成为这个服务器所有技能名的前缀。',
        via: '连接方式',
        urlField: 'URL',
        commandField: '命令',
        argsField: '参数',
        argsHint: '逗号分隔。',
        envField: '环境变量',
        envHint: '逗号分隔的 KEY=value。',
        headersField: '请求头',
        headersHint: 'JSON；网关密钥放这里。',
        headersBad: '还不是合法 JSON——在修好之前会被忽略。',
        maxSkills: '技能上限',
        timeout: '超时（毫秒）',
        include: '包含',
        includeHint: '逗号分隔的通配模式；留空表示全部。',
        exclude: '排除',
        excludeHint: '优先于包含。',
        enabled: '启用',
        serversIntro: '这里配置的服务器会被读取它通过 Skills 扩展发布的技能。保存后立即生效、重启后保留；profile 里的 patch 仍是默认值。',
        namespaceOn: '技能名前加服务器前缀',
        namespaceHint: '关掉只在只有一个服务器时安全。',
        materializeOn: '写入技能的文件',
        materializeHint: '正文里引用 references/… 时，靠缓存里的实体文件才读得到。',
        allowDynamicOn: '允许生成型技能',
        allowDynamicHint: '生成型技能不发布摘要，没有任何东西能校验它。',
        byUri: '按 URI 加载',
        byUriHint: '目录可能只列出一部分，或根本没列。知道 URI 时可以直接加载并校验。',
        load: '加载',
        tabSkills: '技能',
        tabConfig: '配置',
        tabDiagnostics: '诊断',
        pullAll: '预取文件',
        pulling: '预取中…',
        pullHint: '把技能抓到缓存里，首次使用时不用再等网络',
        budget: '目录占用',
        budgetUnused: '从未加载',
        budgetChanged: '内容变了',
        tokensHint: '这条描述在每次请求里都占的 token（估算：中文约 1 字 1 token，英文约 4 字符 1 token）',
        changed: '变了',
        changedAt: '内容变更于',
        exclude: '排除',
        excludeHint: '把它加进这个服务器的 exclude，目录里不再出现；随时可以在配置里删掉',
        cacheTitle: '缓存',
        cacheHint: '已经物化到磁盘的技能文件。删掉不影响目录，下次加载会重新取。',
        cacheEmpty: '还没有物化的技能。',
        cacheClearAll: '清空全部',
        skillCol: '技能',
        filesCol: '文件',
        sizeCol: '体积',
        writtenCol: '写入',
        probe: '探测',
        probeFailed: '探测失败',
        lastProbe: '上次探测',
        verifyEveryLoad: '每次加载都校验',
        verifyOnce: '只在首次见到这个版本时校验',
        verifyEveryLoadHint: '关掉后用「校验一次、之后信任」：更快，但技能内容事后被改不会被发现。',
        audit: '审计日志',
        auditHint: '每一次调用和每个服务器的回答。密钥只记名字，不记值；正文默认不记。',
        auditEmpty: '还没有记录。读一次目录或加载一个技能就会出现。',
        auditClear: '清空',
        auditFileError: '日志文件写不进去',
        auditFile: '日志文件',
        auditFileHint: 'JSONL，一行一条；留空只留在内存里。',
        auditMax: '内存条数',
        auditMaxHint: '环形缓冲，超出就丢最旧的。',
        auditBodies: '记录正文',
        auditBodiesHint: '记下服务器回的正文（密钥字段已脱敏）。排障时有用，平常占空间。',
        allKinds: '全部类型',
        allLevels: '全部级别',
        advanced: '高级',
        cacheDir: '缓存目录',
        cacheDirHint: '技能文件写在这里；留空用默认目录。',
        refresh: '刷新间隔（秒）',
        refreshHint: '服务器没给 ttlMs 时的回读间隔。',
        descriptionMax: '描述字符上限',
        descriptionMaxHint: '每个技能的描述进目录时最多留多少字符，控制上下文预算。',
        noManifest: '这个技能没有发布文件清单。',
        frontMatter: '前置元数据',
        error: '错误',
        cache: '缓存',
      },
      en: {},
    }
    const EN = {
      title: 'MCP skills',
      intro: "Skills an MCP server publishes with the Skills extension, in this harness's own catalog. Every load is checked against the SHA-256 its server listed; files are written under the cache so a body can reference them.",
      refreshNow: 'Refresh', reread: 'Re-read catalogs', serversOn: 'servers on', skills: 'skills',
      rereadHint: 'Ask each server to enumerate its skills again (one skills/list per server). Use it when the catalog looks stale.',
      refreshHint: 'Re-read the numbers on this page only; nothing is asked of the servers.',
      pullHint: 'Download the listed skills\' files into the cache now, so a first use does not wait on the network. The catalog is unchanged.',
      files: 'files', published: 'published', loads: 'loads', refused: 'refused',
      noServers: 'No servers yet.', noServersHint: 'Add one below: a url for Streamable HTTP, or a command for stdio.',
      configure: 'Servers', behaviour: 'Behaviour', add: '+ Add server', save: 'Save', saving: 'Saving…',
      remove: 'Remove', loading: 'Reading…', test: 'Load and verify', testing: 'Testing…', never: 'never',
      updated: 'updated', serversSection: 'Servers', behaviour: 'Behaviour', addServer: '+ Add server',
      nameField: 'Name', nameHint: 'Becomes the prefix of every skill this server publishes.',
      via: 'Reached over', urlField: 'URL', commandField: 'Command', argsField: 'Arguments', argsHint: 'Comma separated.',
      envField: 'Environment', envHint: 'Comma separated KEY=value pairs.', headersField: 'Headers', headersHint: 'JSON. A gateway key goes here.',
      headersBad: 'Not valid JSON yet — it is ignored until it is.', maxSkills: 'Max skills', timeout: 'Timeout (ms)',
      include: 'Include', includeHint: 'Comma separated patterns; empty means every skill.',
      exclude: 'Exclude', excludeHint: 'Wins over include.', enabled: 'Enabled',
      serversIntro: 'A server here is read for the skills it publishes with the Skills extension. Saving applies at once and survives a restart; the patch in your profile stays the default.',
      namespaceOn: 'Prefix skill names with the server', namespaceHint: 'Off is only safe with a single server.',
      materializeOn: "Write a loaded skill's files", materializeHint: 'Lets the body reference `references/…` through the cache.',
      allowDynamicOn: 'Allow generated skills', allowDynamicHint: 'A generated skill publishes no digest, so nothing can verify it.',
      byUri: 'Load by URI', byUriHint: 'A listing may be partial or absent; a URI alone is enough to load and verify one skill.',
      load: 'Load', advanced: 'Advanced', cacheDir: 'Cache directory', cacheDirHint: 'Where a skill\'s files are written; empty uses the default.',
      refresh: 'Refresh interval (s)', refreshHint: 'Re-read interval when a server sends no ttlMs.',
      descriptionMax: 'Description budget', descriptionMaxHint: 'How much of each description reaches the catalog; caps context spend.',
      noManifest: 'This skill publishes no file manifest.', frontMatter: 'Front matter', error: 'Error', cache: 'Cache',
    }
    DICT.en = EN

    const STATUS_PATH = '/api/dsh-skills-over-mcp/status'
    const CONFIG_PATH = '/api/dsh-skills-over-mcp/config'
    const ACT_PATH = '/api/dsh-skills-over-mcp/act'
    const LOG_PATH = '/api/dsh-skills-over-mcp/log'
    const CACHE_PATH = '/api/dsh-skills-over-mcp/cache'
    const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'
    const LINE = '1px solid color-mix(in srgb, currentColor 14%, transparent)'
    const BOX = {
      border: LINE,
      borderRadius: 8,
      padding: '10px 12px',
      background: 'color-mix(in srgb, currentColor 3%, transparent)',
    }

    const fmtBytes = (n) => {
      if (!Number.isFinite(n) || n <= 0) return '0 B'
      if (n < 1024) return n + ' B'
      if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'
      return (n / 1024 / 1024).toFixed(1) + ' MB'
    }
    const when = (iso) => {
      if (typeof iso !== 'string' || iso === '') return 'never'
      const ms = Date.now() - Date.parse(iso)
      if (!Number.isFinite(ms)) return 'never'
      if (ms < 60_000) return 'just now'
      if (ms < 3_600_000) return Math.round(ms / 60_000) + 'm ago'
      if (ms < 86_400_000) return Math.round(ms / 3_600_000) + 'h ago'
      return Math.round(ms / 86_400_000) + 'd ago'
    }

    const Muted = (p) => h('span', { style: { opacity: 0.62 } }, p.children)

    function Stat(props) {
      return h(
        'div',
        { style: { ...BOX, padding: '8px 10px', minWidth: 84 } },
        h('div', { style: { fontSize: 20, fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 } }, String(props.value)),
        h(Muted, null, h('div', { style: { fontSize: 11 } }, props.label)),
      )
    }

    function FileTable(props) {
      const rows = props.files ?? []
      if (rows.length === 0) return h(Muted, null, 'This skill publishes no file manifest.')
      return h(
        'div',
        { style: { marginTop: 6 } },
        rows.map((f) =>
          h(
            'div',
            {
              key: f.uri,
              style: {
                display: 'grid',
                gridTemplateColumns: '1fr 68px 84px',
                gap: 8,
                fontSize: 11.5,
                padding: '2px 0',
                borderTop: LINE,
              },
            },
            h('span', { style: { fontFamily: MONO, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } }, f.path),
            h('span', null, fmtBytes(f.size)),
            h(Muted, null, h('span', { style: { fontFamily: MONO } }, f.digest)),
          ),
        ),
      )
    }

    function SkillRow(props) {
      const { skill, onTest, busy, result, t, onExclude } = props
      const tt = t ?? ((key) => EN[key] ?? key)
      const [open, setOpen] = React.useState(false)
      const uses = skill.uses
      return h(
        'div',
        { style: { borderTop: LINE, padding: '5px 0' } },
        h(
          'div',
          {
            onClick: () => setOpen((v) => !v),
            style: {
              display: 'grid',
              gridTemplateColumns: '1fr 46px 62px 54px 64px',
              gap: 8,
              fontSize: 12,
              cursor: 'pointer',
              alignItems: 'center',
            },
          },
          h(
            'span',
            { style: { minWidth: 0, display: 'flex', gap: 6, alignItems: 'baseline' } },
            h('span', { style: { fontFamily: MONO } }, (open ? '▾ ' : '▸ ') + skill.name),
            // A skill whose bytes moved since the last listing is worth saying
            // out loud: the behaviour the model gets is not the one it had.
            skill.changed === undefined ? null : h('span', { style: { color: '#d29922', fontSize: 11 } }, '● ' + tt('changed')),
            skill.declared !== undefined && skill.declared !== skill.name ? h(Muted, null, '← ' + skill.declared) : null,
          ),
          h('span', null, String(skill.files)),
          h('span', null, fmtBytes(skill.bytes)),
          h(
            'span',
            { title: tt('tokensHint') },
            h(Muted, null, skill.tokens === undefined ? '–' : String(skill.tokens)),
          ),
          h(Muted, null, uses === undefined ? '–' : String(uses.loads)),
        ),
        open
          ? h(
              'div',
              { style: { padding: '6px 0 8px 14px' } },
              h('div', { style: { fontSize: 12, opacity: 0.85 } }, skill.description),
              skill.changed === undefined
                ? null
                : h(
                    'div',
                    { style: { fontSize: 11, marginTop: 4 } },
                    h('span', { style: { color: '#d29922' } }, `● ${tt('changedAt')} ${when(skill.changed.at)}`),
                    h(Muted, null, ` · ${skill.changed.previous.slice(0, 12)}… → ${skill.changed.current.slice(0, 12)}…`),
                  ),
              h(
                'div',
                { style: { fontSize: 11, marginTop: 4 } },
                h(Muted, null, 'URI '),
                h('code', { style: { fontFamily: MONO } }, skill.uri),
                uses === undefined
                  ? null
                  : h(Muted, null, ` · ${uses.loads} load(s), ${uses.refusals} refused · last ${when(uses.lastLoadAt)}`),
              ),
              skill.integrity === 'sha256 manifest'
                ? h(
                    'div',
                    { style: { marginTop: 6 } },
                    h(Muted, null, h('div', { style: { fontSize: 11 } }, 'Files')),
                    h(FileTable, { files: skill.resourceFiles }),
                  )
                : null,
              Object.keys(skill.frontmatter ?? {}).length === 0
                ? null
                : h(
                    'div',
                    { style: { marginTop: 6 } },
                    h(Muted, null, h('div', { style: { fontSize: 11 } }, 'Front matter')),
                    h(
                      'code',
                      { style: { fontFamily: MONO, fontSize: 11, display: 'block', whiteSpace: 'pre-wrap', opacity: 0.85 } },
                      JSON.stringify(skill.frontmatter, null, 1),
                    ),
                  ),
              h(
                'div',
                { style: { marginTop: 8, display: 'flex', gap: 8, alignItems: 'center' } },
                h(
                  'button',
                  {
                    type: 'button',
                    disabled: busy,
                    onClick: (e) => {
                      e.stopPropagation()
                      onTest(skill.name)
                    },
                    style: { fontSize: 11.5, padding: '2px 10px', cursor: 'pointer' },
                  },
                  busy ? 'Testing…' : 'Load and verify',
                ),
                result === undefined
                  ? null
                  : h(
                      'span',
                      { style: { fontSize: 11.5, opacity: 0.85 } },
                      result.ok === true
                        ? `✓ verified ${result.contentBytes} bytes in ${result.ms} ms` +
                            (result.path === undefined ? '' : ' · written to cache')
                        : `✗ ${result.error ?? 'refused'}`,
                    ),
              ),
            )
          : null,
      )
    }

    function ServerCard(props) {
      const { server, onTest, busyName, results, exclude } = props
      const state = !server.enabled ? 'off' : server.error !== undefined ? 'bad' : server.connected ? 'ok' : 'idle'
      const glyph = state === 'ok' ? '●' : state === 'bad' ? '✕' : state === 'off' ? '○' : '…'
      const lat = server.latency
      const chips = [
        server.enabled ? undefined : 'disabled',
        server.connected ? server.era : 'not connected',
        server.skillsExtension === false ? 'no skills extension' : undefined,
        server.directoryRead ? 'directoryRead' : undefined,
        lat === undefined ? undefined : lat.ok === false ? t('probeFailed') : `${lat.ms}ms`,
      ].filter(Boolean)
      const loads = server.skills.reduce((n, s) => n + (s.uses?.loads ?? 0), 0)
      return h(
        'div',
        { style: { ...BOX, marginTop: 10 } },
        h(
          'div',
          { style: { display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' } },
          h('span', { style: { fontSize: 13 } }, glyph),
          h('strong', { style: { fontFamily: MONO, fontSize: 13 } }, server.name),
          h(Muted, null, `${server.skills.length} skill(s) · ${loads} load(s) · ` + chips.join(' · ')),
          h(
            'button',
            {
              type: 'button',
              onClick: () => props.onPull(server.name),
              title: t('pullHint'),
              style: { fontSize: 10.5, padding: '1px 7px', cursor: 'pointer' },
            },
            props.pulling === server.name ? '…' : t('pullAll'),
          ),
          h(
            'button',
            {
              type: 'button',
              onClick: () => props.onProbe(server.name),
              title: lat === undefined ? '' : `${t('lastProbe')}: ${lat.at}`,
              style: { marginLeft: 'auto', fontSize: 10.5, padding: '1px 7px', cursor: 'pointer' },
            },
            props.probing === server.name ? '…' : t('probe'),
          ),
        ),
        server.error === undefined
          ? null
          : h('div', { style: { fontSize: 11.5, marginTop: 4, opacity: 0.85 } }, h(Muted, null, 'Error: '), server.error),
        server.skills.length === 0
          ? h('div', { style: { fontSize: 12, marginTop: 6 } }, h(Muted, null, 'No skills from this server.'))
          : h(
              'div',
              { style: { marginTop: 6 } },
              h(
                'div',
                {
                  style: {
                    display: 'grid',
                    gridTemplateColumns: '1fr 46px 62px 54px 64px',
                    gap: 8,
                    fontSize: 11,
                    opacity: 0.55,
                    paddingBottom: 2,
                  },
                },
                h('span', null, 'Skill'),
                h('span', null, 'Files'),
                h('span', null, 'Size'),
                h('span', null, 'Integrity'),
                h('span', null, 'Loaded'),
              ),
              server.skills.map((s) =>
                h(SkillRow, {
                  key: s.uri ?? s.name,
                  skill: s,
                  t,
                  onExclude: (name) => void exclude(name),
                  busy: busyName === s.name,
                  result: results[s.name],
                  onTest,
                }),
              ),
            ),
      )
    }

    const FIELD = {
      fontSize: 12,
      padding: '4px 8px',
      color: 'inherit',
      background: 'transparent',
      border: LINE,
      borderRadius: 6,
      fontFamily: 'inherit',
      width: '100%',
      boxSizing: 'border-box',
    }
    const label = (text, child, hint) =>
      h(
        'label',
        { style: { display: 'block', fontSize: 11, opacity: 0.75, marginBottom: 8 } },
        text,
        child,
        hint === undefined ? null : h('div', { style: { fontSize: 10.5, opacity: 0.7, marginTop: 2 } }, hint),
      )
    const text = (value, onChange, placeholder, mono) =>
      h('input', {
        type: 'text',
        value: value ?? '',
        placeholder,
        onChange: (e) => onChange(e.target.value),
        style: { ...FIELD, marginTop: 3, fontFamily: mono === true ? MONO : 'inherit' },
      })

    function ServerForm(props) {
      const { server, index, onChange, onRemove } = props
      const t = props.t ?? ((key) => EN[key] ?? key)
      const set = (key, value) => onChange({ ...server, [key]: value })
      const mode = server.command !== undefined && server.url === undefined ? 'command' : 'url'
      const list = (v) => (Array.isArray(v) ? v.join(', ') : '')
      const parseList = (v) =>
        v
          .split(',')
          .map((x) => x.trim())
          .filter((x) => x !== '')
      const headersText = server.headers === undefined ? '' : JSON.stringify(server.headers, null, 1)

      return h(
        'div',
        { style: { ...BOX, marginTop: 8, background: 'transparent' } },
        h(
          'div',
          { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 } },
          h('strong', { style: { fontSize: 12.5 } }, server.name === undefined || server.name === '' ? `${t('serversSection')} ${index + 1}` : server.name),
          h(
            'button',
            {
              type: 'button',
              onClick: () => onRemove(index),
              style: { fontSize: 11, padding: '1px 8px', cursor: 'pointer' },
            },
            t('remove'),
          ),
        ),
        label(t('nameField'), text(server.name, (v) => set('name', v), 'magpie', true), t('nameHint')),
        label(
          t('via'),
          h(
            'select',
            {
              value: mode,
              onChange: (e) => {
                if (e.target.value === 'command') {
                  const next = { ...server, command: server.command ?? '' }
                  delete next.url
                  onChange(next)
                } else {
                  const next = { ...server, url: server.url ?? '' }
                  delete next.command
                  onChange(next)
                }
              },
              style: { ...FIELD, marginTop: 3 },
            },
            h('option', { value: 'url' }, 'Streamable HTTP (url)'),
            h('option', { value: 'command' }, 'stdio (command)'),
          ),
        ),
        mode === 'url'
          ? label(t('urlField'), text(server.url, (v) => set('url', v), 'http://127.0.0.1:3425/mcp/magpie/hub', true))
          : h(
              React.Fragment,
              null,
              label(t('commandField'), text(server.command, (v) => set('command', v), 'npx', true)),
              label(
                t('argsField'),
                text(list(server.args), (v) => set('args', parseList(v)), '-y, @scope/server', true),
                t('argsHint'),
              ),
              label(
                t('envField'),
                text(list(server.env === undefined ? [] : Object.entries(server.env).map(([k, v]) => `${k}=${v}`)), (v) => {
                  const out = {}
                  for (const pair of parseList(v)) {
                    const at = pair.indexOf('=')
                    if (at > 0) out[pair.slice(0, at)] = pair.slice(at + 1)
                  }
                  set('env', Object.keys(out).length === 0 ? undefined : out)
                }, 'TOKEN=abc, DEBUG=1', true),
                t('envHint'),
              ),
            ),
        label(
          t('headersField'),
          h('textarea', {
            value: headersText,
            spellCheck: false,
            rows: 2,
            placeholder: '{"Authorization": "Bearer …"}',
            onChange: (e) => {
              const raw = e.target.value.trim()
              if (raw === '') return set('headers', undefined)
              try {
                set('headers', JSON.parse(raw))
              } catch {
                set('headersInvalid', true)
              }
            },
            style: { ...FIELD, marginTop: 3, fontFamily: MONO, resize: 'vertical' },
          }),
          server.headersInvalid === true ? t('headersBad') : t('headersHint'),
        ),
        h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 } },
          label(t('maxSkills'), text(server.maxSkills, (v) => set('maxSkills', v === '' ? undefined : Number(v)), '100')),
          label(t('timeout'), text(server.timeoutMs, (v) => set('timeoutMs', v === '' ? undefined : Number(v)), '30000')),
          label(t('include'), text(list(server.include), (v) => set('include', parseList(v)), 'magpie-*, docs-*'), t('includeHint')),
          label(t('exclude'), text(list(server.exclude), (v) => set('exclude', parseList(v)), 'internal-*'), t('excludeHint')),
        ),
        h(
          'label',
          { style: { display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, cursor: 'pointer' } },
          h('input', {
            type: 'checkbox',
            checked: server.enabled !== false,
            onChange: (e) => set('enabled', e.target.checked),
          }),
          t('enabled'),
        ),
      )
    }

    /** Load one skill by URI, for a listing that omitted it. */
    function ByUri(props) {
      const t = props.t
      const [uri, setUri] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [result, setResult] = React.useState()
      const go = async () => {
        setBusy(true)
        setResult(undefined)
        try {
          const response = await fetch(ACT_PATH, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ uri: uri.trim() }),
          })
          const answer = await response.json().catch(() => ({}))
          setResult(answer)
        } catch (e) {
          setResult({ ok: false, error: e instanceof Error ? e.message : String(e) })
        } finally {
          setBusy(false)
        }
      }
      return h(
        'details',
        { style: { marginTop: 10 } },
        h('summary', { style: { cursor: 'pointer', fontSize: 12.5 } }, h('strong', null, t('byUri'))),
        h('p', { style: { fontSize: 11.5, opacity: 0.7, margin: '6px 0' } }, t('byUriHint')),
        h(
          'div',
          { style: { display: 'flex', gap: 8 } },
          h('input', {
            type: 'text',
            value: uri,
            placeholder: 'skill://name/SKILL.md',
            onChange: (e) => setUri(e.target.value),
            style: { ...FIELD, flex: 1, fontFamily: MONO },
          }),
          h(
            'button',
            { type: 'button', onClick: () => void go(), disabled: busy || uri.trim() === '', style: { fontSize: 12, padding: '3px 12px', cursor: 'pointer' } },
            busy ? t('testing') : t('load'),
          ),
        ),
        result === undefined
          ? null
          : h(
              'div',
              { style: { fontSize: 11.5, marginTop: 6, opacity: 0.9 } },
              result.ok === true
                ? `✓ ${result.server} · ${result.name} · ${result.contentBytes} bytes`
                : `✗ ${result.error ?? 'refused'}`,
            ),
      )
    }

    function ConfigEditor(props) {
      const { config, onSaved } = props
      const t = props.t ?? ((key) => EN[key] ?? key)
      const [servers, setServers] = React.useState(() => (Array.isArray(config.servers) ? config.servers : []))
      const [flags, setFlags] = React.useState(() => ({
        namespace: config.namespace !== false,
        allowDynamic: config.allowDynamic === true,
        materialize: config.materialize !== false,
        verifyEveryLoad: config.verifyEveryLoad !== false,
      }))
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState()
      const [adv, setAdv] = React.useState(() => ({
        cacheDir: config.cacheDir ?? '',
        refreshSeconds: Math.round((config.refreshMs ?? 300000) / 1000),
        descriptionMaxChars: config.descriptionMaxChars ?? 1024,
        auditFile: config.auditFile ?? '',
        auditMaxEntries: config.auditMaxEntries ?? 500,
      }))
      const [audit, setAudit] = React.useState(() => ({
        on: config.audit !== false,
        bodies: config.auditBodies === true,
      }))

      const clean = (server) => {
        const out = {}
        for (const [key, value] of Object.entries(server)) {
          if (value === undefined || value === '' || value === null) continue
          if (key === 'headersInvalid') continue
          if (Array.isArray(value) && value.length === 0) continue
          out[key] = value
        }
        if (out.command !== undefined && out.url === undefined) delete out.url
        if (out.url !== undefined) delete out.command
        return out
      }

      const save = async () => {
        setBusy(true)
        setError(undefined)
        try {
          const response = await fetch(CONFIG_PATH, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              config: {
                ...config,
                servers: servers.map(clean),
                namespace: flags.namespace,
                allowDynamic: flags.allowDynamic,
                materialize: flags.materialize,
                verifyEveryLoad: flags.verifyEveryLoad,
                cacheDir: adv.cacheDir,
                refreshMs: Math.max(1, Number(adv.refreshSeconds) || 1) * 1000,
                descriptionMaxChars: Math.max(1, Number(adv.descriptionMaxChars) || 1),
                audit: audit.on,
                auditBodies: audit.bodies,
                auditFile: adv.auditFile,
                auditMaxEntries: Math.max(1, Number(adv.auditMaxEntries) || 1),
              },
            }),
          })
          const answer = await response.json().catch(() => ({}))
          if (!response.ok || answer.ok !== true) throw new Error(answer.error ?? 'HTTP ' + response.status)
          onSaved()
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e))
        } finally {
          setBusy(false)
        }
      }

      const toggle = (key, title, hint) =>
        h(
          'label',
          { style: { display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 6, cursor: 'pointer' } },
          h('input', {
            type: 'checkbox',
            checked: flags[key],
            onChange: (e) => setFlags((p) => ({ ...p, [key]: e.target.checked })),
          }),
          h('span', { style: { fontSize: 12 } }, title, h('br'), h(Muted, null, h('span', { style: { fontSize: 11 } }, hint))),
        )

      return h(
        'details',
        { style: { ...BOX, marginTop: 10 }, open: servers.length === 0 ? true : undefined },
        h(
          'summary',
          { style: { cursor: 'pointer', fontSize: 13 } },
          h('strong', null, t('serversSection')),
          h(Muted, null, `  ${servers.length}`),
        ),
        h(
          'p',
          { style: { fontSize: 11.5, opacity: 0.7, margin: '6px 0' } },
          t('serversIntro'),
        ),
        servers.map((server, index) =>
          h(ServerForm, {
            key: index,
            server,
            index,
            t,
            onChange: (next) => setServers((prev) => prev.map((s, i) => (i === index ? next : s))),
            onRemove: (i) => setServers((prev) => prev.filter((_, j) => j !== i)),
          }),
        ),
        h(
          'button',
          {
            type: 'button',
            onClick: () => setServers((prev) => [...prev, { name: '', url: '', enabled: true }]),
            style: { marginTop: 8, fontSize: 12, padding: '3px 12px', cursor: 'pointer' },
          },
          t('addServer'),
        ),
        h('div', { style: { marginTop: 10 } }, h('strong', { style: { fontSize: 12.5 } }, t('behaviour'))),
        toggle('verifyEveryLoad', t('verifyEveryLoad'), t('verifyEveryLoadHint')),
        toggle('namespace', t('namespaceOn'), t('namespaceHint')),
        toggle('materialize', t('materializeOn'), t('materializeHint')),
        toggle('allowDynamic', t('allowDynamicOn'), t('allowDynamicHint')),
        h(
          'details',
          { style: { marginTop: 10 } },
          h('summary', { style: { cursor: 'pointer', fontSize: 12.5 } }, h('strong', null, t('advanced'))),
          label(t('cacheDir'), text(adv.cacheDir, (v) => setAdv((p) => ({ ...p, cacheDir: v })), '/path/to/cache', true), t('cacheDirHint')),
          h(
            'div',
            { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 } },
            label(t('refresh'), text(adv.refreshSeconds, (v) => setAdv((p) => ({ ...p, refreshSeconds: v })), '300'), t('refreshHint')),
            label(t('descriptionMax'), text(adv.descriptionMaxChars, (v) => setAdv((p) => ({ ...p, descriptionMaxChars: v })), '1024'), t('descriptionMaxHint')),
          ),
          h('div', { style: { marginTop: 10 } }, h('strong', { style: { fontSize: 12.5 } }, t('audit'))),
          label(t('auditFile'), text(adv.auditFile, (v) => setAdv((p) => ({ ...p, auditFile: v })), '/path/to/audit.jsonl', true), t('auditFileHint')),
          label(t('auditMax'), text(adv.auditMaxEntries, (v) => setAdv((p) => ({ ...p, auditMaxEntries: v })), '500'), t('auditMaxHint')),
          h(
            'label',
            { style: { display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, cursor: 'pointer', marginTop: 6 } },
            h('input', { type: 'checkbox', checked: audit.on, onChange: (e) => setAudit((p) => ({ ...p, on: e.target.checked })) }),
            t('audit'),
          ),
          h(
            'label',
            { style: { display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, cursor: 'pointer', marginTop: 4 } },
            h('input', { type: 'checkbox', checked: audit.bodies, onChange: (e) => setAudit((p) => ({ ...p, bodies: e.target.checked })) }),
            t('auditBodies'),
          ),
          h('div', { style: { fontSize: 10.5, opacity: 0.6, margin: '2px 0 0 21px' } }, t('auditBodiesHint')),
        ),
        error === undefined ? null : h('p', { style: { fontSize: 12, opacity: 0.85 } }, error),
        h(
          'button',
          {
            type: 'button',
            onClick: () => void save(),
            disabled: busy,
            style: { marginTop: 10, fontSize: 12, padding: '4px 14px', cursor: 'pointer' },
          },
          busy ? t('saving') : t('save'),
        ),
      )
    }

    /** What the cache holds, and a way to take it back. */
    function CacheSection(props) {
      const t = props.t
      const [state, setState] = React.useState({ loading: true })
      const [busy, setBusy] = React.useState()

      const load = React.useCallback(async () => {
        setState((p) => ({ ...p, loading: true }))
        try {
          const response = await fetch(CACHE_PATH)
          setState({ loading: false, data: await response.json() })
        } catch (error) {
          setState({ loading: false, error: error instanceof Error ? error.message : String(error) })
        }
      }, [])

      React.useEffect(() => { void load() }, [load])

      const remove = async (entry) => {
        setBusy(entry === undefined ? '*' : `${entry.server}/${entry.skill}`)
        try {
          const query = entry === undefined ? '' : `?server=${encodeURIComponent(entry.server)}&skill=${encodeURIComponent(entry.skill)}`
          const response = await fetch(CACHE_PATH + query, { method: 'DELETE' })
          const answer = await response.json().catch(() => ({}))
          if (answer.cache !== undefined) setState({ loading: false, data: answer.cache })
          else void load()
          props.onChanged?.()
        } finally {
          setBusy(undefined)
        }
      }

      const totals = state.data?.totals
      const entries = state.data?.entries ?? []

      return h(
        'details',
        { style: { ...BOX, marginTop: 10 } },
        h(
          'summary',
          { style: { cursor: 'pointer', fontSize: 13 } },
          h('strong', null, t('cacheTitle')),
          h(Muted, null,
            totals === undefined
              ? ''
              : `  ${totals.skills} · ${fmtBytes(totals.bytes)}`),
        ),
        h('p', { style: { fontSize: 11.5, opacity: 0.7, margin: '6px 0' } }, t('cacheHint')),
        h('div', { style: { fontSize: 10.5, opacity: 0.55, fontFamily: MONO, marginBottom: 6, wordBreak: 'break-all' } },
          state.data?.root ?? ''),
        entries.length === 0
          ? h('div', { style: { fontSize: 12 } }, h(Muted, null, state.loading === true ? t('loading') : t('cacheEmpty')))
          : h(
              'div',
              null,
              h(
                'div',
                {
                  style: {
                    display: 'grid',
                    gridTemplateColumns: '1fr 46px 64px 1fr 58px',
                    gap: 8,
                    fontSize: 11,
                    opacity: 0.55,
                    paddingBottom: 2,
                  },
                },
                h('span', null, t('skillCol')),
                h('span', null, t('filesCol')),
                h('span', null, t('sizeCol')),
                h('span', null, t('writtenCol')),
                h('span', null, ''),
              ),
              entries.map((entry, i) =>
                h(
                  'div',
                  {
                    key: `${entry.server}/${entry.skill}`,
                    style: {
                      display: 'grid',
                      gridTemplateColumns: '1fr 46px 64px 1fr 58px',
                      gap: 8,
                      fontSize: 11.5,
                      padding: '4px 0',
                      alignItems: 'center',
                      borderTop: i === 0 ? 'none' : '1px solid color-mix(in srgb, currentColor 8%, transparent)',
                    },
                  },
                  h('span', { style: { fontFamily: MONO, overflow: 'hidden', textOverflow: 'ellipsis' } }, `${entry.server}/${entry.skill}`),
                  h('span', { style: { fontVariantNumeric: 'tabular-nums', opacity: 0.8 } }, entry.files),
                  h('span', { style: { fontVariantNumeric: 'tabular-nums', opacity: 0.8 } }, fmtBytes(entry.bytes)),
                  h('span', { style: { opacity: 0.6 } }, when(entry.updatedAt)),
                  h(
                    'button',
                    {
                      type: 'button',
                      onClick: () => void remove(entry),
                      style: { fontSize: 10.5, padding: '1px 7px', cursor: 'pointer' },
                    },
                    busy === `${entry.server}/${entry.skill}` ? '…' : t('remove'),
                  ),
                ),
              ),
              h(
                'button',
                {
                  type: 'button',
                  onClick: () => void remove(undefined),
                  style: { marginTop: 8, fontSize: 11.5, padding: '3px 12px', cursor: 'pointer' },
                },
                busy === '*' ? '…' : t('cacheClearAll'),
              ),
            ),
      )
    }

    /** The audit trail: what was called, what came back, how long it took. */
    function LogSection(props) {
      const t = props.t
      const [state, setState] = React.useState({ loading: true })
      const [kind, setKind] = React.useState('')
      const [level, setLevel] = React.useState('')

      const load = React.useCallback(async () => {
        setState((p) => ({ ...p, loading: true }))
        try {
          const query = new URLSearchParams()
          query.set('limit', '200')
          if (kind !== '') query.set('kind', kind)
          if (level !== '') query.set('level', level)
          const response = await fetch(`${LOG_PATH}?${query}`)
          const data = await response.json()
          setState({ loading: false, data })
        } catch (error) {
          setState({ loading: false, error: error instanceof Error ? error.message : String(error) })
        }
      }, [kind, level])

      React.useEffect(() => { void load() }, [load])

      const clear = async () => {
        await fetch(LOG_PATH, { method: 'DELETE' })
        void load()
      }

      const records = state.data?.records ?? []
      const size = state.data?.size
      const kinds = ['connect', 'discover', 'initialize', 'list', 'get', 'read', 'verify', 'materialize', 'config', 'error']
      const tone = (r) => (r.level === 'error' ? 1 : r.level === 'warn' ? 0.85 : 0.62)

      return h(
        'details',
        { style: { ...BOX, marginTop: 10 } },
        h(
          'summary',
          { style: { cursor: 'pointer', fontSize: 13 } },
          h('strong', null, t('audit')),
          h(Muted, null,
            `  ${size === undefined ? '' : `${size.held}/${size.max}`}`,
            size?.file === undefined ? '' : `  ·  ${size.file}`),
        ),
        h(
          'p',
          { style: { fontSize: 11.5, opacity: 0.7, margin: '6px 0' } },
          t('auditHint'),
        ),
        size?.fileError === undefined
          ? null
          : h('p', { style: { fontSize: 11.5, margin: '2px 0' } }, `⚠ ${t('auditFileError')}: ${size.fileError}`),
        h(
          'div',
          { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 } },
          h(
            'select',
            {
              value: kind,
              onChange: (e) => setKind(e.target.value),
              style: { ...FIELD, width: 'auto' },
            },
            h('option', { value: '' }, t('allKinds')),
            kinds.map((k) => h('option', { key: k, value: k }, k)),
          ),
          h(
            'select',
            {
              value: level,
              onChange: (e) => setLevel(e.target.value),
              style: { ...FIELD, width: 'auto' },
            },
            h('option', { value: '' }, t('allLevels')),
            h('option', { value: 'warn' }, 'warn+'),
            h('option', { value: 'error' }, 'error'),
          ),
          h(
            'button',
            { type: 'button', onClick: () => void load(), style: { fontSize: 11.5, padding: '3px 10px', cursor: 'pointer' } },
            state.loading === true ? t('loading') : t('refreshNow'),
          ),
          h(
            'button',
            { type: 'button', onClick: () => void clear(), style: { fontSize: 11.5, padding: '3px 10px', cursor: 'pointer' } },
            t('auditClear'),
          ),
        ),
        records.length === 0
          ? h('div', { style: { fontSize: 12 } }, h(Muted, null, t('auditEmpty')))
          : h(
              'div',
              { style: { maxHeight: 320, overflowY: 'auto' } },
              records.map((r, i) =>
                h(
                  'div',
                  {
                    key: `${r.at}-${i}`,
                    style: {
                      display: 'grid',
                      gridTemplateColumns: '54px 74px 90px 1fr 42px',
                      gap: 8,
                      fontSize: 11,
                      padding: '3px 0',
                      borderTop: i === 0 ? 'none' : '1px solid color-mix(in srgb, currentColor 8%, transparent)',
                      opacity: tone(r),
                    },
                  },
                  h('span', { style: { fontVariantNumeric: 'tabular-nums' } }, r.at.slice(11, 19)),
                  h('span', null, r.kind),
                  h('span', { style: { fontFamily: MONO, overflow: 'hidden', textOverflow: 'ellipsis' } }, r.server ?? '—'),
                  h('span', { title: r.detail ?? '' }, r.detail ?? ''),
                  h('span', { style: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } }, r.ms === undefined ? '' : `${r.ms}ms`),
                ),
              ),
            ),
      )
    }

    /**
     * Keep a render error inside this section.
     *
     * A plugin that throws while rendering takes the whole settings page with
     * it — the user sees white and has nothing to report. Catching here turns
     * that into a message they can read back, and the rest of the page still
     * works.
     */
    class Boundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: undefined }
      }

      static getDerivedStateFromError(error) {
        return { error }
      }

      render() {
        if (this.state.error === undefined) return this.props.children
        const detail = this.state.error instanceof Error ? this.state.error.message : String(this.state.error)
        return h(
          'div',
          { style: { ...BOX, borderColor: 'color-mix(in srgb, #f85149 45%, transparent)' } },
          h('strong', { style: { fontSize: 13 } }, this.props.title ?? 'MCP skills'),
          h('div', { style: { fontSize: 12, marginTop: 6, opacity: 0.9 } }, detail),
          h(
            'button',
            {
              type: 'button',
              onClick: () => this.setState({ error: undefined }),
              style: { marginTop: 8, fontSize: 11.5, padding: '2px 10px', cursor: 'pointer' },
            },
            this.props.retryLabel ?? 'Retry',
          ),
        )
      }
    }

    /**
     * Three pages, split by what someone came here to do.
     *
     * Not by object: servers appear under Skills (with their cost and state) and
     * again under Configuration (as something to edit), because those are two
     * different tasks and forcing them together is what made the old single page
     * a scroll.
     *
     * - Skills      what is in the catalog, is it healthy, is it worth its cost
     * - Configure   servers, behaviour, advanced — rare, and saved as one thing
     * - Diagnostics the audit log and the cache inventory — where you go when
     *               something is wrong
     */
    function TabBar(props) {
      const { tab, onChange, t, counts } = props
      const tabs = [
        ['skills', t('tabSkills'), counts.skills],
        ['config', t('tabConfig'), undefined],
        ['diagnostics', t('tabDiagnostics'), counts.diagnostics],
      ]
      return h(
        'div',
        { role: 'tablist', style: { display: 'flex', gap: 2, borderBottom: LINE, marginBottom: 10 } },
        tabs.map(([id, label, count]) =>
          h(
            'button',
            {
              key: id,
              type: 'button',
              role: 'tab',
              'aria-selected': tab === id,
              onClick: () => onChange(id),
              style: {
                display: 'flex',
                gap: 6,
                alignItems: 'baseline',
                background: 'transparent',
                border: 'none',
                borderBottom: tab === id ? '2px solid currentColor' : '2px solid transparent',
                marginBottom: -1,
                color: 'inherit',
                cursor: 'pointer',
                padding: '5px 10px 4px',
                fontSize: 12.5,
                fontWeight: tab === id ? 600 : 400,
                opacity: tab === id ? 1 : 0.62,
              },
            },
            label,
            count === undefined ? null : h(Muted, null, h('span', { style: { fontSize: 10.5 } }, String(count))),
          ),
        ),
      )
    }

    function Panel(props) {
      const t = props.t ?? ((key) => EN[key] ?? key)
      const [state, setState] = React.useState({ loading: true })
      const [busyName, setBusyName] = React.useState()
      const [results, setResults] = React.useState({})
      const [probing, setProbing] = React.useState()
      const [tab, setTab] = React.useState('skills')

      const load = React.useCallback(async () => {
        setState((prev) => ({ ...prev, loading: true, error: undefined }))
        try {
          const [statusRes, configRes] = await Promise.all([
            fetch(STATUS_PATH, { headers: { accept: 'application/json' } }),
            fetch(CONFIG_PATH, { headers: { accept: 'application/json' } }),
          ])
          if (!statusRes.ok) throw new Error('HTTP ' + statusRes.status)
          setState({
            loading: false,
            data: await statusRes.json(),
            config: configRes.ok ? await configRes.json() : undefined,
          })
        } catch (error) {
          setState({ loading: false, error: error instanceof Error ? error.message : String(error) })
        }
      }, [])

      const act = React.useCallback(
        async (action, name) => {
          if (name !== undefined) setBusyName(name)
          try {
            const response = await fetch(ACT_PATH, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ action, name }),
            })
            const answer = await response.json().catch(() => ({}))
            if (name !== undefined) {
              setResults((prev) => ({
                ...prev,
                [name]: answer.ok === true ? { ok: true, contentBytes: answer.contentBytes, ms: answer.ms, path: answer.path } : { ok: false, error: answer.error },
              }))
            }
            if (answer.status !== undefined) setState((prev) => ({ ...prev, data: answer.status }))
            else void load()
          } finally {
            setBusyName(undefined)
          }
        },
        [load],
      )

      const [pulling, setPulling] = React.useState()

      const pull = React.useCallback(async (name) => {
        setPulling(name ?? '*')
        try {
          const response = await fetch(ACT_PATH, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(name === undefined ? { action: 'pull' } : { action: 'pull', name }),
          })
          const answer = await response.json().catch(() => ({}))
          if (answer.status !== undefined) setState((prev) => ({ ...prev, data: answer.status }))
        } finally {
          setPulling(undefined)
        }
      }, [])

      const exclude = React.useCallback(async (name) => {
        try {
          const response = await fetch(ACT_PATH, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'exclude', name }),
          })
          const answer = await response.json().catch(() => ({}))
          if (answer.status !== undefined) setState((prev) => ({ ...prev, data: answer.status, config: answer.config ?? prev.config }))
        } finally {
          void load()
        }
      }, [load])

      const probe = React.useCallback(async (name) => {
        setProbing(name)
        try {
          const response = await fetch(ACT_PATH, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'probe', name }),
          })
          const answer = await response.json().catch(() => ({}))
          if (answer.status !== undefined) setState((prev) => ({ ...prev, data: answer.status }))
        } finally {
          setProbing(undefined)
        }
      }, [])

      React.useEffect(() => {
        void load()
      }, [load])

      const data = state.data
      const totals = data?.totals
      return h(
        'section',
        { style: { display: 'block', fontSize: 13, lineHeight: 1.5 } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' } },
          h('strong', { style: { fontSize: 14 } }, t('title')),
          h(
            'button',
            {
              type: 'button',
              disabled: state.loading === true,
              onClick: () => void load(),
              title: t('refreshHint'),
              style: { fontSize: 12, padding: '2px 10px', cursor: 'pointer' },
            },
            state.loading === true ? t('loading') : t('refreshNow'),
          ),
          h(
            'button',
            {
              type: 'button',
              onClick: () => void act('refresh'),
              title: t('rereadHint'),
              style: { fontSize: 12, padding: '2px 10px', cursor: 'pointer' },
            },
            t('reread'),
          ),
          h(
            'button',
            {
              type: 'button',
              onClick: () => void pull(),
              disabled: pulling !== undefined,
              title: t('pullHint'),
              style: { fontSize: 12, padding: '2px 10px', cursor: 'pointer' },
            },
            pulling === undefined ? t('pullAll') : t('pulling'),
          ),
          h(Muted, null, h('span', { style: { fontSize: 11 } }, data === undefined ? '' : t('updated') + ' ' + when(data.updatedAt))),
        ),
        h(TabBar, {
          tab,
          onChange: setTab,
          t,
          counts: {
            skills: totals === undefined ? undefined : totals.skills,
            diagnostics: data?.audit === undefined ? undefined : data.audit.held,
          },
        }),
        state.error === undefined
          ? null
          : h('p', { style: { fontSize: 12 } }, 'Could not read the status: ' + state.error),
        tab !== 'skills'
          ? null
          : h('p', { style: { fontSize: 12, opacity: 0.72, margin: '0 0 8px' } }, t('intro')),
        tab !== 'skills' || data?.catalogBudget === undefined
          ? null
          : h(
              'div',
              { style: { ...BOX, marginBottom: 8, display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 11.5 } },
              h('span', null, `${t('budget')}: `, h('strong', null, `~${data.catalogBudget.tokens}`), h(Muted, null, ' tokens')),
              h(Muted, null, `${t('budgetUnused')} ${data.catalogBudget.unused}`),
              data.catalogBudget.changed === 0
                ? null
                : h('span', { style: { color: '#d29922' } }, `${t('budgetChanged')} ${data.catalogBudget.changed}`),
            ),
        tab !== 'skills' || totals === undefined
          ? null
          : h(
              'div',
              { style: { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 4 } },
              h(Stat, { value: totals.enabled + '/' + totals.servers, label: t('serversOn') }),
              h(Stat, { value: totals.skills, label: t('skills') }),
              h(Stat, { value: totals.files, label: t('files') }),
              h(Stat, { value: fmtBytes(totals.bytes), label: t('published') }),
              h(Stat, { value: totals.loads ?? 0, label: t('loads') }),
              h(Stat, { value: totals.refusals ?? 0, label: t('refused') }),
            ),
        tab !== 'skills' || data === undefined
          ? null
          : data.servers.length === 0
            ? h(
                'div',
                { style: { ...BOX, marginTop: 6 } },
                h('div', { style: { fontSize: 13 } }, t('noServers')),
                h(
                  'p',
                  { style: { fontSize: 12, opacity: 0.75, margin: '4px 0 0' } },
                  t('noServersHint'),
                ),
              )
            : data.servers.map((server) =>
                h(ServerCard, {
                  key: server.name,
                  server,
                  onTest: (name) => void act('verify', name),
                  onProbe: (name) => void probe(name),
                  onPull: (name) => void pull(name),
                  exclude,
                  pulling,
                  probing,
                  busyName,
                  results,
                  t,
                }),
              ),
        tab !== 'config'
          ? null
          : state.config === undefined
            ? h('div', { style: { ...BOX, fontSize: 12 } }, h(Muted, null, t('loading')))
            : h(ConfigEditor, { config: state.config, onSaved: () => void load(), t }),
        tab === 'diagnostics' ? h(LogSection, { t }) : null,
        tab === 'diagnostics' ? h(CacheSection, { t, onChanged: () => void load() }) : null,
        tab === 'skills' ? h(ByUri, { t }) : null,
        data === undefined
          ? null
          : h(
              'p',
              { style: { opacity: 0.55, fontSize: 11, marginTop: 8 } },
              'Cache ',
              h('code', { style: { fontFamily: MONO } }, data.cacheDir),
              ` · refresh ${Math.round(data.refreshMs / 1000)}s`,
              ` · generated skills ${data.allowDynamic ? 'allowed' : 'declined'}`,
              ` · files ${data.materialize ? 'written' : 'not written'}`,
            ),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'dsh-skills-over-mcp: dictionaries')
        const t = ctx.locale.bind(NS)
        const Bound = () => h(Boundary, { title: t('title'), retryLabel: t('refreshNow') }, h(Panel, { t }))
        // `label` is the sidebar row's text: the shell renders whatever the
        // registrant gives it and keeps an empty rail entry when none is given.
        // `locale` names the dictionary that text resolves through.
        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            { name: 'settings.section', id: NS, order: 5, label: () => t('title'), locale: NS },
            Bound,
          ),
        )
      },
    }
  },
})
