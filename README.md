<div align="center">

<img src="icon.svg" width="88" height="88" alt="MCP 技能">

# dsh-skills-over-mcp

[**简体中文**](README.md) · [English](README.en.md)

[![npm](https://img.shields.io/npm/v/dsh-skills-over-mcp?color=2f81f7)](https://www.npmjs.com/package/dsh-skills-over-mcp)
[![downloads](https://img.shields.io/npm/dm/dsh-skills-over-mcp)](https://www.npmjs.com/package/dsh-skills-over-mcp)
[![ci](https://github.com/TenviLi/dsh-skills-over-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/TenviLi/dsh-skills-over-mcp/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/dsh-skills-over-mcp)](https://github.com/TenviLi/dsh-skills-over-mcp/blob/main/LICENSE)
[![stars](https://img.shields.io/github/stars/TenviLi/dsh-skills-over-mcp)](https://github.com/TenviLi/dsh-skills-over-mcp/stargazers)
[![node](https://img.shields.io/badge/node-%E2%89%A522-1f883d)](https://www.npmjs.com/package/dsh-skills-over-mcp)

把 MCP 服务器通过 [Skills 扩展（SEP-2640）](https://modelcontextprotocol.io/extensions/skills/overview) 发布的技能，<br>
接入 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 自己的技能目录。

</div>

服务器会发布一份技能清单：每个技能带 `SKILL.md` 的前置元数据，以及每个文件的 `{uri, digest, size}`。这个插件注册一个技能提供者去读它——于是那些技能和磁盘上的技能并排出现、用同样的方式加载，而字节留在服务器上，每次加载都按服务器列出的 SHA-256 校验。

![服务器的技能如何进入 harness](assets/how-it-works.zh.svg)

## 为什么需要它

harness 已经有两个 MCP 相关插件：**MCP 资源访问**（读 `resources`）和 **MCP 服务器管理**（配服务器、报连接状态）。它们都不碰"技能"这个概念。

没有这个插件，host 只有两个都不好的选择：

- 把 `SKILL.md` 当文本取回来——**没法校验**，用户批准的是一段文本，之后服务器改了内容，那份批准会被静默沿用；
- 把文件拷到磁盘——**上游一改就漂移**，必须有 cron 或 hook 定时同步，而且磁盘上的副本已经不是 Library 里那个技能。

Skills 扩展就是为了让 host 不必二选一：`skills/list` 给带摘要的清单，审批可以绑定到确切字节；`skills/get` 只刷新一个技能、不重新枚举；`resources/read` 在要用时才取文件。

## 安装

一个包搞定全部（技能提供者 + Web GUI 设置页 + 三条只读路由）：

```sh
dsh plugin --profile web add dsh-skills-over-mcp         # 从 npm 安装
# 或直接从 git 安装：
dsh plugin --profile web add github:TenviLi/dsh-skills-over-mcp
```

重启 `dsh web` 生效。设置面板里会出现「MCP 技能」分区，左侧栏也有入口。

> **桌面应用**：`desktop` 这个 profile 由 Electron 独占管理，CLI 会拒绝（`profile "desktop" is managed exclusively by the Electron application`）。桌面版走 **插件 → 添加插件**，填 `dsh-skills-over-mcp`。
>
> **本地目录开发**：目录是 link 而不是拷贝，先 `npm install` 装依赖，再在界面里选目录。

## 配置

每个服务器一行。走 Streamable HTTP 填 `url`，走 stdio 填 `command`：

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

**设置面板能改全部配置且立即生效**；面板里的改动存在缓存目录，重启后保留，profile 里的 patch 作为默认值。

> [!NOTE]
> **和内置的两个 MCP 插件各自配置。** 官方那两个插件（「MCP 资源访问」「MCP 服务器管理」）管的是 `resources` 读取和服务器连接；本插件要用同一个服务器时，需要在这里再写一行。原因很实在：它们的服务器清单是各自插件行的 `config`，DSH 没有给第三方插件枚举别的插件配置的 API——只能读自己那行。
>
> 密钥本身可以只写一处：**`headers` 的值支持 `${NAME}`，从环境变量展开**，所以 patch 里放的是变量名而不是密钥。变量不存在时原样保留，不会变成空字符串。

### 全局

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `verifyEveryLoad` | `true` | 每次加载都哈希比对。关掉＝首次见到这个版本时校验，之后信任 |
| `namespace` | `true` | 技能名前加服务器前缀，两个服务器不会互相遮蔽 |
| `materialize` | `true` | 把加载过的技能文件写入缓存，正文才能引用 `references/…` |
| `allowDynamic` | `false` | 允许**用户**加载生成型技能；模型永远不能自己开始用它 |
| `newSkills` | `'review'` | 信任策略：`trust` 全不拦；`review` 不拦但标记新/未阅；`pin` 逐版本等批准（旧值 `on`→`trust`、`quarantine`→`pin`） |
| `maxSkillBytes` | `65536` | 正文超过这个就拒绝加载——正文直接进上下文 |
| `cacheDir` | `$DSH_HOME/mcp-skill-cache` | 文件写到哪；`DSH_HOME` 未设置时在 `~/.dsh/mcp-skill-cache` |
| `cacheMaxBytes` | `268435456` | 缓存上限，超了按 **LRU** 逐出最久未写的技能；`0` 不限制 |
| `refreshMs` | `300000` | 服务器没给 `ttlMs` 时的回读间隔 |
| `catalogCacheMs` | `30000` | 目录最多复用多久不再问服务器；`0` 关闭复用。**取它与服务器 `ttlMs` 的较小值** |
| `descriptionMaxChars` | `1024` | 每个技能的描述进目录时最多留多少字符（**上下文预算**） |
| `audit` | `true` | 记录每一次调用和每个服务器的回答 |
| `auditMaxEntries` | `500` | 内存里留多少条，环形缓冲，超出丢最旧 |
| `auditFile` | — | JSONL 镜像文件；留空只留内存 |
| `auditBodies` | `false` | 是否连服务器回的正文一起记（密钥字段已脱敏） |

### 每个服务器

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `name` | — | 会成为该服务器所有技能名的前缀 |
| `url` | — | Streamable HTTP 端点 |
| `command` / `args` / `env` | — | 走 stdio 时用这三个，代替 `url` |
| `headers` | — | 每个请求都带的头，比如网关密钥 |
| `enabled` | `true` | 关掉时保留配置和密钥，但不读它 |
| `include` / `exclude` | — | 名字通配模式，`*` 匹配任意字符；同时匹配显示名和发布名；`exclude` 优先 |
| `userOnly` | — | 名字通配模式：模型不能自己开始用，用户仍可以 |
| `maxSkills` | `100` | 这个服务器最多贡献多少个技能进目录 |
| `rank` | `600` | 同名优先级：两个来源都提供同一个名字时，小的赢 |
| `maxFileBytes` | `0` | 单文件超过这个就跳过该技能；`0` 用规范的 16 MiB 上限 |
| `timeoutMs` | `30000` | 单个请求的超时 |
| `retries` | `1` | 失败重试次数；每次等待翻倍 |
| `retryDelayMs` | `400` | 第一次重试前等多久 |

## 功能

### 🔍 发现与加载

- 读 `skills/list` 的全部分页，把技能合并进 harness **已有的**那个目录——不需要学新工具，模型用同一个 `skill` 加载。
- 服务器给的 `ttlMs` 一到就重读；面板上也能手动重读，或对单个技能触发一次加载。
- 一份清单可能只列出一部分，所以**知道 URI 就能直接加载**，不要求它出现在列表里。
- 走 Streamable HTTP 或 stdio；协议时代由官方 MCP 客户端 SDK 协商（`2026-07-28`，不支持时回退到握手）。

### ✅ 信任策略

**信任边界在"你接入了哪台服务器"，不在"每个版本"**——因为技能是提示词不是代码，它不能超出会话已有的工具权限；而看不到正文就点批准，只是走过场。

| `newSkills` | 首次见到 | 之后变更 |
| --- | --- | --- |
| `trust` | 进目录 | 进目录，不标记 |
| **`review`（默认）** | 进目录，标 **新** | 接受，标 **未阅** |
| `pin` | 待批准 | 待批准（版本绑定） |

变更是一条**阅读记录**，不是闸门：面板显示"几项未阅"，一键「标记已阅」让计数归零。它记录你看过，不代表你许可。

### ✅ 同意与信任（`pin` 模式下）

- **批量批准，按服务器分两段**：待批准数量单独一条横幅（不是挤在服务器标题行里），写着数量和**截至什么时候**；第一下点开一句"批准这 N 项？"并说明此后新增的不算在内，第二下才执行。不做弹窗——会抢焦点的对话框不适合一个可撤销的动作。
- **持续信任（follow）**：对单个技能委托"以后改版直接接受"。其余三级都是按版本，严格但对真正信任的服务器太累。follow 仍然记录每次接受的版本，行上一直有标记，随时可取消。
- **新技能可以先进隔离区**（`newSkills: 'quarantine'`）：它出现在目录里，但模型没有资格自己开始用它，直到你批准。刻意不做弹窗——模型正在干活时弹窗比列表里一个标记更糟。
- **批准绑定到 revision，不是绑定到名字**：revision 覆盖每个文件的 uri、摘要和大小（排序后）。服务器**增加、删除、改名、重写**任何文件，旧批准立刻失效，技能回到待批准。实测过：批准一个技能，改服务器上一个字节，它就退回待批准。
- 批准存在配置文件旁边的 `approvals.json`，重启不会重新隔离——否则人会养成不看内容就点批准的习惯。
- **生成型技能永远不能被模型主动调用**：它没有 revision，没有任何东西可以绑定。`allowDynamic` 的含义是"用户可以加载"，不是"模型可以开始"。

### 🛡 完整性

- **每次加载都校验**：字节做 SHA-256、比对字节数，`SKILL.md` 的前置元数据与条目**逐字段**比对。这是规范放在 host 身上的义务，不是服务器的。
- 不符时按规范的方式恢复：用 `skills/get` 只刷新**那一个**技能再读一次，不重新枚举整个目录。
- **可选「校验一次、之后信任」**（`verifyEveryLoad: false`）：省掉每次加载的哈希，代价是技能内容事后被改不会被发现。信任按 `uri@digest` 记账，清单换了摘要就重新校验——不是按时间或次数。
- 生成型技能（`"resources": "dynamic"`）不发布摘要，**默认拒绝**；`allowDynamic` 才放行。
- `disable-model-invocation` 的技能不进模型目录，仍对用户可用。
- `allowed-tools` 被**忽略**——规范要求 host 对 MCP 来源的技能忽略它，远端填这个字段是在请求本机更高的权限。

### 📁 文件

- 校验通过的文件写入缓存，于是正文说「读 `references/FORMS.md`」时，harness 自己的文件工具就能打开。
- 已存在且摘要匹配的文件**不重复下载**；不匹配的重新取。
- 写不进去也不影响技能本身可读——只报告原因。

### 🏷 命名与筛选

- 默认给技能名加 `<服务器>-` 前缀，两个服务器不会互相遮蔽；`rank` 决定同名时谁赢。
- `include`/`exclude` 通配筛选，同时匹配显示名和发布名，`exclude` 优先。
- 每服务器 `maxSkills` 上限、全局 `descriptionMaxChars` 预算——**目录条目即使从不用也占上下文**，这两项控制的是这份开销。

### 📊 观测

- **审计日志**记下每一次 JSON-RPC 调用：`server/discover` 协商到哪个版本、`skills/list` 回了几条几个文件、`resources/read` 取了哪个 URI 多少字节、校验通过还是被拒、文件写了几个——都带耗时。
- 环形缓冲（默认 500 条），可选镜像成 JSONL，一行一条，`jq` 和日志收集器都能直接读。
- 密钥**只记名字不记值**：请求头里的网关密钥永远不会进日志；正文默认不记，开了也会先把 `authorization`/`token`/`api-key`/`cookie` 这类字段替换掉。
- **目录有缓存**：服务器用 `ttlMs` 承诺了清单能保留多久，所以复用是它授权的。实际取 `min(ttlMs, catalogCacheMs)`——**服务器说 0 就不复用，本地上限防止一个声称一小时的服务器让新技能一小时看不见**。面板的「重新读取目录」和 `invalidate()` 一律穿透。
- **目录开销可见**：顶部显示整个目录占多少 token（估算）、有几个技能从未加载过、有几个内容变了。技能表里每个技能显示自己的 token 成本和加载次数。
- **一键排除**：对从没用过、或描述特别贵的技能，直接加进该服务器的 `exclude`，目录里立刻消失——想撤就在配置里删掉那条模式。
- **内容变更检测**：记住每个技能上次的摘要，服务器悄悄改了内容就在面板上标 `● 变了` 并写进审计日志，附前后摘要。基准存在内存里，重启后重建，不谎报。
- **批量拉取**：一键把某个服务器（或全部服务器）的技能抓到缓存里，带校验。之后首次使用时不再等网络。
- **缓存有上限、按 LRU 逐出**：写之前先腾地方，按目录 mtime（每次写会更新，重启后仍有效）淘汰最久未用的技能。逐出永远安全——物化文件是派生产物，正文每次从服务器读，丢了下次重取。**单个技能比整个预算还大时不写文件、但技能照常可用**（正文才是模型要的）。目录再大也不占缓存，因为只在加载时写。
- **服务器列表有代码视图**：表单和 JSON 是同一份状态的两种渲染，用分段控件切换。JSON 有**两种形态**——*完整（本插件）* 保留策略字段，*通用（MCP）* 是 `mcpServers` 块、只含连接信息（可直接粘到别的 MCP 客户端）。导入两种都认，也认"只有服务器映射"的裸对象。

> [!IMPORTANT]
> **粘贴不会抹掉你的策略。** 对已存在的服务器，粘贴的连接信息会生效，**它没提到的策略字段照旧保留**（`url` 换了，`enabled`/`exclude`/`maxSkills` 不动）。文本里不再出现的服务器仍会被移除，但保存前会显示 `新增 / 更新 / 沿用原策略 / 移除` 的计数。
- **看正文与目录**：技能行有「查看正文」——左栏是**目录树**（可折叠，文件在前、目录在后），右栏是**带行号的只读视图**。清单里**任何文件**都能点开看，每个都按条目摘要校验；清单外的 uri 直接拒绝。改过的技能逐行显示 `+`/`−`（对比上次已阅版本）。JSON 会重新缩进，二进制文件只报大小。**不是编辑器**——内容属于服务器，不假装可编辑。
- **缓存清单**：列出已物化的技能、文件数、体积、写入时间，可单个删除或全部清空——删掉不影响目录，下次加载会重新取。
- **连通性探测**：一键测每个服务器的连接耗时和 `skills/list` 往返，结果留在服务器卡上（`10ms` 这种），保留最近 20 次采样。目录告诉你服务器发布过什么，探测告诉你它**现在**还健康吗。
- 每个技能的**加载次数、最后加载时间、被拒次数**。
- 面板显示每个服务器协商到的协议版本、是否声明扩展与 `directoryRead`、每个技能的文件表（含摘要前 8 位）与前置元数据。
- 三个只读路由把同一份数据暴露给脚本：`status`、`config`、`act`。

### ⚙️ 配置

- **16 项**，面板里改、立即生效、重启保留；`Config` schema 让 harness 渲染并校验原生表单。
- 面板里的改动存在缓存目录，profile 里的 patch 作为默认值。

## 设置面板

<img src="assets/panel.png" alt="MCP 技能设置面板：统计卡、服务器与其技能表、配置表单" width="880">

设置 → **MCP 技能**，分三页——按**你要做什么**分，不是按对象分：

| Tab | 回答什么问题 | 里面有什么 |
| --- | --- | --- |
| **技能** | 目录里有什么？健不健康？值不值这个开销？ | 目录预算、统计卡、每个服务器及其技能表、按 URI 加载 |
| **配置** | 服务器怎么连、行为怎么定 | 服务器表单、行为开关、高级（缓存目录/间隔/描述上限/审计），一个保存按钮 |
| **诊断** | 出问题了，到底怎么回事 | 审计日志、缓存清单 |

服务器在「技能」和「配置」都出现，但**是两件事**：一个是"它现在什么状态、花了多少上下文"，一个是"我要改它"。硬塞进一页就是之前那个长长的滚动条。

「技能」页里：上面这几张卡片是全局合计；服务器那一栏是协商到的协议版本、是否声明了 Skills 扩展和 `directoryRead`；技能表列出每个技能的文件数、体积、摘要前 8 位和加载次数，展开还能看到完整前置元数据。

三个按钮各做一件事，别混：

| 按钮 | 做什么 | 碰不碰服务器 |
| --- | --- | --- |
| **刷新状态** | 重新读这一页的数字 | 不碰 |
| **重新读取目录** | 让每个服务器重新枚举一次（各发一次 `skills/list`） | 碰 |
| **预取文件** | 把已列出的技能文件提前下到缓存，不改目录 | 碰 |

另外每个技能行可以单独**加载并校验**，也可以**按 URI 直接加载**——列表可能只给了一部分，或根本没给。

同样的数据也能从路由拿，方便脚本或排障时直接看：

```
GET    /api/dsh-skills-over-mcp/status
GET    /api/dsh-skills-over-mcp/config
POST   /api/dsh-skills-over-mcp/act    {"action":"refresh"}
                                       {"action":"verify","name":"…"}
                                       {"uri":"skill://…/SKILL.md"}
                                       {"action":"probe"} | {"action":"probe","name":"…"}
                                       {"action":"pull"} | {"action":"pull","name":"…"}
GET    /api/dsh-skills-over-mcp/log    ?limit=&kind=&server=&level=&since=
DELETE /api/dsh-skills-over-mcp/log    清空内存里的记录
GET    /api/dsh-skills-over-mcp/cache  已物化的技能与占用
DELETE /api/dsh-skills-over-mcp/cache  ?server=&skill= 删一个 / 按服务器 / 全部
```

排障时最有用的一条：

```bash
curl -s 'localhost:PORT/api/dsh-skills-over-mcp/log?level=warn&limit=50' | jq -r '.records[] | "\(.at) \(.kind) \(.detail)"'
```

## 一致性

对照 SEP-2640 的 54 条宿主侧义务逐条核对：**50 条满足、4 条部分满足、2 条不满足**，含证据表与不合规项说明 —— [docs/CONFORMANCE.md](docs/CONFORMANCE.md)。

## 限制

> [!WARNING]
> **校验过 ≠ 可信。** 摘要匹配只证明字节是服务器列出的那些，不代表服务器或它的技能值得信任。只连你信任的服务器；这不构成来源验证。

- **前置元数据按子集解析**：顶层标量和一层嵌套。锚点、别名、块标量不解释；解析不出来的值会让该技能**校验失败**，而不是放行。
- **没有审批弹窗**。harness 没有可供 provider 绑定摘要的逐技能审批界面，所以校验发生在每次加载，而不是审批时一次。
- **生成型技能无法校验**，除非 `allowDynamic` 允许。
- **`status.json` 内容不变就不写**：一次 `list()` 一次落盘，而 `list()` 可能每轮都发生。
- **`verifyEveryLoad: false` 是一条真实的取舍**：它把「每次加载都证明字节没变」换成「这个版本证明过一次」。已经验证过的版本被服务器悄悄替换、而清单也跟着改了，这个模式**不会**发现。默认是每次校验，理由见上面那条警告。
- **日志会记下服务器地址**（不含请求头的值）。贴出来之前自己看一眼。
- **`directoryRead` 只做检测，未实际调用**——物化后的副本已经让模型能用普通文件工具列目录。

## 开发

```bash
npm install            # 依赖（prepare 会构建浏览器半边）
npm run build          # tsdown：src/client/index.jsx → lib/client.js
npm test               # node --test，97 项
npm run test:watch     # 改代码时
npm run test:coverage  # node 自带的覆盖率，无额外依赖
npm run test:render    # vitest + jsdom：真的把设置页渲染出来
```

测试用 Node 自带的 `node --test`，不装 vitest：插件是纯 JS 零构建，`node --test` 已经给了分组、`--watch` 和 `--experimental-test-coverage`。

覆盖的是**决定技能能不能加载的那条路**：

| 文件 | 测什么 |
| --- | --- |
| `verify.test.mjs` | 摘要、字节数、前置元数据逐字段比对；生成型技能与缺失条目 |
| `frontmatter.test.mjs` | 子集解析：嵌套、CRLF、引号/数字/布尔、注释 |
| `digest.test.mjs` | `sha256:` 格式，按原始字节而非字符串 |
| `config.test.mjs` | `Config` 的默认值——新装就是跑这套默认 |
| `audit.test.mjs` | 环形缓冲的边界、密钥脱敏、JSONL 镜像与写入失败只报一次 |
| `routes.test.mjs` | 三条公开路由，含「配置回读的是原形而非解析后的形态」 |
| `stdio.test.mjs` | **真子进程**跑 stdio：连接、列清单、加载物化、二进制不存在时不挂住 |
| `hygiene.test.mjs` | token 估算、摘要签名、内容变更被记录 |
| `retry.test.mjs` | 服务器回了错误就不重试——数字 code 表示拿到了回答 |
| `provider.test.mjs` | **进程内假 MCP 服务器**跑通发现→校验→物化；含路径穿越、内容篡改，以及官方 conformance 的 `no-prefetch` 要求（列清单不得读文件） |

`provider.test.mjs` 里的假服务器只答扩展的三个方法，用来证明两件不能出错的事：清单指向技能目录之外的文件**不会被写出**，摘要不再匹配的技能**不会被加载**。

结构：

| 文件 | 作用 |
| --- | --- |
| `index.js` | 宿主半边：技能提供者、物化、状态/配置/动作路由、`Config` schema |
| `mcp.js` | 官方 MCP 客户端封装 + SHA-256 / size / frontmatter 校验 |
| `audit.js` | 审计日志：环形缓冲、脱敏、JSONL |
| `src/client/index.jsx` | 浏览器半边源码（JSX）：三个 Tab、审计面板、表单 |
| `lib/client.js` | 构建产物，`exports["./client"]` 指向它 |
| `scripts/to-jsx.mjs` | 一次性的 `h()` → JSX 转换（已跑完，留作记录） |
| `docs/DETAIL.md` | 插件管理器里的详情页 |
| `test/*.test.mjs` | `node --test` 用例，含进程内假服务器 |

## 参与

发现问题就说，不必先写一个完整的报告。最有用的一条信息往往只是设置面板里那张服务器卡——它记着协商到的协议版本、服务器有没有声明 Skills 扩展，以及失败时的错误原文。把这些贴出来，比「不工作」能定位得远得多。

如果问题出在服务器那一侧，把它回的 `server/discover` 和 `skills/list` 一起附上（密钥和地址随手遮掉）。规范的边界情况是这个插件最容易出错的地方，一份真实响应比一段描述有用。

想改代码就直接改，不需要先开 issue 打招呼。唯一的请求是：新增一条校验规则时，请配套加一个用例。`test/verify.test.mjs` 里现有的那些就是模板，每条用例对应一种具体的错法——本该拒绝却被放行，或者本该放行却被拒绝。测试跑起来只要几秒，加一个用例的成本远低于它挡住的那次回归。

涉及协议行为的改动，请说清依据：引用 SEP-2640 的哪一句，或 conformance 套件里的哪个场景。这个插件的价值在于它守规矩，不在于功能多。

## 许可

[MIT](LICENSE)
