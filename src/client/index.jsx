import React from 'react'

import { diffLines, diffSummary, fileTree } from './diff.js'
import { mergeRows, parseServersText, toCanonical } from './config-format.js'

const NS = 'dsh-skills-over-mcp';
const DICT = {
  zh: {
    title: 'MCP 技能',
    intro: 'MCP 服务器通过 Skills 扩展发布的技能，进入 harness 自己的技能目录。每次加载都按服务器列出的 SHA-256 校验；技能的文件会写入缓存，正文里引用的 relative 路径才用得上。',
    refreshNow: '刷新状态',
    reread: '重新读取目录',
    rereadHint: '让服务器重新枚举一次技能清单（会发一次 skills/list）。目录没更新时用它。',
    refreshHint: '只重新读本页的数字，不联系服务器。',
    pullHint: '把已列出的技能文件提前下载到缓存。**注意：SEP-2640 禁止宿主提前取文件**，所以这个动作需要先在配置里打开 allowPrefetch。',
    prefetchForbidden: '预取默认关闭：规范要求宿主不得提前取文件。在「高级」里打开 allowPrefetch 才可用。',
    directoryReadUnused: '服务器支持目录读（未使用）',
    serversOn: '在线服务器',
    skills: '技能',
    files: '文件',
    published: '发布体积',
    loads: '加载次数',
    refused: '被拒次数',
    noServers: '还没有服务器。',
    noServersCta: '去配置页添加',
    noServersHint: '在「配置」页添加：走 Streamable HTTP 的填 url，走 stdio 的填 command。',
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
    pending: '待批准',
    policyTrust: '全部信任',
    policyReview: '标记录入（默认）',
    policyPin: '逐版本批准',
    isNew: '新',
    unreviewed: '未阅',
    reviewBanner: '项有变化',
    newBanner: '项新增',
    viewAs: '视图',
    shape: '形态',
    sumAdded: '新增',
    sumUpdated: '更新',
    sumKept: '沿用原策略',
    sumRemoved: '移除',
    viewJson: '切到 JSON',
    viewForm: '切到表单',
    shapeFull: '完整（本插件）',
    shapeCanonical: '通用（MCP）',
    canonicalHint: '通用形态只含连接信息（command/args/env/url/headers），可直接粘贴到其它 MCP 客户端；策略字段（启用、筛选、上限、重试）不会随它走。',
    canonicalNote: '只含连接：其它客户端能直接用；本机的策略设置不在其中。',
    viewBody: '查看正文',
    bodyTitle: '正文',
    bodyLoading: '读取中…',
    bodyRefused: '这个版本没通过校验，不显示内容',
    bodyPrev: '与上次已阅版本的差异',
    bodyNoPrev: '还没有已阅的版本可比对。标记已阅后会保存当时的内容，之后改动能逐行对比。',
    bodyLines: '行',
    bodyBinary: '二进制文件，不显示内容',
    markRead: '标记已阅',
    markReadAll: '全部标记已阅',
    markReadHint: '记录你「看过这个版本」。不改任何行为，只让计数归零——它是一份阅读记录，不是闸门。',
    filename: '文件',
    signals: '可疑文本',
    pendingHint: '这个版本还没被批准，模型不会自己开始用它。批准后绑定到当前版本；服务器改了任何文件，会重新变为待批准。',
    approve: '批准',
    approveAll: '批准全部',
    pendingAt: '截至',
    pendingNote: '只包含此刻列出的这些；之后新增的会另算。',
    approveAllConfirm: '批准这',
    approveAllCount: '项？',
    approveAllHint: '批准这台服务器当前全部待批准技能。批准绑定到各自的当前版本，服务器之后改了哪个，哪个就重新待批准。',
    cancel: '取消',
    following: '持续信任',
    followingHint: '服务器以后改这个技能时自动接受新版本，不再逐个批准。仍然记录每次接受的版本；可以随时取消。',
    follow: '持续信任',
    unfollow: '取消持续信任',
    revoke: '撤销批准',
    userOnly: '仅用户可调用',
    userOnlyHint: '模型不能自己开始用它，你可以。',
    dynamiC: '生成型',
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
    cache: '缓存'
  },
  en: {}
};
const EN = {
  title: 'MCP skills',
  intro: "Skills an MCP server publishes with the Skills extension, in this harness's own catalog. Every load is checked against the SHA-256 its server listed; files are written under the cache so a body can reference them.",
  refreshNow: 'Refresh',
  reread: 'Re-read catalogs',
  serversOn: 'servers on',
  skills: 'skills',
  rereadHint: 'Ask each server to enumerate its skills again (one skills/list per server). Use it when the catalog looks stale.',
  refreshHint: 'Re-read the numbers on this page only; nothing is asked of the servers.',
  pullHint: 'Download the listed skills\' files into the cache now, so a first use does not wait on the network. The catalog is unchanged.',
  files: 'files',
  published: 'published',
  loads: 'loads',
  refused: 'refused',
  noServers: 'No servers yet.',
  noServersCta: 'Add one on Configure',
  noServersHint: 'Add one on the Configure tab: a url for Streamable HTTP, or a command for stdio.',
  configure: 'Servers',
  behaviour: 'Behaviour',
  add: '+ Add server',
  save: 'Save',
  saving: 'Saving…',
  remove: 'Remove',
  loading: 'Reading…',
  test: 'Load and verify',
  testing: 'Testing…',
  never: 'never',
  updated: 'updated',
  serversSection: 'Servers',
  behaviour: 'Behaviour',
  addServer: '+ Add server',
  nameField: 'Name',
  nameHint: 'Becomes the prefix of every skill this server publishes.',
  via: 'Reached over',
  urlField: 'URL',
  commandField: 'Command',
  argsField: 'Arguments',
  argsHint: 'Comma separated.',
  envField: 'Environment',
  envHint: 'Comma separated KEY=value pairs.',
  headersField: 'Headers',
  headersHint: 'JSON. A gateway key goes here.',
  headersBad: 'Not valid JSON yet — it is ignored until it is.',
  maxSkills: 'Max skills',
  timeout: 'Timeout (ms)',
  include: 'Include',
  includeHint: 'Comma separated patterns; empty means every skill.',
  exclude: 'Exclude',
  excludeHint: 'Wins over include.',
  enabled: 'Enabled',
  serversIntro: 'A server here is read for the skills it publishes with the Skills extension. Saving applies at once and survives a restart; the patch in your profile stays the default.',
  namespaceOn: 'Prefix skill names with the server',
  namespaceHint: 'Off is only safe with a single server.',
  materializeOn: "Write a loaded skill's files",
  materializeHint: 'Lets the body reference `references/…` through the cache.',
  allowDynamicOn: 'Allow generated skills',
  allowDynamicHint: 'A generated skill publishes no digest, so nothing can verify it.',
  byUri: 'Load by URI',
  byUriHint: 'A listing may be partial or absent; a URI alone is enough to load and verify one skill.',
  load: 'Load',
  advanced: 'Advanced',
  cacheDir: 'Cache directory',
  cacheDirHint: 'Where a skill\'s files are written; empty uses the default.',
  refresh: 'Refresh interval (s)',
  refreshHint: 'Re-read interval when a server sends no ttlMs.',
  descriptionMax: 'Description budget',
  descriptionMaxHint: 'How much of each description reaches the catalog; caps context spend.',
  noManifest: 'This skill publishes no file manifest.',
  frontMatter: 'Front matter',
  error: 'Error',
  cache: 'Cache'
};
DICT.en = EN;
const STATUS_PATH = '/api/dsh-skills-over-mcp/status';
const CONFIG_PATH = '/api/dsh-skills-over-mcp/config';
const ACT_PATH = '/api/dsh-skills-over-mcp/act';
const LOG_PATH = '/api/dsh-skills-over-mcp/log';
const CACHE_PATH = '/api/dsh-skills-over-mcp/cache';
const SKILL_PATH = '/api/dsh-skills-over-mcp/skill';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const LINE = '1px solid color-mix(in srgb, currentColor 14%, transparent)';
const BOX = {
  border: LINE,
  borderRadius: 8,
  padding: '10px 12px',
  background: 'color-mix(in srgb, currentColor 3%, transparent)'
};
const fmtBytes = n => {
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
};
const when = iso => {
  if (typeof iso !== 'string' || iso === '') return 'never';
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms)) return 'never';
  if (ms < 60_000) return 'just now';
  if (ms < 3_600_000) return Math.round(ms / 60_000) + 'm ago';
  if (ms < 86_400_000) return Math.round(ms / 3_600_000) + 'h ago';
  return Math.round(ms / 86_400_000) + 'd ago';
};
const Muted = p => <span {...{
  style: {
    opacity: 0.62
  }
}}>{p.children}</span>;
function Stat(props) {
  return <div {...{
    style: {
      ...BOX,
      padding: '8px 10px',
      minWidth: 84
    }
  }}>{<div {...{
      style: {
        fontSize: 20,
        fontVariantNumeric: 'tabular-nums',
        lineHeight: 1.2
      }
    }}>{String(props.value)}</div>}{<Muted>{<div {...{
        style: {
          fontSize: 11
        }
      }}>{props.label}</div>}</Muted>}</div>;
}
function FileTable(props) {
  const rows = props.files ?? [];
  if (rows.length === 0) return <Muted>This skill publishes no file manifest.</Muted>;
  return <div {...{
    style: {
      marginTop: 6
    }
  }}>{rows.map(f => <div {...{
      key: f.uri,
      style: {
        display: 'grid',
        gridTemplateColumns: '1fr 68px 84px',
        gap: 8,
        fontSize: 11.5,
        padding: '2px 0',
        borderTop: LINE
      }
    }}>{<span {...{
        style: {
          fontFamily: MONO,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }
      }}>{f.path}</span>}{<span>{fmtBytes(f.size)}</span>}{<Muted>{<span {...{
          style: {
            fontFamily: MONO
          }
        }}>{f.digest}</span>}</Muted>}</div>)}</div>;
}
/** A button that opens the body panel, and the panel when open. */
function BodyToggle(props) {
  const { skill, t } = props;
  const [open, setOpen] = React.useState(false);
  return <React.Fragment>
    {<button {...{
        type: 'button',
        onClick: e => { e.stopPropagation(); setOpen(v => !v); },
        style: { fontSize: 11.5, padding: '2px 10px', cursor: 'pointer' }
      }}>{t('viewBody')}</button>}
    {open ? <div style={{ flexBasis: '100%' }}><BodyView name={skill.name} t={t} /></div> : null}
  </React.Fragment>;
}

