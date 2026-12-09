# dsh-skills-over-mcp

[English](README.en.md) · **简体中文**

把 MCP 服务器通过 [Skills 扩展（SEP-2640）](https://modelcontextprotocol.io/extensions/skills/overview) 发布的技能，接入 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 自己的技能目录。

服务器会发布一份技能清单：每个技能带 `SKILL.md` 的前置元数据，以及每个文件的 `{uri, digest, size}`。这个插件注册一个技能提供者去读它——于是那些技能和磁盘上的技能并排出现、用同样的方式加载，而字节留在服务器上，每次加载都按服务器列出的 SHA-256 校验。

```
服务器 skills/list ──┐
                     ├─▶ 校验（sha256 + size + frontmatter）
resources/read ──────┘        │
                              ├─▶ harness 技能目录（模型用同一个 skill 工具加载）
                              └─▶ 缓存（正文引用 references/… 时可读）
```

## 为什么需要它

harness 已经有两个 MCP 相关插件：**MCP 资源访问**（读 `resources`）和 **MCP 服务器管理**（配服务器、报连接状态）。它们都不碰"技能"这个概念。

没有这个插件，host 只有两个都不好的选择：

- 把 `SKILL.md` 当文本取回来——**没法校验**，用户批准的是一段文本，之后服务器改了内容，那份批准会被静默沿用；
- 把文件拷到磁盘——**上游一改就漂移**，必须有 cron 或 hook 定时同步，而且磁盘上的副本已经不是 Library 里那个技能。

Skills 扩展就是为了让 host 不必二选一：`skills/list` 给带摘要的清单，审批可以绑定到确切字节；`skills/get` 只刷新一个技能、不重新枚举；`resources/read` 在要用时才取文件。

## 安装

```bash
dsh plugin --profile <profile> add dsh-skills-over-mcp
```

从本地目录安装（开发时）：

```bash
npm install        # 先装一次 SDK 依赖
# 然后 插件 → 添加插件 → 选这个目录
```

重启 harness。设置里会出现 **MCP 技能** 一节，侧边栏也有入口。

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
          Authorization: !!js `Bearer ${process.env.MAGPIE_API_KEY ?? ''}`
```

**设置面板能改全部配置且立即生效**；面板里的改动存在缓存目录，重启后保留，profile 里的 patch 作为默认值。

### 全局

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `namespace` | `true` | 技能名前加服务器前缀，两个服务器不会互相遮蔽 |
| `materialize` | `true` | 把加载过的技能文件写入缓存，正文才能引用 `references/…` |
| `allowDynamic` | `false` | 是否加载"内容动态生成、无法校验"的技能 |
| `cacheDir` | `$DSH_HOME/mcp-skill-cache` | 文件写到哪；没有 profile 时用临时目录 |
| `refreshMs` | `300000` | 服务器没给 `ttlMs` 时的回读间隔 |
| `descriptionMaxChars` | `1024` | 每个技能的描述进目录时最多留多少字符（**上下文预算**） |

### 每个服务器

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `name` | — | 会成为该服务器所有技能名的前缀 |
| `url` | — | Streamable HTTP 端点 |
| `command` / `args` / `env` | — | 走 stdio 时用这三个，代替 `url` |
| `headers` | — | 每个请求都带的头，比如网关密钥 |
| `enabled` | `true` | 关掉时保留配置和密钥，但不读它 |
| `include` / `exclude` | — | 名字通配模式，`*` 匹配任意字符；同时匹配显示名和发布名；`exclude` 优先 |
| `maxSkills` | `100` | 这个服务器最多贡献多少个技能进目录 |
| `timeoutMs` | `30000` | 单个请求的超时 |

## 它做了什么

- **发现**：读每个服务器的清单，合并进模型和用户已经在用的那个目录。不需要学新东西——用同一个 `skill` 工具加载。
- **每次加载都校验**：字节做哈希，和条目的 `digest`、`size` 比对；`SKILL.md` 的前置元数据和条目**逐字段**比对。这是规范放在 host 身上的要求，不是服务器的义务。
- **按规范的方式恢复**：读到的内容和条目对不上时，用 `skills/get` 刷新那**一个**技能再读一次——不重新枚举整个目录。
- **物化文件**：正文说「读 `references/FORMS.md`」时，文件已经是磁盘上校验过的实体，harness 自己的文件工具就能打开。已存在且摘要匹配的不会重下。
- **记录使用**：每个技能的加载次数、最后加载时间、被拒次数。目录条目无论用不用都占上下文，所以哪些技能在挣这份预算值得知道。
- **尊重 `disable-model-invocation`**：这类技能不进模型的目录，仍对用户可用。
- **忽略 `allowed-tools`**：规范要求 host 对 MCP 来源的技能忽略它——远端服务器填这个字段是在**请求本机的更高权限**，不是在声明它自己的属性。
- **双协议时代**：官方 MCP 客户端 SDK 会协商到 `2026-07-28`，不支持时回退到握手，所以新版服务器和老版服务器都能接。

## 看一眼

设置 → **MCP 技能** 会显示每个服务器协商到的协议版本、是否声明了扩展和 `directoryRead`，以及每个技能的：文件表（含摘要前 8 位）、前置元数据、使用次数。

那里能做的事：重读目录、加载并校验某个技能、或**按 URI 直接加载**（列表可能只给了一部分，或根本没给）。

两个只读路由把同一份数据暴露给别的东西：

```
GET  /api/dsh-skills-over-mcp/status
GET  /api/dsh-skills-over-mcp/config
POST /api/dsh-skills-over-mcp/act    {"action":"refresh"}
                                     {"action":"verify","name":"…"}
                                     {"uri":"skill://…/SKILL.md"}
```

## 限制

- **校验过 ≠ 可信**。摘要匹配只证明字节是服务器列出的那些，不代表服务器或它的技能值得信任。只连你信任的服务器。
- **前置元数据按子集解析**：顶层标量和一层嵌套。锚点、别名、块标量不解释；解析不出来的值会让该技能**校验失败**，而不是放行。
- **没有审批弹窗**。harness 没有可供 provider 绑定摘要的逐技能审批界面，所以校验发生在每次加载，而不是审批时一次。
- **生成型技能无法校验**，除非 `allowDynamic` 允许。
- **`directoryRead` 只做检测，未实际调用**——物化后的副本已经让模型能用普通文件工具列目录。

## 开发

```bash
npm install                # 依赖
node test/selftest.mjs     # 自检：校验、front matter、命名、配置解析
```

结构：

| 文件 | 作用 |
| --- | --- |
| `index.js` | 宿主半边：技能提供者、物化、状态/配置/动作路由、`Config` schema |
| `mcp.js` | 官方 MCP 客户端封装 + SHA-256 / size / frontmatter 校验 |
| `client.js` | 浏览器半边：设置页（审计面板 + 表单） |
| `docs/DETAIL.md` | 插件管理器里的详情页 |

## 许可

[MIT](LICENSE)