/**
 * A skill's files: a tree on the left, one file read-only on the right.
 *
 * Not an editor, deliberately: the content belongs to a server, and an editor
 * would imply a local ownership the user does not have. What the panel owes them
 * is the structure and the text, so a change can be judged rather than clicked
 * past — which is why the body also shows a line diff against the revision last
 * reviewed.
 */
function BodyView(props) {
  const { name, t } = props;
  const [selected, setSelected] = React.useState();
  const [collapsed, setCollapsed] = React.useState(() => new Set());
  const [state, setState] = React.useState({ loading: true });

  React.useEffect(() => {
    let live = true;
    setState({ loading: true });
    const query = selected === undefined ? '' : `&file=${encodeURIComponent(selected)}`;
    fetch(`${SKILL_PATH}?name=${encodeURIComponent(name)}${query}`)
      .then((r) => r.json())
      .then((data) => { if (live) setState({ loading: false, data }); })
      .catch((error) => { if (live) setState({ loading: false, error: String(error) }); });
    return () => { live = false; };
  }, [name, selected]);

  const data = state.data ?? {};
  // The tree comes from the first response and stays put while files are
  // switched, so the layout does not jump on every click.
  const [allFiles, setAllFiles] = React.useState();
  React.useEffect(() => {
    if (Array.isArray(data.files) && allFiles === undefined) setAllFiles(data.files);
  }, [data.files, allFiles]);
  const tree = allFiles === undefined
    ? undefined
    : fileTree(allFiles, allFiles.find((u) => /\/SKILL\.md$/.test(u)) ?? allFiles[0], collapsed);

  if (state.loading === true) return <div style={{ fontSize: 11.5, opacity: 0.7 }}>{t('bodyLoading')}</div>;
  if (state.error !== undefined) return <div style={{ fontSize: 11.5 }}>{state.error}</div>;
  if (data.ok !== true) return <div style={{ fontSize: 11.5, color: '#d29922' }}>{t('bodyRefused')}: {data.error}</div>;

  const diff = typeof data.previous === 'string' && selected === undefined ? diffLines(data.previous, data.body) : undefined;
  const moved = diff === undefined ? undefined : diffSummary(diff);
  // Extension decides the presentation, the way a file viewer dispatches on
  // extension: JSON is re-indented because a minified manifest is unreadable,
  // everything else is shown as written.
  let shown = String(data.body ?? '');
  if (/\.json$/i.test(String(data.uri ?? ''))) {
    try { shown = JSON.stringify(JSON.parse(shown), null, 2); } catch { /* leave it as it came */ }
  }
  const lines = data.binary === true ? [] : shown.split('\n');

  return <div style={{ display: 'flex', gap: 10, marginTop: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
    {Array.isArray(tree) && tree.length > 0
      ? <div style={{ minWidth: 150, maxWidth: 210, maxHeight: 260, overflow: 'auto', border: LINE, borderRadius: 6, padding: '4px 2px' }}>
          {tree.map((row, i) => <div key={i}
            onClick={() => {
              // A directory folds; a file selects. Two jobs, one column, which
              // is how a tree reads to anyone who has used one.
              if (row.directory) {
                setCollapsed((prev) => {
                  const next = new Set(prev);
                  if (next.has(row.path)) next.delete(row.path); else next.add(row.path);
                  return next;
                });
              } else {
                setSelected(row.uri === allFiles?.[0] ? undefined : row.uri);
              }
            }}
            style={{
              fontFamily: MONO,
              fontSize: 10.5,
              padding: '1px 6px 1px ' + (6 + row.depth * 10) + 'px',
              cursor: 'pointer',
              opacity: row.directory ? 0.6 : 1,
              fontWeight: row.directory ? 600 : 400,
              background: row.uri !== undefined && row.uri === (selected ?? allFiles?.[0]) ? 'color-mix(in srgb, currentColor 12%, transparent)' : 'transparent',
              borderRadius: 4,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}>{row.directory ? (collapsed.has(row.path) ? '▸ ' : '▾ ') + row.label : row.label}</div>)}
        </div>
      : null}
    <div style={{ flex: 1, minWidth: 260 }}>
      <div style={{ fontSize: 10.5, opacity: 0.6, marginBottom: 3, fontFamily: MONO, wordBreak: 'break-all' }}>
        {String(data.uri ?? '').replace(/^skill:\/\//, '')}{' · '}{data.bytes} B
      </div>
      {diff === undefined ? null : <div style={{ fontSize: 11, opacity: 0.75, marginBottom: 4 }}>
        {t('bodyPrev')}: <span style={{ color: '#3fb950' }}>+{moved.added}</span>{' '}
        <span style={{ color: '#f85149' }}>−{moved.removed}</span>
      </div>}
      {diff === undefined && selected === undefined && data.previous === undefined
        ? <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4 }}>{t('bodyNoPrev')}</div>
        : null}
      {data.binary === true
        ? <div style={{ fontSize: 11.5, opacity: 0.8 }}>{t('bodyBinary')} · {data.bytes} B</div>
        : <div style={{ maxHeight: 260, overflow: 'auto', border: LINE, borderRadius: 6 }}>
            {(diff ?? lines.map((text) => ({ kind: 'same', text }))).map((l, i) => <div key={i} style={{ display: 'flex', background:
              l.kind === 'added' ? 'color-mix(in srgb, #3fb950 16%, transparent)'
                : l.kind === 'removed' ? 'color-mix(in srgb, #f85149 16%, transparent)' : 'transparent' }}>
              <span style={{ fontFamily: MONO, fontSize: 10, opacity: 0.35, minWidth: 30, textAlign: 'right', padding: '0 6px 0 0', userSelect: 'none' }}>{i + 1}</span>
              <span style={{ fontFamily: MONO, fontSize: 10.5, whiteSpace: 'pre-wrap', flex: 1, opacity: l.kind === 'same' ? 0.8 : 1 }}>
                {(l.kind === 'added' ? '+ ' : l.kind === 'removed' ? '− ' : '') + l.text}
              </span>
            </div>)}
          </div>}
    </div>
  </div>;
}

function SkillRow(props) {
  const {
    skill,
    onTest,
    busy,
    result,
    t,
    onExclude,
    onApprove,
    onRevoke,
    onFollow,
    onUnfollow,
    onReviewed
  } = props;
  const tt = t ?? (key => EN[key] ?? key);
  const [open, setOpen] = React.useState(false);
  const uses = skill.uses;
  return <div {...{
    style: {
      borderTop: LINE,
      padding: '5px 0'
    }
  }}>{<div {...{
      onClick: () => setOpen(v => !v),
      style: {
        display: 'grid',
        gridTemplateColumns: '1fr 46px 62px 54px 64px',
        gap: 8,
        fontSize: 12,
        cursor: 'pointer',
        alignItems: 'center'
      }
    }}>{<span {...{
        style: {
          minWidth: 0,
          display: 'flex',
          gap: 6,
          alignItems: 'baseline'
        }
      }}>{<span {...{
          style: {
            fontFamily: MONO
          }
        }}>{(open ? '▾ ' : '▸ ') + skill.name}</span>}{
        // A skill whose bytes moved since the last listing is worth saying
        // out loud: the behaviour the model gets is not the one it had.
        skill.isNew === true ? <span {...{
          style: {
            color: '#8ab4f8',
            fontSize: 11
          }
        }}>{'✦ ' + tt('isNew')}</span> : null}{skill.unreviewed === true && skill.isNew !== true ? <span {...{
          style: {
            color: '#d29922',
            fontSize: 11
          }
        }}>{'◦ ' + tt('unreviewed')}</span> : null}{skill.pending === true ? <span {...{
          style: {
            color: '#d29922',
            fontSize: 11
          },
          title: tt('pendingHint')
        }}>{'⏸ ' + tt('pending')}</span> : null}{skill.userOnly === true ? <span {...{
          style: {
            color: '#8ab4f8',
            fontSize: 11
          },
          title: tt('userOnlyHint')
        }}>{'👤 ' + tt('userOnly')}</span> : null}{skill.changed === undefined ? null : <span {...{
          style: {
            color: '#d29922',
            fontSize: 11
          }
        }}>{'● ' + tt('changed')}</span>}{skill.declared !== undefined && skill.declared !== skill.name ? <Muted>{'← ' + skill.declared}</Muted> : null}</span>}{<span>{String(skill.files)}</span>}{<span>{fmtBytes(skill.bytes)}</span>}{<span {...{
        title: tt('tokensHint')
      }}>{<Muted>{skill.tokens === undefined ? '–' : String(skill.tokens)}</Muted>}</span>}{<Muted>{uses === undefined ? '–' : String(uses.loads)}</Muted>}</div>}{open ? <div {...{
      style: {
        padding: '6px 0 8px 14px'
      }
    }}>{<div {...{
        style: {
          fontSize: 12,
          opacity: 0.85
        }
      }}>{skill.description}</div>}{skill.changed === undefined ? null : <div {...{
        style: {
          fontSize: 11,
          marginTop: 4
        }
      }}>{<span {...{
          style: {
            color: '#d29922'
          }
        }}>{`● ${tt('changedAt')} ${when(skill.changed.at)}`}</span>}{<Muted>{` · ${skill.changed.previous.slice(0, 12)}… → ${skill.changed.current.slice(0, 12)}…`}</Muted>}</div>}{<div {...{
        style: {
          fontSize: 11,
          marginTop: 4
        }
      }}>{<Muted>URI </Muted>}{<code {...{
          style: {
            fontFamily: MONO
          }
        }}>{skill.uri}</code>}{uses === undefined ? null : <Muted>{` · ${uses.loads} load(s), ${uses.refusals} refused · last ${when(uses.lastLoadAt)}`}</Muted>}</div>}{skill.integrity === 'sha256 manifest' ? <div {...{
        style: {
          marginTop: 6
        }
      }}>{<Muted>{<div {...{
            style: {
              fontSize: 11
            }
          }}>Files</div>}</Muted>}{<FileTable {...{
          files: skill.resourceFiles
        }} />}</div> : null}{Object.keys(skill.frontmatter ?? {}).length === 0 ? null : <div {...{
        style: {
          marginTop: 6
        }
      }}>{<Muted>{<div {...{
            style: {
              fontSize: 11
            }
          }}>Front matter</div>}</Muted>}{<code {...{
          style: {
            fontFamily: MONO,
            fontSize: 11,
            display: 'block',
            whiteSpace: 'pre-wrap',
            opacity: 0.85
          }
        }}>{JSON.stringify(skill.frontmatter, null, 1)}</code>}</div>}{<div {...{
        style: {
          marginTop: 8,
          display: 'flex',
          gap: 8,
          alignItems: 'center'
        }
      }}>{<BodyToggle {...{
          skill,
          t: tt
        }} />}{skill.unreviewed === true ? <button {...{
          type: 'button',
          title: tt('markReadHint'),
          onClick: e => {
            e.stopPropagation();
            onReviewed(skill.name);
          },
          style: {
            fontSize: 11.5,
            padding: '2px 10px',
            cursor: 'pointer'
          }
        }}>{tt('markRead')}</button> : null}{skill.pending === true ? <button {...{
          type: 'button',
          title: tt('pendingHint'),
          onClick: e => {
            e.stopPropagation();
            onApprove(skill.name);
          },
          style: {
            fontSize: 11.5,
            padding: '2px 10px',
            cursor: 'pointer'
          }
        }}>{tt('approve')}</button> : null}{skill.pending !== true && skill.revision ? <button {...{
          type: 'button',
          onClick: e => {
            e.stopPropagation();
            onRevoke(skill.name);
          },
          style: {
            fontSize: 11.5,
            padding: '2px 10px',
            cursor: 'pointer'
          }
        }}>{tt('revoke')}</button> : null}{skill.revision && skill.following === true ? <button {...{
          type: 'button',
          title: tt('followingHint'),
          onClick: e => {
            e.stopPropagation();
            onUnfollow(skill.name);
          },
          style: {
            fontSize: 11.5,
            padding: '2px 10px',
            cursor: 'pointer'
          }
        }}>{tt('unfollow')}</button> : skill.revision ? <button {...{
          type: 'button',
          title: tt('followingHint'),
          onClick: e => {
            e.stopPropagation();
            onFollow(skill.name);
          },
          style: {
            fontSize: 11.5,
            padding: '2px 10px',
            cursor: 'pointer'
          }
        }}>{tt('follow')}</button> : null}{<button {...{
          type: 'button',
          disabled: busy,
          onClick: e => {
            e.stopPropagation();
            onTest(skill.name);
          },
          style: {
            fontSize: 11.5,
            padding: '2px 10px',
            cursor: 'pointer'
          }
        }}>{busy ? 'Testing…' : 'Load and verify'}</button>}{result === undefined ? null : <span {...{
          style: {
            fontSize: 11.5,
            opacity: 0.85
          }
        }}>{result.ok === true ? `✓ verified ${result.contentBytes} bytes in ${result.ms} ms` + (result.path === undefined ? '' : ' · written to cache') : `✗ ${result.error ?? 'refused'}`}</span>}</div>}</div> : null}</div>;
}
function ServerCard(props) {
  const {
    server,
    onTest,
    busyName,
    results,
    exclude,
    confirming,
    onApproveAll,
    onConfirm
  } = props;
  // Its labels go through the dictionary like every other component's. The
  // line that did this was removed by a later edit, and the section rendered
  // a blank page the moment a server arrived — the render test caught it.
  const t = props.t ?? (key => EN[key] ?? key);
  const state = !server.enabled ? 'off' : server.error !== undefined ? 'bad' : server.connected ? 'ok' : 'idle';
  const glyph = state === 'ok' ? '●' : state === 'bad' ? '✕' : state === 'off' ? '○' : '…';
  const lat = server.latency;
  const chips = [server.enabled ? undefined : 'disabled', server.connected ? server.era : 'not connected', server.skillsExtension === false ? 'no skills extension' : undefined, server.directoryRead ? 'directoryRead' : undefined, lat === undefined ? undefined : lat.ok === false ? t('probeFailed') : `${lat.ms}ms`].filter(Boolean);
  const loads = server.skills.reduce((n, s) => n + (s.uses?.loads ?? 0), 0);
  return <div {...{
    style: {
      ...BOX,
      marginTop: 10
    }
  }}>{<div {...{
      style: {
        display: 'flex',
        gap: 8,
        alignItems: 'baseline',
        flexWrap: 'wrap'
      }
    }}>{<span {...{
        style: {
          fontSize: 13
        }
      }}>{glyph}</span>}{<strong {...{
        style: {
          fontFamily: MONO,
          fontSize: 13
        }
      }}>{server.name}</strong>}{<Muted>{`${server.skills.length} skill(s) · ${loads} load(s) · ` + chips.join(' · ')}</Muted>}{<button {...{
        type: 'button',
        onClick: () => props.onPull(server.name),
        title: t('pullHint'),
        style: {
          fontSize: 10.5,
          padding: '1px 7px',
          cursor: 'pointer'
        }
      }}>{props.pulling === server.name ? '…' : t('pullAll')}</button>}{<button {...{
        type: 'button',
        onClick: () => props.onProbe(server.name),
        title: lat === undefined ? '' : `${t('lastProbe')}: ${lat.at}`,
        style: {
          marginLeft: 'auto',
          fontSize: 10.5,
          padding: '1px 7px',
          cursor: 'pointer'
        }
      }}>{props.probing === server.name ? '…' : t('probe')}</button>}</div>}{(server.pending ?? 0) === 0 ? null : <div {...{
      style: {
        marginTop: 8,
        padding: '6px 10px',
        borderTop: '1px solid color-mix(in srgb, #d29922 30%, transparent)',
        borderBottom: '1px solid color-mix(in srgb, #d29922 30%, transparent)',
        background: 'color-mix(in srgb, #d29922 8%, transparent)',
        display: 'flex',
        gap: 10,
        alignItems: 'baseline',
        flexWrap: 'wrap',
        fontSize: 11.5
      }
    }}>{<span {...{
        style: { color: '#d29922' }
      }}>{'⏸ ' + server.pending + ' · ' + t('pending')}</span>}{<Muted>{t('pendingAt') + ' ' + when(server.pendingAt)}</Muted>}{confirming === server.name ? <span {...{
        style: { display: 'flex', gap: 6, alignItems: 'center', marginLeft: 'auto' }
      }}>{t('approveAllConfirm') + ' ' + server.pending + t('approveAllCount')}{<Muted>{t('pendingNote')}</Muted>}{<button {...{
          type: 'button',
          onClick: () => onApproveAll(server.name),
          style: { fontSize: 10.5, padding: '1px 8px', cursor: 'pointer' }
        }}>{t('approve')}</button>}{<button {...{
          type: 'button',
          onClick: () => onConfirm(undefined),
          style: { fontSize: 10.5, padding: '1px 8px', cursor: 'pointer' }
        }}>{t('cancel')}</button>}</span> : <button {...{
        type: 'button',
        title: t('approveAllHint'),
        onClick: () => onConfirm(server.name),
        style: { fontSize: 10.5, padding: '1px 8px', cursor: 'pointer', marginLeft: 'auto' }
      }}>{t('approveAll')}</button>}</div>}{server.error === undefined ? null : <div {...{
      style: {
        fontSize: 11.5,
        marginTop: 4,
        opacity: 0.85
      }
    }}>{<Muted>Error: </Muted>}{server.error}</div>}{server.skills.length === 0 ? <div {...{
      style: {
        fontSize: 12,
        marginTop: 6
      }
    }}>{<Muted>No skills from this server.</Muted>}</div> : <div {...{
      style: {
        marginTop: 6
      }
    }}>{<div {...{
        style: {
          display: 'grid',
          gridTemplateColumns: '1fr 46px 62px 54px 64px',
          gap: 8,
          fontSize: 11,
          opacity: 0.55,
          paddingBottom: 2
        }
      }}>{<span>Skill</span>}{<span>Files</span>}{<span>Size</span>}{<span>Integrity</span>}{<span>Loaded</span>}</div>}{server.skills.map(s => <SkillRow {...{
        key: s.uri ?? s.name,
        skill: s,
        t,
        onExclude: name => void exclude(name),
        onApprove: name => void approve(name),
        onRevoke: name => void revoke(name),
        onFollow: name => void decision('follow', name),
        onUnfollow: name => void decision('unfollow', name),
        onReviewed: name => void decision('reviewed', name),
        busy: busyName === s.name,
        result: results[s.name],
        onTest
      }} />)}</div>}</div>;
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
  boxSizing: 'border-box'
};
const label = (text, child, hint) => <label {...{
  style: {
    display: 'block',
    fontSize: 11,
    opacity: 0.75,
    marginBottom: 8
  }
}}>{text}{child}{hint === undefined ? null : <div {...{
    style: {
      fontSize: 10.5,
      opacity: 0.7,
      marginTop: 2
    }
  }}>{hint}</div>}</label>;
const text = (value, onChange, placeholder, mono) => <input {...{
  type: 'text',
  value: value ?? '',
  placeholder,
  onChange: e => onChange(e.target.value),
  style: {
    ...FIELD,
    marginTop: 3,
    fontFamily: mono === true ? MONO : 'inherit'
  }
}} />;
function ServerForm(props) {
  const {
    server,
    index,
    onChange,
    onRemove
  } = props;
  const t = props.t ?? (key => EN[key] ?? key);
  const set = (key, value) => onChange({
    ...server,
    [key]: value
  });
  const mode = server.command !== undefined && server.url === undefined ? 'command' : 'url';
  const list = v => Array.isArray(v) ? v.join(', ') : '';
  const parseList = v => v.split(',').map(x => x.trim()).filter(x => x !== '');
  const headersText = server.headers === undefined ? '' : JSON.stringify(server.headers, null, 1);
  return <div {...{
    style: {
      ...BOX,
      marginTop: 8,
      background: 'transparent'
    }
  }}>{<div {...{
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8
      }
    }}>{<strong {...{
        style: {
          fontSize: 12.5
        }
      }}>{server.name === undefined || server.name === '' ? `${t('serversSection')} ${index + 1}` : server.name}</strong>}{<button {...{
        type: 'button',
        onClick: () => onRemove(index),
        style: {
          fontSize: 11,
          padding: '1px 8px',
          cursor: 'pointer'
        }
      }}>{t('remove')}</button>}</div>}{label(t('nameField'), text(server.name, v => set('name', v), 'magpie', true), t('nameHint'))}{label(t('via'), <select {...{
      value: mode,
      onChange: e => {
        if (e.target.value === 'command') {
          const next = {
            ...server,
            command: server.command ?? ''
          };
          delete next.url;
          onChange(next);
        } else {
          const next = {
            ...server,
            url: server.url ?? ''
          };
          delete next.command;
          onChange(next);
        }
      },
      style: {
        ...FIELD,
        marginTop: 3
      }
    }}>{<option {...{
        value: 'url'
      }}>Streamable HTTP (url)</option>}{<option {...{
        value: 'command'
      }}>stdio (command)</option>}</select>)}{mode === 'url' ? label(t('urlField'), text(server.url, v => set('url', v), 'http://127.0.0.1:3425/mcp/magpie/hub', true)) : <React.Fragment>{label(t('commandField'), text(server.command, v => set('command', v), 'npx', true))}{label(t('argsField'), text(list(server.args), v => set('args', parseList(v)), '-y, @scope/server', true), t('argsHint'))}{label(t('envField'), text(list(server.env === undefined ? [] : Object.entries(server.env).map(([k, v]) => `${k}=${v}`)), v => {
        const out = {};
        for (const pair of parseList(v)) {
          const at = pair.indexOf('=');
          if (at > 0) out[pair.slice(0, at)] = pair.slice(at + 1);
        }
        set('env', Object.keys(out).length === 0 ? undefined : out);
      }, 'TOKEN=abc, DEBUG=1', true), t('envHint'))}</React.Fragment>}{label(t('headersField'), <textarea {...{
      value: headersText,
      spellCheck: false,
      rows: 2,
      placeholder: '{"Authorization": "Bearer …"}',
      onChange: e => {
        const raw = e.target.value.trim();
        if (raw === '') return set('headers', undefined);
        try {
          set('headers', JSON.parse(raw));
        } catch {
          set('headersInvalid', true);
        }
      },
      style: {
        ...FIELD,
        marginTop: 3,
        fontFamily: MONO,
        resize: 'vertical'
      }
    }} />, server.headersInvalid === true ? t('headersBad') : t('headersHint'))}{<div {...{
      style: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 8
      }
    }}>{label(t('maxSkills'), text(server.maxSkills, v => set('maxSkills', v === '' ? undefined : Number(v)), '100'))}{label(t('timeout'), text(server.timeoutMs, v => set('timeoutMs', v === '' ? undefined : Number(v)), '30000'))}{label(t('include'), text(list(server.include), v => set('include', parseList(v)), 'magpie-*, docs-*'), t('includeHint'))}{label(t('exclude'), text(list(server.exclude), v => set('exclude', parseList(v)), 'internal-*'), t('excludeHint'))}</div>}{<label {...{
      style: {
        display: 'flex',
        gap: 8,
        alignItems: 'center',
        fontSize: 12,
        cursor: 'pointer'
      }
    }}>{<input {...{
        type: 'checkbox',
        checked: server.enabled !== false,
        onChange: e => set('enabled', e.target.checked)
      }} />}{t('enabled')}</label>}</div>;
}

/** Load one skill by URI, for a listing that omitted it. */
function ByUri(props) {
  const t = props.t;
  const [uri, setUri] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState();
  const go = async () => {
    setBusy(true);
    setResult(undefined);
    try {
      const response = await fetch(ACT_PATH, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          uri: uri.trim()
        })
      });
      const answer = await response.json().catch(() => ({}));
      setResult(answer);
    } catch (e) {
      setResult({
        ok: false,
        error: e instanceof Error ? e.message : String(e)
      });
    } finally {
      setBusy(false);
    }
  };
  return <details {...{
    style: {
      marginTop: 10
    }
  }}>{<summary {...{
      style: {
        cursor: 'pointer',
        fontSize: 12.5
      }
    }}>{<strong>{t('byUri')}</strong>}</summary>}{<p {...{
      style: {
        fontSize: 11.5,
        opacity: 0.7,
        margin: '6px 0'
      }
    }}>{t('byUriHint')}</p>}{<div {...{
      style: {
        display: 'flex',
        gap: 8
      }
    }}>{<input {...{
        type: 'text',
        value: uri,
        placeholder: 'skill://name/SKILL.md',
        onChange: e => setUri(e.target.value),
        style: {
          ...FIELD,
          flex: 1,
          fontFamily: MONO
        }
      }} />}{<button {...{
        type: 'button',
        onClick: () => void go(),
        disabled: busy || uri.trim() === '',
        style: {
          fontSize: 12,
          padding: '3px 12px',
          cursor: 'pointer'
        }
      }}>{busy ? t('testing') : t('load')}</button>}</div>}{result === undefined ? null : <div {...{
      style: {
        fontSize: 11.5,
        marginTop: 6,
        opacity: 0.9
      }
    }}>{result.ok === true ? `✓ ${result.server} · ${result.name} · ${result.contentBytes} bytes` : `✗ ${result.error ?? 'refused'}`}</div>}</details>;
}
/** A small segmented control: one bordered group, the active segment filled. */
function Segmented(props) {
  const { value, options, onChange, label } = props;
  return <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
    {label === undefined ? null : <span style={{ fontSize: 10.5, opacity: 0.55 }}>{label}</span>}
    <div style={{
      display: 'inline-flex',
      border: LINE,
      borderRadius: 6,
      overflow: 'hidden',
      fontSize: 10.5
    }}>{options.map(([id, text]) => <button key={id} {...{
        type: 'button',
        onClick: () => onChange(id),
        'aria-pressed': value === id,
        style: {
          border: 'none',
          background: value === id ? 'color-mix(in srgb, currentColor 16%, transparent)' : 'transparent',
          color: 'inherit',
          fontWeight: value === id ? 600 : 400,
          opacity: value === id ? 1 : 0.65,
          padding: '2px 9px',
          cursor: 'pointer'
        }
      }}>{text}</button>)}</div>
  </div>;
}

function ConfigEditor(props) {
  const {
    config,
    onSaved
  } = props;
  const t = props.t ?? (key => EN[key] ?? key);
  const [servers, setServers] = React.useState(() => Array.isArray(config.servers) ? config.servers : []);
  const [flags, setFlags] = React.useState(() => ({
    namespace: config.namespace !== false,
    allowDynamic: config.allowDynamic === true,
    materialize: config.materialize !== false,
    verifyEveryLoad: config.verifyEveryLoad !== false
  }));
  const [openState, setOpenState] = React.useState(() => servers.length === 0);
  // The form and the code view are two renderings of one state, so switching
  // never has to merge anything: both call setServers.
  const [view, setView] = React.useState('form');
  const [canonical, setCanonical] = React.useState(false);
  // Named apart from the `text()` input helper: a state called `text` shadows
  // it, and every field in the form then fails to render.
  const [codeText, setCodeText] = React.useState('');
  const [textError, setTextError] = React.useState();
  /** What the last successful parse would change, so nothing leaves silently. */
  const [summary, setSummary] = React.useState();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState();
  const [adv, setAdv] = React.useState(() => ({
    cacheDir: config.cacheDir ?? '',
    refreshSeconds: Math.round((config.refreshMs ?? 300000) / 1000),
    descriptionMaxChars: config.descriptionMaxChars ?? 1024,
    auditFile: config.auditFile ?? '',
    auditMaxEntries: config.auditMaxEntries ?? 500
  }));
  const [audit, setAudit] = React.useState(() => ({
    on: config.audit !== false,
    bodies: config.auditBodies === true
  }));
  const clean = server => {
    const out = {};
    for (const [key, value] of Object.entries(server)) {
      if (value === undefined || value === '' || value === null) continue;
      if (key === 'headersInvalid') continue;
      if (Array.isArray(value) && value.length === 0) continue;
      out[key] = value;
    }
    if (out.command !== undefined && out.url === undefined) delete out.url;
    if (out.url !== undefined) delete out.command;
    return out;
  };
  const save = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch(CONFIG_PATH, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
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
            auditMaxEntries: Math.max(1, Number(adv.auditMaxEntries) || 1)
          }
        })
      });
      const answer = await response.json().catch(() => ({}));
      if (!response.ok || answer.ok !== true) throw new Error(answer.error ?? 'HTTP ' + response.status);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const toggle = (key, title, hint) => <label {...{
    style: {
      display: 'flex',
      gap: 8,
      alignItems: 'flex-start',
      marginTop: 6,
      cursor: 'pointer'
    }
  }}>{<input {...{
      type: 'checkbox',
      checked: flags[key],
      onChange: e => setFlags(p => ({
        ...p,
        [key]: e.target.checked
      }))
    }} />}{<span {...{
      style: {
        fontSize: 12
      }
    }}>{title}{<br />}{<Muted>{<span {...{
          style: {
            fontSize: 11
          }
        }}>{hint}</span>}</Muted>}</span>}</label>;
  return <details {...{
    style: {
      ...BOX,
      marginTop: 10
    },
    // Controlled by its own state, not by the server count: deriving it meant
    // adding the first server flipped `open` to undefined, which React reads as
    // "remove the attribute" — so the panel collapsed under the click that was
    // supposed to fill it.
    open: openState,
    onToggle: e => setOpenState(e.currentTarget.open)
  }}>{<summary {...{
      style: {
        cursor: 'pointer',
        fontSize: 13
      }
    }}>{<strong>{t('serversSection')}</strong>}{<Muted>{`  ${servers.length}`}</Muted>}</summary>}{<p {...{
      style: {
        fontSize: 11.5,
        opacity: 0.7,
        margin: '6px 0'
      }
    }}>{t('serversIntro')}</p>}{(_) => null}{<div {...{
        style: { display: 'flex', gap: 12, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }
      }}>{<Segmented {...{
          value: view,
          label: t('viewAs'),
          options: [['form', t('viewForm')], ['json', t('viewJson')]],
          onChange: (next) => {
            // One state, two renderings: switching regenerates the text from the
            // rows, and editing the text merges straight back into them.
            if (next === 'json' && view === 'form') {
              setCodeText(JSON.stringify(canonical ? toCanonical(servers) : servers, null, 2));
              setTextError(undefined);
              setSummary(undefined);
            }
            setView(next);
          }
        }} />}{view === 'json' ? <Segmented {...{
          value: canonical ? 'canonical' : 'full',
          label: t('shape'),
          options: [['full', t('shapeFull')], ['canonical', t('shapeCanonical')]],
          onChange: (next) => {
            const isCanonical = next === 'canonical';
            setCanonical(isCanonical);
            setCodeText(JSON.stringify(isCanonical ? toCanonical(servers) : servers, null, 2));
            setSummary(undefined);
          }
        }} /> : null}{view === 'json' && canonical ? <span {...{
          style: { fontSize: 10.5, opacity: 0.6, flexBasis: '100%' }
        }}>{t('canonicalNote')}</span> : null}</div>}{view === 'json' ? <div style={{ marginTop: 6 }}>{<textarea {...{
          value: codeText,
          spellCheck: false,
          rows: 12,
          onChange: (e) => {
            setCodeText(e.target.value);
            const read = parseServersText(e.target.value);
            if (read.error !== undefined) { setTextError(read.error); return; }
            // Merged, not replaced: a portable block carries only where a server
            // is, and it must not erase a policy nobody re-decided.
            const merged = mergeRows(servers, read.servers);
            setServers(merged.servers);
            setTextError(undefined);
            setSummary(merged);
          },
          style: { ...FIELD, width: '100%', fontFamily: MONO, fontSize: 11, resize: 'vertical' }
        }} />}{textError === undefined ? null : <div style={{ fontSize: 11, color: '#f85149', marginTop: 3 }}>{textError}</div>}
          {summary === undefined ? null : <div style={{ fontSize: 10.5, opacity: 0.7, marginTop: 3, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {summary.added.length > 0 ? <span style={{ color: '#3fb950' }}>{t('sumAdded')} {summary.added.length}</span> : null}
            {summary.updated.length > 0 ? <span>{t('sumUpdated')} {summary.updated.length}</span> : null}
            {summary.keptPolicy.length > 0 ? <span title={summary.keptPolicy.join(', ')}>{t('sumKept')} {summary.keptPolicy.length}</span> : null}
            {summary.removed.length > 0 ? <span style={{ color: '#f85149' }} title={summary.removed.join(', ')}>{t('sumRemoved')} {summary.removed.length}</span> : null}
          </div>}</div> : servers.map((server, index) => <ServerForm {...{
      key: index,
      server,
      index,
      t,
      onChange: next => setServers(prev => prev.map((s, i) => i === index ? next : s)),
      onRemove: i => setServers(prev => prev.filter((_, j) => j !== i))
    }} />)}{<button {...{
      type: 'button',
      onClick: () => setServers(prev => [...prev, {
        name: '',
        url: '',
        enabled: true
      }]),
      style: {
        marginTop: 8,
        fontSize: 12,
        padding: '3px 12px',
        cursor: 'pointer'
      }
    }}>{t('addServer')}</button>}{<div {...{
      style: {
        marginTop: 10
      }
    }}>{<strong {...{
        style: {
          fontSize: 12.5
        }
      }}>{t('behaviour')}</strong>}</div>}{toggle('verifyEveryLoad', t('verifyEveryLoad'), t('verifyEveryLoadHint'))}{toggle('namespace', t('namespaceOn'), t('namespaceHint'))}{toggle('materialize', t('materializeOn'), t('materializeHint'))}{toggle('allowDynamic', t('allowDynamicOn'), t('allowDynamicHint'))}{<details {...{
      style: {
        marginTop: 10
      }
    }}>{<summary {...{
        style: {
          cursor: 'pointer',
          fontSize: 12.5
        }
      }}>{<strong>{t('advanced')}</strong>}</summary>}{label(t('cacheDir'), text(adv.cacheDir, v => setAdv(p => ({
        ...p,
        cacheDir: v
      })), '/path/to/cache', true), t('cacheDirHint'))}{<div {...{
        style: {
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8
        }
      }}>{label(t('refresh'), text(adv.refreshSeconds, v => setAdv(p => ({
          ...p,
          refreshSeconds: v
        })), '300'), t('refreshHint'))}{label(t('descriptionMax'), text(adv.descriptionMaxChars, v => setAdv(p => ({
          ...p,
          descriptionMaxChars: v
        })), '1024'), t('descriptionMaxHint'))}</div>}{<div {...{
        style: {
          marginTop: 10
        }
      }}>{<strong {...{
          style: {
            fontSize: 12.5
          }
        }}>{t('audit')}</strong>}</div>}{label(t('auditFile'), text(adv.auditFile, v => setAdv(p => ({
        ...p,
        auditFile: v
      })), '/path/to/audit.jsonl', true), t('auditFileHint'))}{label(t('auditMax'), text(adv.auditMaxEntries, v => setAdv(p => ({
        ...p,
        auditMaxEntries: v
      })), '500'), t('auditMaxHint'))}{<label {...{
        style: {
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          fontSize: 12,
          cursor: 'pointer',
          marginTop: 6
        }
      }}>{<input {...{
          type: 'checkbox',
          checked: audit.on,
          onChange: e => setAudit(p => ({
            ...p,
            on: e.target.checked
          }))
        }} />}{t('audit')}</label>}{<label {...{
        style: {
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          fontSize: 12,
          cursor: 'pointer',
          marginTop: 4
        }
      }}>{<input {...{
          type: 'checkbox',
          checked: audit.bodies,
          onChange: e => setAudit(p => ({
            ...p,
            bodies: e.target.checked
          }))
        }} />}{t('auditBodies')}</label>}{<div {...{
        style: {
          fontSize: 10.5,
          opacity: 0.6,
          margin: '2px 0 0 21px'
        }
      }}>{t('auditBodiesHint')}</div>}</details>}{error === undefined ? null : <p {...{
      style: {
        fontSize: 12,
        opacity: 0.85
      }
    }}>{error}</p>}{<div {...{
      style: {
        position: 'sticky',
        bottom: 0,
        marginTop: 12,
        padding: '8px 0 6px',
        background: 'color-mix(in srgb, currentColor 5%, transparent)',
        borderTop: LINE
      }
    }}>{<button {...{
        type: 'button',
        onClick: () => void save(),
        disabled: busy,
        style: {
          fontSize: 12,
          padding: '4px 14px',
          cursor: 'pointer'
        }
      }}>{busy ? t('saving') : t('save')}</button>}</div>}</details>;
}

/** What the cache holds, and a way to take it back. */
function CacheSection(props) {
  const t = props.t;
  const [state, setState] = React.useState({
    loading: true
  });
  const [busy, setBusy] = React.useState();
  const load = React.useCallback(async () => {
    setState(p => ({
      ...p,
      loading: true
    }));
    try {
      const response = await fetch(CACHE_PATH);
      setState({
        loading: false,
        data: await response.json()
      });
    } catch (error) {
      setState({
        loading: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }, []);
  React.useEffect(() => {
    void load();
  }, [load]);
  const remove = async entry => {
    setBusy(entry === undefined ? '*' : `${entry.server}/${entry.skill}`);
    try {
      const query = entry === undefined ? '' : `?server=${encodeURIComponent(entry.server)}&skill=${encodeURIComponent(entry.skill)}`;
      const response = await fetch(CACHE_PATH + query, {
        method: 'DELETE'
      });
      const answer = await response.json().catch(() => ({}));
      if (answer.cache !== undefined) setState({
        loading: false,
        data: answer.cache
      });else void load();
      props.onChanged?.();
    } finally {
      setBusy(undefined);
    }
  };
  const totals = state.data?.totals;
  const entries = state.data?.entries ?? [];
  return <details {...{
    style: {
      ...BOX,
      marginTop: 10
    }
  }}>{<summary {...{
      style: {
        cursor: 'pointer',
        fontSize: 13
      }
    }}>{<strong>{t('cacheTitle')}</strong>}{<Muted>{totals === undefined ? '' : `  ${totals.skills} · ${fmtBytes(totals.bytes)}`}</Muted>}</summary>}{<p {...{
      style: {
        fontSize: 11.5,
        opacity: 0.7,
        margin: '6px 0'
      }
    }}>{t('cacheHint')}</p>}{<div {...{
      style: {
        fontSize: 10.5,
        opacity: 0.55,
        fontFamily: MONO,
        marginBottom: 6,
        wordBreak: 'break-all'
      }
    }}>{state.data?.root ?? ''}</div>}{entries.length === 0 ? <div {...{
      style: {
        fontSize: 12
      }
    }}>{<Muted>{state.loading === true ? t('loading') : t('cacheEmpty')}</Muted>}</div> : <div>{<div {...{
        style: {
          display: 'grid',
          gridTemplateColumns: '1fr 46px 64px 1fr 58px',
          gap: 8,
          fontSize: 11,
          opacity: 0.55,
          paddingBottom: 2
        }
      }}>{<span>{t('skillCol')}</span>}{<span>{t('filesCol')}</span>}{<span>{t('sizeCol')}</span>}{<span>{t('writtenCol')}</span>}{<span></span>}</div>}{entries.map((entry, i) => <div {...{
        key: `${entry.server}/${entry.skill}`,
        style: {
          display: 'grid',
          gridTemplateColumns: '1fr 46px 64px 1fr 58px',
          gap: 8,
          fontSize: 11.5,
          padding: '4px 0',
          alignItems: 'center',
          borderTop: i === 0 ? 'none' : '1px solid color-mix(in srgb, currentColor 8%, transparent)'
        }
      }}>{<span {...{
          style: {
            fontFamily: MONO,
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }
        }}>{`${entry.server}/${entry.skill}`}</span>}{<span {...{
          style: {
            fontVariantNumeric: 'tabular-nums',
            opacity: 0.8
          }
        }}>{entry.files}</span>}{<span {...{
          style: {
            fontVariantNumeric: 'tabular-nums',
            opacity: 0.8
          }
        }}>{fmtBytes(entry.bytes)}</span>}{<span {...{
          style: {
            opacity: 0.6
          }
        }}>{when(entry.updatedAt)}</span>}{<button {...{
          type: 'button',
          onClick: () => void remove(entry),
          style: {
            fontSize: 10.5,
            padding: '1px 7px',
            cursor: 'pointer'
          }
        }}>{busy === `${entry.server}/${entry.skill}` ? '…' : t('remove')}</button>}</div>)}{<button {...{
        type: 'button',
        onClick: () => void remove(undefined),
        style: {
          marginTop: 8,
          fontSize: 11.5,
          padding: '3px 12px',
          cursor: 'pointer'
        }
      }}>{busy === '*' ? '…' : t('cacheClearAll')}</button>}</div>}</details>;
}

/** The audit trail: what was called, what came back, how long it took. */
function LogSection(props) {
  const t = props.t;
  const [state, setState] = React.useState({
    loading: true
  });
  const [kind, setKind] = React.useState('');
  const [level, setLevel] = React.useState('');
  const load = React.useCallback(async () => {
    setState(p => ({
      ...p,
      loading: true
    }));
    try {
      const query = new URLSearchParams();
      query.set('limit', '200');
      if (kind !== '') query.set('kind', kind);
      if (level !== '') query.set('level', level);
      const response = await fetch(`${LOG_PATH}?${query}`);
      const data = await response.json();
      setState({
        loading: false,
        data
      });
    } catch (error) {
      setState({
        loading: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }, [kind, level]);
  React.useEffect(() => {
    void load();
  }, [load]);
  const clear = async () => {
    await fetch(LOG_PATH, {
      method: 'DELETE'
    });
    void load();
  };
  const records = state.data?.records ?? [];
  const size = state.data?.size;
  const kinds = ['connect', 'discover', 'initialize', 'list', 'get', 'read', 'verify', 'materialize', 'config', 'error'];
  const tone = r => r.level === 'error' ? 1 : r.level === 'warn' ? 0.85 : 0.62;
  return <details {...{
    style: {
      ...BOX,
      marginTop: 10
    }
  }}>{<summary {...{
      style: {
        cursor: 'pointer',
        fontSize: 13
      }
    }}>{<strong>{t('audit')}</strong>}{<Muted>{`  ${size === undefined ? '' : `${size.held}/${size.max}`}`}{size?.file === undefined ? '' : `  ·  ${size.file}`}</Muted>}</summary>}{<p {...{
      style: {
        fontSize: 11.5,
        opacity: 0.7,
        margin: '6px 0'
      }
    }}>{t('auditHint')}</p>}{size?.fileError === undefined ? null : <p {...{
      style: {
        fontSize: 11.5,
        margin: '2px 0'
      }
    }}>{`⚠ ${t('auditFileError')}: ${size.fileError}`}</p>}{<div {...{
      style: {
        display: 'flex',
        gap: 6,
        flexWrap: 'wrap',
        alignItems: 'center',
        marginBottom: 8
      }
    }}>{<select {...{
        value: kind,
        onChange: e => setKind(e.target.value),
        style: {
          ...FIELD,
          width: 'auto'
        }
      }}>{<option {...{
          value: ''
        }}>{t('allKinds')}</option>}{kinds.map(k => <option {...{
          key: k,
          value: k
        }}>{k}</option>)}</select>}{<select {...{
        value: level,
        onChange: e => setLevel(e.target.value),
        style: {
          ...FIELD,
          width: 'auto'
        }
      }}>{<option {...{
          value: ''
        }}>{t('allLevels')}</option>}{<option {...{
          value: 'warn'
        }}>warn+</option>}{<option {...{
          value: 'error'
        }}>error</option>}</select>}{<button {...{
        type: 'button',
        onClick: () => void load(),
        style: {
          fontSize: 11.5,
          padding: '3px 10px',
          cursor: 'pointer'
        }
      }}>{state.loading === true ? t('loading') : t('refreshNow')}</button>}{<button {...{
        type: 'button',
        onClick: () => void clear(),
        style: {
          fontSize: 11.5,
          padding: '3px 10px',
          cursor: 'pointer'
        }
      }}>{t('auditClear')}</button>}</div>}{records.length === 0 ? <div {...{
      style: {
        fontSize: 12
      }
    }}>{<Muted>{t('auditEmpty')}</Muted>}</div> : <div {...{
      style: {
        maxHeight: 320,
        overflowY: 'auto'
      }
    }}>{records.map((r, i) => <div {...{
        key: `${r.at}-${i}`,
        style: {
          display: 'grid',
          gridTemplateColumns: '54px 74px 90px 1fr 42px',
          gap: 8,
          fontSize: 11,
          padding: '3px 0',
          borderTop: i === 0 ? 'none' : '1px solid color-mix(in srgb, currentColor 8%, transparent)',
          opacity: tone(r)
        }
      }}>{<span {...{
          style: {
            fontVariantNumeric: 'tabular-nums'
          }
        }}>{r.at.slice(11, 19)}</span>}{<span>{r.kind}</span>}{<span {...{
          style: {
            fontFamily: MONO,
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }
        }}>{r.server ?? '—'}</span>}{<span {...{
          title: r.detail ?? ''
        }}>{r.detail ?? ''}</span>}{<span {...{
          style: {
            textAlign: 'right',
            fontVariantNumeric: 'tabular-nums'
          }
        }}>{r.ms === undefined ? '' : `${r.ms}ms`}</span>}</div>)}</div>}</details>;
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
    super(props);
    this.state = {
      error: undefined
    };
  }
  static getDerivedStateFromError(error) {
    return {
      error
    };
  }
  render() {
    if (this.state.error === undefined) return this.props.children;
    const detail = this.state.error instanceof Error ? this.state.error.message : String(this.state.error);
    return <div {...{
      style: {
        ...BOX,
        borderColor: 'color-mix(in srgb, #f85149 45%, transparent)'
      }
    }}>{<strong {...{
        style: {
          fontSize: 13
        }
      }}>{this.props.title ?? 'MCP skills'}</strong>}{<div {...{
        style: {
          fontSize: 12,
          marginTop: 6,
          opacity: 0.9
        }
      }}>{detail}</div>}{<button {...{
        type: 'button',
        onClick: () => this.setState({
          error: undefined
        }),
        style: {
          marginTop: 8,
          fontSize: 11.5,
          padding: '2px 10px',
          cursor: 'pointer'
        }
      }}>{this.props.retryLabel ?? 'Retry'}</button>}</div>;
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
  const {
    tab,
    onChange,
    t,
    counts
  } = props;
  const tabs = [['skills', t('tabSkills'), counts.skills], ['config', t('tabConfig'), undefined], ['diagnostics', t('tabDiagnostics'), counts.diagnostics]];
  return <div {...{
    role: 'tablist',
    style: {
      display: 'flex',
      gap: 2,
      borderBottom: LINE,
      marginBottom: 10
    }
  }}>{tabs.map(([id, label, count]) => <button {...{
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
        opacity: tab === id ? 1 : 0.62
      }
    }}>{label}{count === undefined ? null : <Muted>{<span {...{
          style: {
            fontSize: 10.5
          }
        }}>{String(count)}</span>}</Muted>}</button>)}</div>;
}
function Panel(props) {
  const t = props.t ?? (key => EN[key] ?? key);
  const [state, setState] = React.useState({
    loading: true
  });
  const [busyName, setBusyName] = React.useState();
  const [results, setResults] = React.useState({});
  const [probing, setProbing] = React.useState();
  const [confirming, setConfirming] = React.useState();
  const [tab, setTab] = React.useState('skills');
  const load = React.useCallback(async () => {
    setState(prev => ({
      ...prev,
      loading: true,
      error: undefined
    }));
    try {
      const [statusRes, configRes] = await Promise.all([fetch(STATUS_PATH, {
        headers: {
          accept: 'application/json'
        }
      }), fetch(CONFIG_PATH, {
        headers: {
          accept: 'application/json'
        }
      })]);
      if (!statusRes.ok) throw new Error('HTTP ' + statusRes.status);
      setState({
        loading: false,
        data: await statusRes.json(),
        config: configRes.ok ? await configRes.json() : undefined
      });
    } catch (error) {
      setState({
        loading: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }, []);
  const act = React.useCallback(async (action, name) => {
    if (name !== undefined) setBusyName(name);
    try {
      const response = await fetch(ACT_PATH, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          action,
          name
        })
      });
      const answer = await response.json().catch(() => ({}));
      if (name !== undefined) {
        setResults(prev => ({
          ...prev,
          [name]: answer.ok === true ? {
            ok: true,
            contentBytes: answer.contentBytes,
            ms: answer.ms,
            path: answer.path
          } : {
            ok: false,
            error: answer.error
          }
        }));
      }
      if (answer.status !== undefined) setState(prev => ({
        ...prev,
        data: answer.status
      }));else void load();
    } finally {
      setBusyName(undefined);
    }
  }, [load]);
  const [pulling, setPulling] = React.useState();
  const pull = React.useCallback(async name => {
    setPulling(name ?? '*');
    try {
      const response = await fetch(ACT_PATH, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify(name === undefined ? {
          action: 'pull'
        } : {
          action: 'pull',
          name
        })
      });
      const answer = await response.json().catch(() => ({}));
      if (answer.status !== undefined) setState(prev => ({
        ...prev,
        data: answer.status
      }));
    } finally {
      setPulling(undefined);
    }
  }, []);
  const decision = React.useCallback(async (action, name, server) => {
    try {
      const response = await fetch(ACT_PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, name, server })
      });
      const answer = await response.json().catch(() => ({}));
      if (answer.status !== undefined) setState(prev => ({ ...prev, data: answer.status }));
    } finally {
      void load();
    }
  }, [load]);
  const approve = name => void decision('approve', name);
  // Two clicks, not a modal: the first opens a sentence naming the count, the
  // second does it. A dialog would steal focus mid-task for a reversible action.
  const markAllRead = () => void decision('reviewed-all');
  const approveAll = server => {
    setConfirming(undefined);
    void decision('approve-all', undefined, server);
  };
  const revoke = name => void decision('revoke', name);
  const exclude = React.useCallback(async name => {
    try {
      const response = await fetch(ACT_PATH, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          action: 'exclude',
          name
        })
      });
      const answer = await response.json().catch(() => ({}));
      if (answer.status !== undefined) setState(prev => ({
        ...prev,
        data: answer.status,
        config: answer.config ?? prev.config
      }));
    } finally {
      void load();
    }
  }, [load]);
  const probe = React.useCallback(async name => {
    setProbing(name);
    try {
      const response = await fetch(ACT_PATH, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          action: 'probe',
          name
        })
      });
      const answer = await response.json().catch(() => ({}));
      if (answer.status !== undefined) setState(prev => ({
        ...prev,
        data: answer.status
      }));
    } finally {
      setProbing(undefined);
    }
  }, []);
  React.useEffect(() => {
    void load();
  }, [load]);
  const data = state.data;
  const totals = data?.totals;
  return <section {...{
    style: {
      display: 'block',
      fontSize: 13,
      lineHeight: 1.5
    }
  }}>{<div {...{
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        marginBottom: 8,
        flexWrap: 'wrap'
      }
    }}>{<strong {...{
        style: {
          fontSize: 14
        }
      }}>{t('title')}</strong>}{<button {...{
        type: 'button',
        disabled: state.loading === true,
        onClick: () => void load(),
        title: t('refreshHint'),
        style: {
          fontSize: 12,
          padding: '2px 10px',
          cursor: 'pointer'
        }
      }}>{state.loading === true ? t('loading') : t('refreshNow')}</button>}{<button {...{
        type: 'button',
        onClick: () => void act('refresh'),
        title: t('rereadHint'),
        style: {
          fontSize: 12,
          padding: '2px 10px',
          cursor: 'pointer'
        }
      }}>{t('reread')}</button>}{<button {...{
        type: 'button',
        onClick: () => void pull(),
        disabled: pulling !== undefined,
        title: t('pullHint'),
        style: {
          fontSize: 12,
          padding: '2px 10px',
          cursor: 'pointer'
        }
      }}>{pulling === undefined ? t('pullAll') : t('pulling')}</button>}{<Muted>{<span {...{
          style: {
            fontSize: 11
          }
        }}>{data === undefined ? '' : t('updated') + ' ' + when(data.updatedAt)}</span>}</Muted>}</div>}{<TabBar {...{
      tab,
      onChange: setTab,
      t,
      counts: {
        skills: totals === undefined ? undefined : totals.skills,
        diagnostics: data?.audit === undefined ? undefined : data.audit.held
      }
    }} />}{state.error === undefined ? null : <p {...{
      style: {
        fontSize: 12
      }
    }}>{'Could not read the status: ' + state.error}</p>}{tab !== 'skills' ? null : <p {...{
      style: {
        fontSize: 12,
        opacity: 0.72,
        margin: '0 0 8px'
      }
    }}>{t('intro')}</p>}{tab !== 'skills' || data?.catalogBudget === undefined ? null : <div {...{
      style: {
        ...BOX,
        marginBottom: 8,
        display: 'flex',
        gap: 14,
        flexWrap: 'wrap',
        fontSize: 11.5
      }
    }}>{<span>{`${t('budget')}: `}{<strong>{`~${data.catalogBudget.tokens}`}</strong>}{<Muted> tokens</Muted>}</span>}{<Muted>{`${t('budgetUnused')} ${data.catalogBudget.unused}`}</Muted>}{data.catalogBudget.changed === 0 ? null : <span {...{
        style: {
          color: '#d29922'
        }
      }}>{`${t('budgetChanged')} ${data.catalogBudget.changed}`}</span>}</div>}{tab !== 'skills' || totals === undefined ? null : <div {...{
      style: {
        display: 'flex',
        gap: 8,
        flexWrap: 'wrap',
        marginBottom: 4
      }
    }}>{<Stat {...{
        value: totals.enabled + '/' + totals.servers,
        label: t('serversOn')
      }} />}{<Stat {...{
        value: totals.skills,
        label: t('skills')
      }} />}{<Stat {...{
        value: totals.files,
        label: t('files')
      }} />}{<Stat {...{
        value: fmtBytes(totals.bytes),
        label: t('published')
      }} />}{<Stat {...{
        value: totals.loads ?? 0,
        label: t('loads')
      }} />}{<Stat {...{
        value: totals.refusals ?? 0,
        label: t('refused')
      }} />}</div>}{tab !== 'skills' || data === undefined || (data.catalogBudget?.unreviewed ?? 0) + (data.catalogBudget?.new ?? 0) === 0 ? null : <div {...{
      style: {
        ...BOX,
        marginBottom: 8,
        display: 'flex',
        gap: 10,
        alignItems: 'baseline',
        flexWrap: 'wrap',
        fontSize: 11.5,
        borderColor: 'color-mix(in srgb, #d29922 35%, transparent)'
      }
    }}>{(data.catalogBudget?.unreviewed ?? 0) > 0 ? <span {...{
        style: { color: '#d29922' }
      }}>{'◦ ' + data.catalogBudget.unreviewed + ' · ' + t('reviewBanner')}</span> : null}{(data.catalogBudget?.new ?? 0) > 0 ? <span {...{
        style: { color: '#8ab4f8' }
      }}>{'✦ ' + data.catalogBudget.new + ' · ' + t('newBanner')}</span> : null}{<Muted>{t('markReadHint')}</Muted>}{<button {...{
        type: 'button',
        onClick: markAllRead,
        style: { marginLeft: 'auto', fontSize: 10.5, padding: '1px 8px', cursor: 'pointer' }
      }}>{t('markReadAll')}</button>}</div>}{tab !== 'skills' || data === undefined ? null : data.servers.length === 0 ? <div {...{
      style: {
        ...BOX,
        marginTop: 6
      }
    }}>{<div {...{
        style: {
          fontSize: 13
        }
      }}>{t('noServers')}</div>}{<p {...{
        style: {
          fontSize: 12,
          opacity: 0.75,
          margin: '4px 0 0'
        }
      }}>{t('noServersHint')}</p>}{<button {...{
        type: 'button',
        // The form lives on the Configure tab now, so the empty state points
        // there instead of describing where it used to be.
        onClick: () => setTab('config'),
        style: {
          marginTop: 8,
          fontSize: 12,
          padding: '3px 12px',
          cursor: 'pointer'
        }
      }}>{t('noServersCta')}</button>}</div> : data.servers.map(server => <ServerCard {...{
      key: server.name,
      server,
      onTest: name => void act('verify', name),
      onProbe: name => void probe(name),
      onPull: name => void pull(name),
      exclude,
      confirming,
      onConfirm: setConfirming,
      onApproveAll: approveAll,
      pulling,
      probing,
      busyName,
      results,
      t
    }} />)}{tab !== 'config' ? null : state.config === undefined ? <div {...{
      style: {
        ...BOX,
        fontSize: 12
      }
    }}>{<Muted>{t('loading')}</Muted>}</div> : <ConfigEditor {...{
      config: state.config,
      onSaved: () => void load(),
      t
    }} />}{tab === 'diagnostics' ? <LogSection {...{
      t
    }} /> : null}{tab === 'diagnostics' ? <CacheSection {...{
      t,
      onChanged: () => void load()
    }} /> : null}{tab === 'skills' ? <ByUri {...{
      t
    }} /> : null}</section>;
}
export const inject = ['slots', 'locale']

export function apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, DICT), 'dsh-skills-over-mcp: dictionaries');
    const t = ctx.locale.bind(NS);
    const Bound = () => <Boundary {...{
      title: t('title'),
      retryLabel: t('refreshNow')
    }}>{<Panel {...{
        t
      }} />}</Boundary>;
    // `label` is the sidebar row's text: the shell renders whatever the
    // registrant gives it and keeps an empty rail entry when none is given.
    // `locale` names the dictionary that text resolves through.
    ctx.slots.inject('settings.section', () => ctx.slots.register({
      name: 'settings.section',
      id: NS,
      order: 5,
      label: () => t('title'),
      locale: NS
    }, Bound));
  }
