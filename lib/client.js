window.__ModuleLoader__.load({
	id: "dsh-skills-over-mcp",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		// \0rolldown/runtime.js
		var __create = Object.create;
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __getProtoOf = Object.getPrototypeOf;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __copyProps = (to, from, except, desc) => {
			if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
				key = keys[i];
				if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
					get: ((k) => from[k]).bind(null, key),
					enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
				});
			}
			return to;
		};
		var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
			value: mod,
			enumerable: true
		}) : target, mod));
		let react = require("react");
		react = __toESM(react, 1);
		let react_jsx_runtime = require("react/jsx-runtime");
		// src/client/diff.js
		/**
		* A line diff small enough to read, for showing what a server changed.
		*
		* Longest-common-subsequence over lines: quadratic, which is fine because a
		* skill body is bounded by `maxSkillBytes` and nobody diffs a file they cannot
		* read. A library would be a real dependency for a few dozen lines of code, and
		* this one is testable without a DOM.
		*
		* @module
		*/
		/**
		* Compare two texts line by line.
		*
		* @param {string} before - the text that was reviewed.
		* @param {string} after - the text now.
		* @returns {Array<{kind: 'same'|'added'|'removed', text: string}>} an ordered script.
		*/
		function diffLines(before, after) {
			const a = String(before ?? "").split("\n");
			const b = String(after ?? "").split("\n");
			const lcs = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
			for (let i = a.length - 1; i >= 0; i -= 1) for (let j = b.length - 1; j >= 0; j -= 1) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
			const out = [];
			let i = 0;
			let j = 0;
			while (i < a.length && j < b.length) if (a[i] === b[j]) {
				out.push({
					kind: "same",
					text: a[i]
				});
				i += 1;
				j += 1;
			} else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
				out.push({
					kind: "removed",
					text: a[i]
				});
				i += 1;
			} else {
				out.push({
					kind: "added",
					text: b[j]
				});
				j += 1;
			}
			while (i < a.length) out.push({
				kind: "removed",
				text: a[i++]
			});
			while (j < b.length) out.push({
				kind: "added",
				text: b[j++]
			});
			return out;
		}
		/**
		* How many lines actually moved, for a summary line.
		* @param {Array<{kind: string}>} script - output of {@link diffLines}.
		* @returns {{added: number, removed: number}} the counts.
		*/
		function diffSummary(script) {
			return {
				added: script.filter((line) => line.kind === "added").length,
				removed: script.filter((line) => line.kind === "removed").length
			};
		}
		/**
		* Turn a skill's manifest uris into a directory tree for display.
		*
		* A skill is a directory, so its inspection view has to show that rather than a
		* flat list: `references/FORMS.md` and `references/notes/FORMS.md` are different
		* files, and flattening them hides the structure the body is written against.
		*
		* Empty parent directories are kept, because "there is a templates folder" is
		* itself information when reading a body that says "copy templates/invoice.md".
		*
		* @param {string[]} uris - every file uri in the manifest.
		* @param {string} rootUri - the skill's own `SKILL.md` uri, used to strip the prefix.
		* @param {Set<string>} [collapsed] - directory paths whose children are hidden.
		* @returns {Array<{label: string, depth: number, path: string, uri?: string, directory: boolean}>} rows, in display order.
		*/
		function fileTree(uris, rootUri, collapsed = /* @__PURE__ */ new Set()) {
			const root = String(rootUri ?? "").replace(/\/SKILL\.md$/, "/");
			/** @type {Map<string, Set<string>>} */
			const dirs = /* @__PURE__ */ new Map([["", /* @__PURE__ */ new Set()]]);
			/** @type {Array<{path: string, uri: string}>} */
			const files = [];
			for (const uri of uris) {
				const path = String(uri).startsWith(root) ? String(uri).slice(root.length) : String(uri);
				files.push({
					path,
					uri: String(uri)
				});
				const parts = path.split("/");
				for (let i = 1; i < parts.length; i += 1) {
					const parent = parts.slice(0, i - 1).join("/");
					const dir = parts.slice(0, i).join("/");
					if (!dirs.has(dir)) dirs.set(dir, /* @__PURE__ */ new Set());
					if (!dirs.has(parent)) dirs.set(parent, /* @__PURE__ */ new Set());
					dirs.get(parent).add(dir);
				}
			}
			const rows = [];
			const walk = (dir, depth) => {
				const mine = files.filter((f) => {
					return (f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : "") === dir;
				}).sort((a, b) => a.path.localeCompare(b.path));
				for (const file of mine) rows.push({
					label: file.path.split("/").pop() ?? file.path,
					path: file.path,
					depth,
					uri: file.uri,
					directory: false
				});
				const children = dirs.get(dir) ?? /* @__PURE__ */ new Set();
				for (const child of [...children].sort()) {
					rows.push({
						label: child.split("/").pop() ?? child,
						path: child,
						depth,
						directory: true
					});
					if (!collapsed.has(child)) walk(child, depth + 1);
				}
			};
			walk("", 0);
			return rows;
		}
		// src/client/config-format.js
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
		const CONNECTION = [
			"command",
			"args",
			"env",
			"url",
			"headers"
		];
		/** Host-policy fields, the ones only this plugin understands. */
		const POLICY = [
			"enabled",
			"include",
			"exclude",
			"userOnly",
			"maxSkills",
			"rank",
			"maxFileBytes",
			"timeoutMs",
			"retries",
			"retryDelayMs"
		];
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
		function toCanonicalServer(server) {
			/** @type {Record<string, any>} */
			const out = {};
			for (const key of CONNECTION) {
				const value = server?.[key];
				if (value === void 0 || value === null || value === "") continue;
				if (Array.isArray(value) && value.length === 0) continue;
				if (typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0) continue;
				out[key] = value;
			}
			return out;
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
		function toCanonical(servers) {
			/** @type {Record<string, Record<string, any>>} */
			const mcpServers = {};
			for (const server of Array.isArray(servers) ? servers : []) {
				const name = typeof server?.name === "string" ? server.name.trim() : "";
				if (name === "") continue;
				mcpServers[name] = toCanonicalServer(server);
			}
			return { mcpServers };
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
		function fromAnyShape(value) {
			if (Array.isArray(value)) return {
				servers: value.filter((row) => row !== null && typeof row === "object").map((row) => normalizeRow(row, row?.name)),
				shape: "array"
			};
			if (value === null || typeof value !== "object") return {
				servers: [],
				shape: "unknown",
				error: "expected an object or an array"
			};
			const map = value.mcpServers !== void 0 && typeof value.mcpServers === "object" && value.mcpServers !== null ? value.mcpServers : looksLikeNameMap(value) ? value : void 0;
			if (map === void 0) return {
				servers: [],
				shape: "unknown",
				error: "no mcpServers block and no server map found"
			};
			return {
				servers: Object.entries(map).filter(([, v]) => v !== null && typeof v === "object").map(([name, v]) => normalizeRow(v, name)),
				shape: "canonical"
			};
		}
		/**
		* Whether an object looks like `{name: {connection}}` rather than a config.
		* @param {Record<string, any>} value - the object to test.
		* @returns {boolean} true when every value is an object carrying a connection key.
		*/
		function looksLikeNameMap(value) {
			const entries = Object.entries(value);
			if (entries.length === 0) return false;
			return entries.every(([, v]) => v !== null && typeof v === "object" && !Array.isArray(v) && CONNECTION.some((key) => key in v));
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
			const row = {};
			const resolved = typeof block.name === "string" && block.name.trim() !== "" ? block.name.trim() : name;
			if (typeof resolved === "string") row.name = resolved;
			for (const key of CONNECTION) if (block[key] !== void 0) row[key] = block[key];
			for (const key of POLICY) if (block[key] !== void 0) row[key] = block[key];
			return row;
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
		function mergeRows(existing, incoming) {
			const before = /* @__PURE__ */ new Map();
			for (const row of Array.isArray(existing) ? existing : []) if (typeof row?.name === "string" && row.name !== "") before.set(row.name, row);
			const servers = [];
			const added = [];
			const updated = [];
			const keptPolicy = [];
			for (const row of Array.isArray(incoming) ? incoming : []) {
				const name = typeof row?.name === "string" ? row.name : "";
				if (name === "") continue;
				const previous = before.get(name);
				if (previous === void 0) {
					added.push(name);
					servers.push(row);
					continue;
				}
				/** @type {Record<string, any>} */
				const merged = { ...previous };
				for (const key of POLICY) if (!(key in previous)) delete merged[key];
				for (const [key, value] of Object.entries(row)) if (value !== void 0) merged[key] = value;
				if (POLICY.filter((key) => key in previous && !(key in row)).length > 0) keptPolicy.push(name);
				updated.push(name);
				servers.push(merged);
			}
			const kept = new Set(servers.map((row) => row.name));
			return {
				servers,
				added,
				updated,
				removed: [...before.keys()].filter((name) => !kept.has(name)),
				keptPolicy
			};
		}
		/**
		* Parse the text of the code view.
		* @param {string} text - what the user typed.
		* @returns {{servers?: Array<Record<string, any>>, shape?: string, error?: string}} rows, or why it did not parse.
		*/
		function parseServersText(text) {
			const trimmed = String(text ?? "").trim();
			if (trimmed === "") return {
				servers: [],
				shape: "array"
			};
			let value;
			try {
				value = JSON.parse(trimmed);
			} catch (error) {
				return { error: error instanceof Error ? error.message : String(error) };
			}
			const read = fromAnyShape(value);
			return read.error === void 0 ? read : { error: read.error };
		}
		// src/client/index.jsx
		const NS = "dsh-skills-over-mcp";
		const DICT = {
			zh: {
				title: "MCP 技能",
				intro: "MCP 服务器通过 Skills 扩展发布的技能，进入 harness 自己的技能目录。每次加载都按服务器列出的 SHA-256 校验；技能的文件会写入缓存，正文里引用的 relative 路径才用得上。",
				refreshNow: "刷新状态",
				reread: "重新读取目录",
				rereadHint: "让服务器重新枚举一次技能清单（会发一次 skills/list）。目录没更新时用它。",
				refreshHint: "只重新读本页的数字，不联系服务器。",
				pullHint: "把已列出的技能文件提前下载到缓存。**注意：SEP-2640 禁止宿主提前取文件**，所以这个动作需要先在配置里打开 allowPrefetch。",
				prefetchForbidden: "预取默认关闭：规范要求宿主不得提前取文件。在「高级」里打开 allowPrefetch 才可用。",
				directoryReadUnused: "服务器支持目录读（未使用）",
				serversOn: "在线服务器",
				skills: "技能",
				files: "文件",
				published: "发布体积",
				loads: "加载次数",
				refused: "被拒次数",
				noServers: "还没有服务器。",
				noServersCta: "去配置页添加",
				noServersHint: "在「配置」页添加：走 Streamable HTTP 的填 url，走 stdio 的填 command。",
				configure: "服务器",
				behaviour: "行为",
				add: "+ 添加服务器",
				save: "保存",
				saving: "保存中…",
				remove: "移除",
				loading: "读取中…",
				test: "加载并校验",
				testing: "测试中…",
				never: "从未",
				updated: "更新于",
				serversSection: "服务器",
				behaviour: "行为",
				addServer: "+ 添加服务器",
				nameField: "名称",
				nameHint: "会成为这个服务器所有技能名的前缀。",
				via: "连接方式",
				urlField: "URL",
				commandField: "命令",
				argsField: "参数",
				argsHint: "逗号分隔。",
				envField: "环境变量",
				envHint: "逗号分隔的 KEY=value。",
				headersField: "请求头",
				headersHint: "JSON；网关密钥放这里。",
				headersBad: "还不是合法 JSON——在修好之前会被忽略。",
				maxSkills: "技能上限",
				timeout: "超时（毫秒）",
				include: "包含",
				includeHint: "逗号分隔的通配模式；留空表示全部。",
				exclude: "排除",
				excludeHint: "优先于包含。",
				enabled: "启用",
				serversIntro: "这里配置的服务器会被读取它通过 Skills 扩展发布的技能。保存后立即生效、重启后保留；profile 里的 patch 仍是默认值。",
				namespaceOn: "技能名前加服务器前缀",
				namespaceHint: "关掉只在只有一个服务器时安全。",
				materializeOn: "写入技能的文件",
				materializeHint: "正文里引用 references/… 时，靠缓存里的实体文件才读得到。",
				allowDynamicOn: "允许生成型技能",
				allowDynamicHint: "生成型技能不发布摘要，没有任何东西能校验它。",
				byUri: "按 URI 加载",
				byUriHint: "目录可能只列出一部分，或根本没列。知道 URI 时可以直接加载并校验。",
				load: "加载",
				tabSkills: "技能",
				tabConfig: "配置",
				tabDiagnostics: "诊断",
				pullAll: "预取文件",
				pulling: "预取中…",
				pullHint: "把技能抓到缓存里，首次使用时不用再等网络",
				budget: "目录占用",
				budgetUnused: "从未加载",
				budgetChanged: "内容变了",
				tokensHint: "这条描述在每次请求里都占的 token（估算：中文约 1 字 1 token，英文约 4 字符 1 token）",
				changed: "变了",
				pending: "待批准",
				policyTrust: "全部信任",
				policyReview: "标记录入（默认）",
				policyPin: "逐版本批准",
				isNew: "新",
				unreviewed: "未阅",
				reviewBanner: "项有变化",
				newBanner: "项新增",
				viewAs: "视图",
				shape: "形态",
				sumAdded: "新增",
				sumUpdated: "更新",
				sumKept: "沿用原策略",
				sumRemoved: "移除",
				viewJson: "切到 JSON",
				viewForm: "切到表单",
				shapeFull: "完整（本插件）",
				shapeCanonical: "通用（MCP）",
				canonicalHint: "通用形态只含连接信息（command/args/env/url/headers），可直接粘贴到其它 MCP 客户端；策略字段（启用、筛选、上限、重试）不会随它走。",
				canonicalNote: "只含连接：其它客户端能直接用；本机的策略设置不在其中。",
				viewBody: "查看正文",
				bodyTitle: "正文",
				bodyLoading: "读取中…",
				bodyRefused: "这个版本没通过校验，不显示内容",
				bodyPrev: "与上次已阅版本的差异",
				bodyNoPrev: "还没有已阅的版本可比对。标记已阅后会保存当时的内容，之后改动能逐行对比。",
				bodyLines: "行",
				bodyBinary: "二进制文件，不显示内容",
				markRead: "标记已阅",
				markReadAll: "全部标记已阅",
				markReadHint: "记录你「看过这个版本」。不改任何行为，只让计数归零——它是一份阅读记录，不是闸门。",
				filename: "文件",
				signals: "可疑文本",
				pendingHint: "这个版本还没被批准，模型不会自己开始用它。批准后绑定到当前版本；服务器改了任何文件，会重新变为待批准。",
				approve: "批准",
				approveAll: "批准全部",
				pendingAt: "截至",
				pendingNote: "只包含此刻列出的这些；之后新增的会另算。",
				approveAllConfirm: "批准这",
				approveAllCount: "项？",
				approveAllHint: "批准这台服务器当前全部待批准技能。批准绑定到各自的当前版本，服务器之后改了哪个，哪个就重新待批准。",
				cancel: "取消",
				following: "持续信任",
				followingHint: "服务器以后改这个技能时自动接受新版本，不再逐个批准。仍然记录每次接受的版本；可以随时取消。",
				follow: "持续信任",
				unfollow: "取消持续信任",
				revoke: "撤销批准",
				userOnly: "仅用户可调用",
				userOnlyHint: "模型不能自己开始用它，你可以。",
				dynamiC: "生成型",
				changedAt: "内容变更于",
				exclude: "排除",
				excludeHint: "把它加进这个服务器的 exclude，目录里不再出现；随时可以在配置里删掉",
				cacheTitle: "缓存",
				cacheHint: "已经物化到磁盘的技能文件。删掉不影响目录，下次加载会重新取。",
				cacheEmpty: "还没有物化的技能。",
				cacheClearAll: "清空全部",
				skillCol: "技能",
				filesCol: "文件",
				sizeCol: "体积",
				writtenCol: "写入",
				probe: "探测",
				probeFailed: "探测失败",
				lastProbe: "上次探测",
				verifyEveryLoad: "每次加载都校验",
				verifyOnce: "只在首次见到这个版本时校验",
				verifyEveryLoadHint: "关掉后用「校验一次、之后信任」：更快，但技能内容事后被改不会被发现。",
				audit: "审计日志",
				auditHint: "每一次调用和每个服务器的回答。密钥只记名字，不记值；正文默认不记。",
				auditEmpty: "还没有记录。读一次目录或加载一个技能就会出现。",
				auditClear: "清空",
				auditFileError: "日志文件写不进去",
				auditFile: "日志文件",
				auditFileHint: "JSONL，一行一条；留空只留在内存里。",
				auditMax: "内存条数",
				auditMaxHint: "环形缓冲，超出就丢最旧的。",
				auditBodies: "记录正文",
				auditBodiesHint: "记下服务器回的正文（密钥字段已脱敏）。排障时有用，平常占空间。",
				allKinds: "全部类型",
				allLevels: "全部级别",
				advanced: "高级",
				cacheDir: "缓存目录",
				cacheDirHint: "技能文件写在这里；留空用默认目录。",
				refresh: "刷新间隔（秒）",
				refreshHint: "服务器没给 ttlMs 时的回读间隔。",
				descriptionMax: "描述字符上限",
				descriptionMaxHint: "每个技能的描述进目录时最多留多少字符，控制上下文预算。",
				noManifest: "这个技能没有发布文件清单。",
				frontMatter: "前置元数据",
				error: "错误",
				cache: "缓存"
			},
			en: {}
		};
		const EN = {
			title: "MCP skills",
			intro: "Skills an MCP server publishes with the Skills extension, in this harness's own catalog. Every load is checked against the SHA-256 its server listed; files are written under the cache so a body can reference them.",
			refreshNow: "Refresh",
			reread: "Re-read catalogs",
			serversOn: "servers on",
			skills: "skills",
			rereadHint: "Ask each server to enumerate its skills again (one skills/list per server). Use it when the catalog looks stale.",
			refreshHint: "Re-read the numbers on this page only; nothing is asked of the servers.",
			pullHint: "Download the listed skills' files into the cache now, so a first use does not wait on the network. The catalog is unchanged.",
			files: "files",
			published: "published",
			loads: "loads",
			refused: "refused",
			noServers: "No servers yet.",
			noServersCta: "Add one on Configure",
			noServersHint: "Add one on the Configure tab: a url for Streamable HTTP, or a command for stdio.",
			configure: "Servers",
			behaviour: "Behaviour",
			add: "+ Add server",
			save: "Save",
			saving: "Saving…",
			remove: "Remove",
			loading: "Reading…",
			test: "Load and verify",
			testing: "Testing…",
			never: "never",
			updated: "updated",
			serversSection: "Servers",
			behaviour: "Behaviour",
			addServer: "+ Add server",
			nameField: "Name",
			nameHint: "Becomes the prefix of every skill this server publishes.",
			via: "Reached over",
			urlField: "URL",
			commandField: "Command",
			argsField: "Arguments",
			argsHint: "Comma separated.",
			envField: "Environment",
			envHint: "Comma separated KEY=value pairs.",
			headersField: "Headers",
			headersHint: "JSON. A gateway key goes here.",
			headersBad: "Not valid JSON yet — it is ignored until it is.",
			maxSkills: "Max skills",
			timeout: "Timeout (ms)",
			include: "Include",
			includeHint: "Comma separated patterns; empty means every skill.",
			exclude: "Exclude",
			excludeHint: "Wins over include.",
			enabled: "Enabled",
			serversIntro: "A server here is read for the skills it publishes with the Skills extension. Saving applies at once and survives a restart; the patch in your profile stays the default.",
			namespaceOn: "Prefix skill names with the server",
			namespaceHint: "Off is only safe with a single server.",
			materializeOn: "Write a loaded skill's files",
			materializeHint: "Lets the body reference `references/…` through the cache.",
			allowDynamicOn: "Allow generated skills",
			allowDynamicHint: "A generated skill publishes no digest, so nothing can verify it.",
			byUri: "Load by URI",
			byUriHint: "A listing may be partial or absent; a URI alone is enough to load and verify one skill.",
			load: "Load",
			advanced: "Advanced",
			cacheDir: "Cache directory",
			cacheDirHint: "Where a skill's files are written; empty uses the default.",
			refresh: "Refresh interval (s)",
			refreshHint: "Re-read interval when a server sends no ttlMs.",
			descriptionMax: "Description budget",
			descriptionMaxHint: "How much of each description reaches the catalog; caps context spend.",
			noManifest: "This skill publishes no file manifest.",
			frontMatter: "Front matter",
			error: "Error",
			cache: "Cache"
		};
		DICT.en = EN;
		const STATUS_PATH = "/api/dsh-skills-over-mcp/status";
		const CONFIG_PATH = "/api/dsh-skills-over-mcp/config";
		const ACT_PATH = "/api/dsh-skills-over-mcp/act";
		const LOG_PATH = "/api/dsh-skills-over-mcp/log";
		const CACHE_PATH = "/api/dsh-skills-over-mcp/cache";
		const SKILL_PATH = "/api/dsh-skills-over-mcp/skill";
		const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";
		const LINE = "1px solid color-mix(in srgb, currentColor 14%, transparent)";
		const BOX = {
			border: LINE,
			borderRadius: 8,
			padding: "10px 12px",
			background: "color-mix(in srgb, currentColor 3%, transparent)"
		};
		const fmtBytes = (n) => {
			if (!Number.isFinite(n) || n <= 0) return "0 B";
			if (n < 1024) return n + " B";
			if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
			return (n / 1024 / 1024).toFixed(1) + " MB";
		};
		const when = (iso) => {
			if (typeof iso !== "string" || iso === "") return "never";
			const ms = Date.now() - Date.parse(iso);
			if (!Number.isFinite(ms)) return "never";
			if (ms < 6e4) return "just now";
			if (ms < 36e5) return Math.round(ms / 6e4) + "m ago";
			if (ms < 864e5) return Math.round(ms / 36e5) + "h ago";
			return Math.round(ms / 864e5) + "d ago";
		};
		const Muted = (p) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
			style: { opacity: .62 },
			children: p.children
		});
		function Stat(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					...BOX,
					padding: "8px 10px",
					minWidth: 84
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					style: {
						fontSize: 20,
						fontVariantNumeric: "tabular-nums",
						lineHeight: 1.2
					},
					children: String(props.value)
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					style: { fontSize: 11 },
					children: props.label
				}) })]
			});
		}
		function FileTable(props) {
			const rows = props.files ?? [];
			if (rows.length === 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: "This skill publishes no file manifest." });
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: { marginTop: 6 },
				children: rows.map((f) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					key: f.uri,
					style: {
						display: "grid",
						gridTemplateColumns: "1fr 68px 84px",
						gap: 8,
						fontSize: 11.5,
						padding: "2px 0",
						borderTop: LINE
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							style: {
								fontFamily: MONO,
								minWidth: 0,
								overflow: "hidden",
								textOverflow: "ellipsis"
							},
							children: f.path
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: fmtBytes(f.size) }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							style: { fontFamily: MONO },
							children: f.digest
						}) })
					]
				}))
			});
		}
		/** A button that opens the body panel, and the panel when open. */
		function BodyToggle(props) {
			const { skill, t } = props;
			const [open, setOpen] = react.default.useState(false);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react.default.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: (e) => {
					e.stopPropagation();
					setOpen((v) => !v);
				},
				style: {
					fontSize: 11.5,
					padding: "2px 10px",
					cursor: "pointer"
				},
				children: t("viewBody")
			}), open ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: { flexBasis: "100%" },
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(BodyView, {
					name: skill.name,
					t
				})
			}) : null] });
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
			const [selected, setSelected] = react.default.useState();
			const [collapsed, setCollapsed] = react.default.useState(() => /* @__PURE__ */ new Set());
			const [state, setState] = react.default.useState({ loading: true });
			react.default.useEffect(() => {
				let live = true;
				setState({ loading: true });
				const query = selected === void 0 ? "" : `&file=${encodeURIComponent(selected)}`;
				fetch(`${SKILL_PATH}?name=${encodeURIComponent(name)}${query}`).then((r) => r.json()).then((data) => {
					if (live) setState({
						loading: false,
						data
					});
				}).catch((error) => {
					if (live) setState({
						loading: false,
						error: String(error)
					});
				});
				return () => {
					live = false;
				};
			}, [name, selected]);
			const data = state.data ?? {};
			const [allFiles, setAllFiles] = react.default.useState();
			react.default.useEffect(() => {
				if (Array.isArray(data.files) && allFiles === void 0) setAllFiles(data.files);
			}, [data.files, allFiles]);
			const tree = allFiles === void 0 ? void 0 : fileTree(allFiles, allFiles.find((u) => /\/SKILL\.md$/.test(u)) ?? allFiles[0], collapsed);
			if (state.loading === true) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: {
					fontSize: 11.5,
					opacity: .7
				},
				children: t("bodyLoading")
			});
			if (state.error !== void 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				style: { fontSize: 11.5 },
				children: state.error
			});
			if (data.ok !== true) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					fontSize: 11.5,
					color: "#d29922"
				},
				children: [
					t("bodyRefused"),
					": ",
					data.error
				]
			});
			const diff = typeof data.previous === "string" && selected === void 0 ? diffLines(data.previous, data.body) : void 0;
			const moved = diff === void 0 ? void 0 : diffSummary(diff);
			let shown = String(data.body ?? "");
			if (/\.json$/i.test(String(data.uri ?? ""))) try {
				shown = JSON.stringify(JSON.parse(shown), null, 2);
			} catch {}
			const lines = data.binary === true ? [] : shown.split("\n");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					display: "flex",
					gap: 10,
					marginTop: 6,
					alignItems: "flex-start",
					flexWrap: "wrap"
				},
				children: [Array.isArray(tree) && tree.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					style: {
						minWidth: 150,
						maxWidth: 210,
						maxHeight: 260,
						overflow: "auto",
						border: LINE,
						borderRadius: 6,
						padding: "4px 2px"
					},
					children: tree.map((row, i) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						onClick: () => {
							if (row.directory) setCollapsed((prev) => {
								const next = new Set(prev);
								if (next.has(row.path)) next.delete(row.path);
								else next.add(row.path);
								return next;
							});
							else setSelected(row.uri === allFiles?.[0] ? void 0 : row.uri);
						},
						style: {
							fontFamily: MONO,
							fontSize: 10.5,
							padding: "1px 6px 1px " + (6 + row.depth * 10) + "px",
							cursor: "pointer",
							opacity: row.directory ? .6 : 1,
							fontWeight: row.directory ? 600 : 400,
							background: row.uri !== void 0 && row.uri === (selected ?? allFiles?.[0]) ? "color-mix(in srgb, currentColor 12%, transparent)" : "transparent",
							borderRadius: 4,
							whiteSpace: "nowrap",
							overflow: "hidden",
							textOverflow: "ellipsis"
						},
						children: row.directory ? (collapsed.has(row.path) ? "▸ " : "▾ ") + row.label : row.label
					}, i))
				}) : null, /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					style: {
						flex: 1,
						minWidth: 260
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: {
								fontSize: 10.5,
								opacity: .6,
								marginBottom: 3,
								fontFamily: MONO,
								wordBreak: "break-all"
							},
							children: [
								String(data.uri ?? "").replace(/^skill:\/\//, ""),
								" · ",
								data.bytes,
								" B"
							]
						}),
						diff === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: {
								fontSize: 11,
								opacity: .75,
								marginBottom: 4
							},
							children: [
								t("bodyPrev"),
								": ",
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									style: { color: "#3fb950" },
									children: ["+", moved.added]
								}),
								" ",
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									style: { color: "#f85149" },
									children: ["−", moved.removed]
								})
							]
						}),
						diff === void 0 && selected === void 0 && data.previous === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							style: {
								fontSize: 11,
								opacity: .6,
								marginBottom: 4
							},
							children: t("bodyNoPrev")
						}) : null,
						data.binary === true ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: {
								fontSize: 11.5,
								opacity: .8
							},
							children: [
								t("bodyBinary"),
								" · ",
								data.bytes,
								" B"
							]
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							style: {
								maxHeight: 260,
								overflow: "auto",
								border: LINE,
								borderRadius: 6
							},
							children: (diff ?? lines.map((text) => ({
								kind: "same",
								text
							}))).map((l, i) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									display: "flex",
									background: l.kind === "added" ? "color-mix(in srgb, #3fb950 16%, transparent)" : l.kind === "removed" ? "color-mix(in srgb, #f85149 16%, transparent)" : "transparent"
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										fontFamily: MONO,
										fontSize: 10,
										opacity: .35,
										minWidth: 30,
										textAlign: "right",
										padding: "0 6px 0 0",
										userSelect: "none"
									},
									children: i + 1
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										fontFamily: MONO,
										fontSize: 10.5,
										whiteSpace: "pre-wrap",
										flex: 1,
										opacity: l.kind === "same" ? .8 : 1
									},
									children: (l.kind === "added" ? "+ " : l.kind === "removed" ? "− " : "") + l.text
								})]
							}, i))
						})
					]
				})]
			});
		}
		function SkillRow(props) {
			const { skill, onTest, busy, result, t, onExclude, onApprove, onRevoke, onFollow, onUnfollow, onReviewed } = props;
			const tt = t ?? ((key) => EN[key] ?? key);
			const [open, setOpen] = react.default.useState(false);
			const uses = skill.uses;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					borderTop: LINE,
					padding: "5px 0"
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					onClick: () => setOpen((v) => !v),
					style: {
						display: "grid",
						gridTemplateColumns: "1fr 46px 62px 54px 64px",
						gap: 8,
						fontSize: 12,
						cursor: "pointer",
						alignItems: "center"
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							style: {
								minWidth: 0,
								display: "flex",
								gap: 6,
								alignItems: "baseline"
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: { fontFamily: MONO },
									children: (open ? "▾ " : "▸ ") + skill.name
								}),
								skill.isNew === true ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										color: "#8ab4f8",
										fontSize: 11
									},
									children: "✦ " + tt("isNew")
								}) : null,
								skill.unreviewed === true && skill.isNew !== true ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										color: "#d29922",
										fontSize: 11
									},
									children: "◦ " + tt("unreviewed")
								}) : null,
								skill.pending === true ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										color: "#d29922",
										fontSize: 11
									},
									title: tt("pendingHint"),
									children: "⏸ " + tt("pending")
								}) : null,
								skill.userOnly === true ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										color: "#8ab4f8",
										fontSize: 11
									},
									title: tt("userOnlyHint"),
									children: "👤 " + tt("userOnly")
								}) : null,
								skill.changed === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										color: "#d29922",
										fontSize: 11
									},
									children: "● " + tt("changed")
								}),
								skill.declared !== void 0 && skill.declared !== skill.name ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: "← " + skill.declared }) : null
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: String(skill.files) }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: fmtBytes(skill.bytes) }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							title: tt("tokensHint"),
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: skill.tokens === void 0 ? "–" : String(skill.tokens) })
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: uses === void 0 ? "–" : String(uses.loads) })
					]
				}), open ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					style: { padding: "6px 0 8px 14px" },
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							style: {
								fontSize: 12,
								opacity: .85
							},
							children: skill.description
						}),
						skill.changed === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: {
								fontSize: 11,
								marginTop: 4
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: { color: "#d29922" },
								children: `● ${tt("changedAt")} ${when(skill.changed.at)}`
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: ` · ${skill.changed.previous.slice(0, 12)}… → ${skill.changed.current.slice(0, 12)}…` })]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: {
								fontSize: 11,
								marginTop: 4
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: "URI " }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
									style: { fontFamily: MONO },
									children: skill.uri
								}),
								uses === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: ` · ${uses.loads} load(s), ${uses.refusals} refused · last ${when(uses.lastLoadAt)}` })
							]
						}),
						skill.integrity === "sha256 manifest" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: { marginTop: 6 },
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								style: { fontSize: 11 },
								children: "Files"
							}) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FileTable, { files: skill.resourceFiles })]
						}) : null,
						Object.keys(skill.frontmatter ?? {}).length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: { marginTop: 6 },
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								style: { fontSize: 11 },
								children: "Front matter"
							}) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
								style: {
									fontFamily: MONO,
									fontSize: 11,
									display: "block",
									whiteSpace: "pre-wrap",
									opacity: .85
								},
								children: JSON.stringify(skill.frontmatter, null, 1)
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: {
								marginTop: 8,
								display: "flex",
								gap: 8,
								alignItems: "center"
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BodyToggle, {
									skill,
									t: tt
								}),
								skill.unreviewed === true ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									title: tt("markReadHint"),
									onClick: (e) => {
										e.stopPropagation();
										onReviewed(skill.name);
									},
									style: {
										fontSize: 11.5,
										padding: "2px 10px",
										cursor: "pointer"
									},
									children: tt("markRead")
								}) : null,
								skill.pending === true ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									title: tt("pendingHint"),
									onClick: (e) => {
										e.stopPropagation();
										onApprove(skill.name);
									},
									style: {
										fontSize: 11.5,
										padding: "2px 10px",
										cursor: "pointer"
									},
									children: tt("approve")
								}) : null,
								skill.pending !== true && skill.revision ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: (e) => {
										e.stopPropagation();
										onRevoke(skill.name);
									},
									style: {
										fontSize: 11.5,
										padding: "2px 10px",
										cursor: "pointer"
									},
									children: tt("revoke")
								}) : null,
								skill.revision && skill.following === true ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									title: tt("followingHint"),
									onClick: (e) => {
										e.stopPropagation();
										onUnfollow(skill.name);
									},
									style: {
										fontSize: 11.5,
										padding: "2px 10px",
										cursor: "pointer"
									},
									children: tt("unfollow")
								}) : skill.revision ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									title: tt("followingHint"),
									onClick: (e) => {
										e.stopPropagation();
										onFollow(skill.name);
									},
									style: {
										fontSize: 11.5,
										padding: "2px 10px",
										cursor: "pointer"
									},
									children: tt("follow")
								}) : null,
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									disabled: busy,
									onClick: (e) => {
										e.stopPropagation();
										onTest(skill.name);
									},
									style: {
										fontSize: 11.5,
										padding: "2px 10px",
										cursor: "pointer"
									},
									children: busy ? "Testing…" : "Load and verify"
								}),
								result === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										fontSize: 11.5,
										opacity: .85
									},
									children: result.ok === true ? `✓ verified ${result.contentBytes} bytes in ${result.ms} ms` + (result.path === void 0 ? "" : " · written to cache") : `✗ ${result.error ?? "refused"}`
								})
							]
						})
					]
				}) : null]
			});
		}
		function ServerCard(props) {
			const { server, onTest, busyName, results, exclude, confirming, onApproveAll, onConfirm } = props;
			const t = props.t ?? ((key) => EN[key] ?? key);
			const state = !server.enabled ? "off" : server.error !== void 0 ? "bad" : server.connected ? "ok" : "idle";
			const glyph = state === "ok" ? "●" : state === "bad" ? "✕" : state === "off" ? "○" : "…";
			const lat = server.latency;
			const chips = [
				server.enabled ? void 0 : "disabled",
				server.connected ? server.era : "not connected",
				server.skillsExtension === false ? "no skills extension" : void 0,
				server.directoryRead ? "directoryRead" : void 0,
				lat === void 0 ? void 0 : lat.ok === false ? t("probeFailed") : `${lat.ms}ms`
			].filter(Boolean);
			const loads = server.skills.reduce((n, s) => n + (s.uses?.loads ?? 0), 0);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					...BOX,
					marginTop: 10
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "flex",
							gap: 8,
							alignItems: "baseline",
							flexWrap: "wrap"
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: { fontSize: 13 },
								children: glyph
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
								style: {
									fontFamily: MONO,
									fontSize: 13
								},
								children: server.name
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: `${server.skills.length} skill(s) · ${loads} load(s) · ` + chips.join(" · ") }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => props.onPull(server.name),
								title: t("pullHint"),
								style: {
									fontSize: 10.5,
									padding: "1px 7px",
									cursor: "pointer"
								},
								children: props.pulling === server.name ? "…" : t("pullAll")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => props.onProbe(server.name),
								title: lat === void 0 ? "" : `${t("lastProbe")}: ${lat.at}`,
								style: {
									marginLeft: "auto",
									fontSize: 10.5,
									padding: "1px 7px",
									cursor: "pointer"
								},
								children: props.probing === server.name ? "…" : t("probe")
							})
						]
					}),
					(server.pending ?? 0) === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							marginTop: 8,
							padding: "6px 10px",
							borderTop: "1px solid color-mix(in srgb, #d29922 30%, transparent)",
							borderBottom: "1px solid color-mix(in srgb, #d29922 30%, transparent)",
							background: "color-mix(in srgb, #d29922 8%, transparent)",
							display: "flex",
							gap: 10,
							alignItems: "baseline",
							flexWrap: "wrap",
							fontSize: 11.5
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: { color: "#d29922" },
								children: "⏸ " + server.pending + " · " + t("pending")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: t("pendingAt") + " " + when(server.pendingAt) }),
							confirming === server.name ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								style: {
									display: "flex",
									gap: 6,
									alignItems: "center",
									marginLeft: "auto"
								},
								children: [
									t("approveAllConfirm") + " " + server.pending + t("approveAllCount"),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: t("pendingNote") }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => onApproveAll(server.name),
										style: {
											fontSize: 10.5,
											padding: "1px 8px",
											cursor: "pointer"
										},
										children: t("approve")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => onConfirm(void 0),
										style: {
											fontSize: 10.5,
											padding: "1px 8px",
											cursor: "pointer"
										},
										children: t("cancel")
									})
								]
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								title: t("approveAllHint"),
								onClick: () => onConfirm(server.name),
								style: {
									fontSize: 10.5,
									padding: "1px 8px",
									cursor: "pointer",
									marginLeft: "auto"
								},
								children: t("approveAll")
							})
						]
					}),
					server.error === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							fontSize: 11.5,
							marginTop: 4,
							opacity: .85
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: "Error: " }), server.error]
					}),
					server.skills.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: {
							fontSize: 12,
							marginTop: 6
						},
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: "No skills from this server." })
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: { marginTop: 6 },
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: {
								display: "grid",
								gridTemplateColumns: "1fr 46px 62px 54px 64px",
								gap: 8,
								fontSize: 11,
								opacity: .55,
								paddingBottom: 2
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "Skill" }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "Files" }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "Size" }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "Integrity" }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "Loaded" })
							]
						}), server.skills.map((s) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SkillRow, {
							key: s.uri ?? s.name,
							skill: s,
							t,
							onExclude: (name) => void exclude(name),
							onApprove: (name) => void approve(name),
							onRevoke: (name) => void revoke(name),
							onFollow: (name) => void decision("follow", name),
							onUnfollow: (name) => void decision("unfollow", name),
							onReviewed: (name) => void decision("reviewed", name),
							busy: busyName === s.name,
							result: results[s.name],
							onTest
						}))]
					})
				]
			});
		}
		const FIELD = {
			fontSize: 12,
			padding: "4px 8px",
			color: "inherit",
			background: "transparent",
			border: LINE,
			borderRadius: 6,
			fontFamily: "inherit",
			width: "100%",
			boxSizing: "border-box"
		};
		const label = (text, child, hint) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
			style: {
				display: "block",
				fontSize: 11,
				opacity: .75,
				marginBottom: 8
			},
			children: [
				text,
				child,
				hint === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					style: {
						fontSize: 10.5,
						opacity: .7,
						marginTop: 2
					},
					children: hint
				})
			]
		});
		const text = (value, onChange, placeholder, mono) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
			type: "text",
			value: value ?? "",
			placeholder,
			onChange: (e) => onChange(e.target.value),
			style: {
				...FIELD,
				marginTop: 3,
				fontFamily: mono === true ? MONO : "inherit"
			}
		});
		function ServerForm(props) {
			const { server, index, onChange, onRemove } = props;
			const t = props.t ?? ((key) => EN[key] ?? key);
			const set = (key, value) => onChange({
				...server,
				[key]: value
			});
			const mode = server.command !== void 0 && server.url === void 0 ? "command" : "url";
			const list = (v) => Array.isArray(v) ? v.join(", ") : "";
			const parseList = (v) => v.split(",").map((x) => x.trim()).filter((x) => x !== "");
			const headersText = server.headers === void 0 ? "" : JSON.stringify(server.headers, null, 1);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					...BOX,
					marginTop: 8,
					background: "transparent"
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: 8
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
							style: { fontSize: 12.5 },
							children: server.name === void 0 || server.name === "" ? `${t("serversSection")} ${index + 1}` : server.name
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => onRemove(index),
							style: {
								fontSize: 11,
								padding: "1px 8px",
								cursor: "pointer"
							},
							children: t("remove")
						})]
					}),
					label(t("nameField"), text(server.name, (v) => set("name", v), "magpie", true), t("nameHint")),
					label(t("via"), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
						value: mode,
						onChange: (e) => {
							if (e.target.value === "command") {
								const next = {
									...server,
									command: server.command ?? ""
								};
								delete next.url;
								onChange(next);
							} else {
								const next = {
									...server,
									url: server.url ?? ""
								};
								delete next.command;
								onChange(next);
							}
						},
						style: {
							...FIELD,
							marginTop: 3
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
							value: "url",
							children: "Streamable HTTP (url)"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
							value: "command",
							children: "stdio (command)"
						})]
					})),
					mode === "url" ? label(t("urlField"), text(server.url, (v) => set("url", v), "http://127.0.0.1:3425/mcp/magpie/hub", true)) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react.default.Fragment, { children: [
						label(t("commandField"), text(server.command, (v) => set("command", v), "npx", true)),
						label(t("argsField"), text(list(server.args), (v) => set("args", parseList(v)), "-y, @scope/server", true), t("argsHint")),
						label(t("envField"), text(list(server.env === void 0 ? [] : Object.entries(server.env).map(([k, v]) => `${k}=${v}`)), (v) => {
							const out = {};
							for (const pair of parseList(v)) {
								const at = pair.indexOf("=");
								if (at > 0) out[pair.slice(0, at)] = pair.slice(at + 1);
							}
							set("env", Object.keys(out).length === 0 ? void 0 : out);
						}, "TOKEN=abc, DEBUG=1", true), t("envHint"))
					] }),
					label(t("headersField"), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
						value: headersText,
						spellCheck: false,
						rows: 2,
						placeholder: "{\"Authorization\": \"Bearer …\"}",
						onChange: (e) => {
							const raw = e.target.value.trim();
							if (raw === "") return set("headers", void 0);
							try {
								set("headers", JSON.parse(raw));
							} catch {
								set("headersInvalid", true);
							}
						},
						style: {
							...FIELD,
							marginTop: 3,
							fontFamily: MONO,
							resize: "vertical"
						}
					}), server.headersInvalid === true ? t("headersBad") : t("headersHint")),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "grid",
							gridTemplateColumns: "1fr 1fr",
							gap: 8
						},
						children: [
							label(t("maxSkills"), text(server.maxSkills, (v) => set("maxSkills", v === "" ? void 0 : Number(v)), "100")),
							label(t("timeout"), text(server.timeoutMs, (v) => set("timeoutMs", v === "" ? void 0 : Number(v)), "30000")),
							label(t("include"), text(list(server.include), (v) => set("include", parseList(v)), "magpie-*, docs-*"), t("includeHint")),
							label(t("exclude"), text(list(server.exclude), (v) => set("exclude", parseList(v)), "internal-*"), t("excludeHint"))
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						style: {
							display: "flex",
							gap: 8,
							alignItems: "center",
							fontSize: 12,
							cursor: "pointer"
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: server.enabled !== false,
							onChange: (e) => set("enabled", e.target.checked)
						}), t("enabled")]
					})
				]
			});
		}
		/** Load one skill by URI, for a listing that omitted it. */
		function ByUri(props) {
			const t = props.t;
			const [uri, setUri] = react.default.useState("");
			const [busy, setBusy] = react.default.useState(false);
			const [result, setResult] = react.default.useState();
			const go = async () => {
				setBusy(true);
				setResult(void 0);
				try {
					const answer = await (await fetch(ACT_PATH, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({ uri: uri.trim() })
					})).json().catch(() => ({}));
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
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
				style: { marginTop: 10 },
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", {
						style: {
							cursor: "pointer",
							fontSize: 12.5
						},
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("byUri") })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: {
							fontSize: 11.5,
							opacity: .7,
							margin: "6px 0"
						},
						children: t("byUriHint")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "flex",
							gap: 8
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							type: "text",
							value: uri,
							placeholder: "skill://name/SKILL.md",
							onChange: (e) => setUri(e.target.value),
							style: {
								...FIELD,
								flex: 1,
								fontFamily: MONO
							}
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => void go(),
							disabled: busy || uri.trim() === "",
							style: {
								fontSize: 12,
								padding: "3px 12px",
								cursor: "pointer"
							},
							children: busy ? t("testing") : t("load")
						})]
					}),
					result === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: {
							fontSize: 11.5,
							marginTop: 6,
							opacity: .9
						},
						children: result.ok === true ? `✓ ${result.server} · ${result.name} · ${result.contentBytes} bytes` : `✗ ${result.error ?? "refused"}`
					})
				]
			});
		}
		/** A small segmented control: one bordered group, the active segment filled. */
		function Segmented(props) {
			const { value, options, onChange, label } = props;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					display: "inline-flex",
					alignItems: "center",
					gap: 6
				},
				children: [label === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: {
						fontSize: 10.5,
						opacity: .55
					},
					children: label
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					style: {
						display: "inline-flex",
						border: LINE,
						borderRadius: 6,
						overflow: "hidden",
						fontSize: 10.5
					},
					children: options.map(([id, text]) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => onChange(id),
						"aria-pressed": value === id,
						style: {
							border: "none",
							background: value === id ? "color-mix(in srgb, currentColor 16%, transparent)" : "transparent",
							color: "inherit",
							fontWeight: value === id ? 600 : 400,
							opacity: value === id ? 1 : .65,
							padding: "2px 9px",
							cursor: "pointer"
						},
						children: text
					}, id))
				})]
			});
		}
		function ConfigEditor(props) {
			const { config, onSaved } = props;
			const t = props.t ?? ((key) => EN[key] ?? key);
			const [servers, setServers] = react.default.useState(() => Array.isArray(config.servers) ? config.servers : []);
			const [flags, setFlags] = react.default.useState(() => ({
				namespace: config.namespace !== false,
				allowDynamic: config.allowDynamic === true,
				materialize: config.materialize !== false,
				verifyEveryLoad: config.verifyEveryLoad !== false
			}));
			const [openState, setOpenState] = react.default.useState(() => servers.length === 0);
			const [view, setView] = react.default.useState("form");
			const [canonical, setCanonical] = react.default.useState(false);
			const [codeText, setCodeText] = react.default.useState("");
			const [textError, setTextError] = react.default.useState();
			/** What the last successful parse would change, so nothing leaves silently. */
			const [summary, setSummary] = react.default.useState();
			const [busy, setBusy] = react.default.useState(false);
			const [error, setError] = react.default.useState();
			const [adv, setAdv] = react.default.useState(() => ({
				cacheDir: config.cacheDir ?? "",
				refreshSeconds: Math.round((config.refreshMs ?? 3e5) / 1e3),
				descriptionMaxChars: config.descriptionMaxChars ?? 1024,
				auditFile: config.auditFile ?? "",
				auditMaxEntries: config.auditMaxEntries ?? 500
			}));
			const [audit, setAudit] = react.default.useState(() => ({
				on: config.audit !== false,
				bodies: config.auditBodies === true
			}));
			const clean = (server) => {
				const out = {};
				for (const [key, value] of Object.entries(server)) {
					if (value === void 0 || value === "" || value === null) continue;
					if (key === "headersInvalid") continue;
					if (Array.isArray(value) && value.length === 0) continue;
					out[key] = value;
				}
				if (out.command !== void 0 && out.url === void 0) delete out.url;
				if (out.url !== void 0) delete out.command;
				return out;
			};
			const save = async () => {
				setBusy(true);
				setError(void 0);
				try {
					const response = await fetch(CONFIG_PATH, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({ config: {
							...config,
							servers: servers.map(clean),
							namespace: flags.namespace,
							allowDynamic: flags.allowDynamic,
							materialize: flags.materialize,
							verifyEveryLoad: flags.verifyEveryLoad,
							cacheDir: adv.cacheDir,
							refreshMs: Math.max(1, Number(adv.refreshSeconds) || 1) * 1e3,
							descriptionMaxChars: Math.max(1, Number(adv.descriptionMaxChars) || 1),
							audit: audit.on,
							auditBodies: audit.bodies,
							auditFile: adv.auditFile,
							auditMaxEntries: Math.max(1, Number(adv.auditMaxEntries) || 1)
						} })
					});
					const answer = await response.json().catch(() => ({}));
					if (!response.ok || answer.ok !== true) throw new Error(answer.error ?? "HTTP " + response.status);
					onSaved();
				} catch (e) {
					setError(e instanceof Error ? e.message : String(e));
				} finally {
					setBusy(false);
				}
			};
			const toggle = (key, title, hint) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
				style: {
					display: "flex",
					gap: 8,
					alignItems: "flex-start",
					marginTop: 6,
					cursor: "pointer"
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
					type: "checkbox",
					checked: flags[key],
					onChange: (e) => setFlags((p) => ({
						...p,
						[key]: e.target.checked
					}))
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
					style: { fontSize: 12 },
					children: [
						title,
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("br", {}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							style: { fontSize: 11 },
							children: hint
						}) })
					]
				})]
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
				style: {
					...BOX,
					marginTop: 10
				},
				open: openState,
				onToggle: (e) => setOpenState(e.currentTarget.open),
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("summary", {
						style: {
							cursor: "pointer",
							fontSize: 13
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("serversSection") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: `  ${servers.length}` })]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: {
							fontSize: 11.5,
							opacity: .7,
							margin: "6px 0"
						},
						children: t("serversIntro")
					}),
					(_) => null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "flex",
							gap: 12,
							alignItems: "center",
							marginTop: 8,
							flexWrap: "wrap"
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Segmented, {
								value: view,
								label: t("viewAs"),
								options: [["form", t("viewForm")], ["json", t("viewJson")]],
								onChange: (next) => {
									if (next === "json" && view === "form") {
										setCodeText(JSON.stringify(canonical ? toCanonical(servers) : servers, null, 2));
										setTextError(void 0);
										setSummary(void 0);
									}
									setView(next);
								}
							}),
							view === "json" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Segmented, {
								value: canonical ? "canonical" : "full",
								label: t("shape"),
								options: [["full", t("shapeFull")], ["canonical", t("shapeCanonical")]],
								onChange: (next) => {
									const isCanonical = next === "canonical";
									setCanonical(isCanonical);
									setCodeText(JSON.stringify(isCanonical ? toCanonical(servers) : servers, null, 2));
									setSummary(void 0);
								}
							}) : null,
							view === "json" && canonical ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: {
									fontSize: 10.5,
									opacity: .6,
									flexBasis: "100%"
								},
								children: t("canonicalNote")
							}) : null
						]
					}),
					view === "json" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: { marginTop: 6 },
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
								value: codeText,
								spellCheck: false,
								rows: 12,
								onChange: (e) => {
									setCodeText(e.target.value);
									const read = parseServersText(e.target.value);
									if (read.error !== void 0) {
										setTextError(read.error);
										return;
									}
									const merged = mergeRows(servers, read.servers);
									setServers(merged.servers);
									setTextError(void 0);
									setSummary(merged);
								},
								style: {
									...FIELD,
									width: "100%",
									fontFamily: MONO,
									fontSize: 11,
									resize: "vertical"
								}
							}),
							textError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								style: {
									fontSize: 11,
									color: "#f85149",
									marginTop: 3
								},
								children: textError
							}),
							summary === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									fontSize: 10.5,
									opacity: .7,
									marginTop: 3,
									display: "flex",
									gap: 8,
									flexWrap: "wrap"
								},
								children: [
									summary.added.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										style: { color: "#3fb950" },
										children: [
											t("sumAdded"),
											" ",
											summary.added.length
										]
									}) : null,
									summary.updated.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
										t("sumUpdated"),
										" ",
										summary.updated.length
									] }) : null,
									summary.keptPolicy.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										title: summary.keptPolicy.join(", "),
										children: [
											t("sumKept"),
											" ",
											summary.keptPolicy.length
										]
									}) : null,
									summary.removed.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										style: { color: "#f85149" },
										title: summary.removed.join(", "),
										children: [
											t("sumRemoved"),
											" ",
											summary.removed.length
										]
									}) : null
								]
							})
						]
					}) : servers.map((server, index) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ServerForm, {
						key: index,
						server,
						index,
						t,
						onChange: (next) => setServers((prev) => prev.map((s, i) => i === index ? next : s)),
						onRemove: (i) => setServers((prev) => prev.filter((_, j) => j !== i))
					})),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setServers((prev) => [...prev, {
							name: "",
							url: "",
							enabled: true
						}]),
						style: {
							marginTop: 8,
							fontSize: 12,
							padding: "3px 12px",
							cursor: "pointer"
						},
						children: t("addServer")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: { marginTop: 10 },
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
							style: { fontSize: 12.5 },
							children: t("behaviour")
						})
					}),
					toggle("verifyEveryLoad", t("verifyEveryLoad"), t("verifyEveryLoadHint")),
					toggle("namespace", t("namespaceOn"), t("namespaceHint")),
					toggle("materialize", t("materializeOn"), t("materializeHint")),
					toggle("allowDynamic", t("allowDynamicOn"), t("allowDynamicHint")),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
						style: { marginTop: 10 },
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", {
								style: {
									cursor: "pointer",
									fontSize: 12.5
								},
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("advanced") })
							}),
							label(t("cacheDir"), text(adv.cacheDir, (v) => setAdv((p) => ({
								...p,
								cacheDir: v
							})), "/path/to/cache", true), t("cacheDirHint")),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									display: "grid",
									gridTemplateColumns: "1fr 1fr",
									gap: 8
								},
								children: [label(t("refresh"), text(adv.refreshSeconds, (v) => setAdv((p) => ({
									...p,
									refreshSeconds: v
								})), "300"), t("refreshHint")), label(t("descriptionMax"), text(adv.descriptionMaxChars, (v) => setAdv((p) => ({
									...p,
									descriptionMaxChars: v
								})), "1024"), t("descriptionMaxHint"))]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								style: { marginTop: 10 },
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
									style: { fontSize: 12.5 },
									children: t("audit")
								})
							}),
							label(t("auditFile"), text(adv.auditFile, (v) => setAdv((p) => ({
								...p,
								auditFile: v
							})), "/path/to/audit.jsonl", true), t("auditFileHint")),
							label(t("auditMax"), text(adv.auditMaxEntries, (v) => setAdv((p) => ({
								...p,
								auditMaxEntries: v
							})), "500"), t("auditMaxHint")),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								style: {
									display: "flex",
									gap: 8,
									alignItems: "center",
									fontSize: 12,
									cursor: "pointer",
									marginTop: 6
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: audit.on,
									onChange: (e) => setAudit((p) => ({
										...p,
										on: e.target.checked
									}))
								}), t("audit")]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								style: {
									display: "flex",
									gap: 8,
									alignItems: "center",
									fontSize: 12,
									cursor: "pointer",
									marginTop: 4
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: audit.bodies,
									onChange: (e) => setAudit((p) => ({
										...p,
										bodies: e.target.checked
									}))
								}), t("auditBodies")]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								style: {
									fontSize: 10.5,
									opacity: .6,
									margin: "2px 0 0 21px"
								},
								children: t("auditBodiesHint")
							})
						]
					}),
					error === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: {
							fontSize: 12,
							opacity: .85
						},
						children: error
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: {
							position: "sticky",
							bottom: 0,
							marginTop: 12,
							padding: "8px 0 6px",
							background: "color-mix(in srgb, currentColor 5%, transparent)",
							borderTop: LINE
						},
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => void save(),
							disabled: busy,
							style: {
								fontSize: 12,
								padding: "4px 14px",
								cursor: "pointer"
							},
							children: busy ? t("saving") : t("save")
						})
					})
				]
			});
		}
		/** What the cache holds, and a way to take it back. */
		function CacheSection(props) {
			const t = props.t;
			const [state, setState] = react.default.useState({ loading: true });
			const [busy, setBusy] = react.default.useState();
			const load = react.default.useCallback(async () => {
				setState((p) => ({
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
			react.default.useEffect(() => {
				load();
			}, [load]);
			const remove = async (entry) => {
				setBusy(entry === void 0 ? "*" : `${entry.server}/${entry.skill}`);
				try {
					const query = entry === void 0 ? "" : `?server=${encodeURIComponent(entry.server)}&skill=${encodeURIComponent(entry.skill)}`;
					const answer = await (await fetch(CACHE_PATH + query, { method: "DELETE" })).json().catch(() => ({}));
					if (answer.cache !== void 0) setState({
						loading: false,
						data: answer.cache
					});
					else load();
					props.onChanged?.();
				} finally {
					setBusy(void 0);
				}
			};
			const totals = state.data?.totals;
			const entries = state.data?.entries ?? [];
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
				style: {
					...BOX,
					marginTop: 10
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("summary", {
						style: {
							cursor: "pointer",
							fontSize: 13
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("cacheTitle") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: totals === void 0 ? "" : `  ${totals.skills} · ${fmtBytes(totals.bytes)}` })]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: {
							fontSize: 11.5,
							opacity: .7,
							margin: "6px 0"
						},
						children: t("cacheHint")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: {
							fontSize: 10.5,
							opacity: .55,
							fontFamily: MONO,
							marginBottom: 6,
							wordBreak: "break-all"
						},
						children: state.data?.root ?? ""
					}),
					entries.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: { fontSize: 12 },
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: state.loading === true ? t("loading") : t("cacheEmpty") })
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: {
								display: "grid",
								gridTemplateColumns: "1fr 46px 64px 1fr 58px",
								gap: 8,
								fontSize: 11,
								opacity: .55,
								paddingBottom: 2
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("skillCol") }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("filesCol") }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("sizeCol") }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("writtenCol") }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {})
							]
						}),
						entries.map((entry, i) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							key: `${entry.server}/${entry.skill}`,
							style: {
								display: "grid",
								gridTemplateColumns: "1fr 46px 64px 1fr 58px",
								gap: 8,
								fontSize: 11.5,
								padding: "4px 0",
								alignItems: "center",
								borderTop: i === 0 ? "none" : "1px solid color-mix(in srgb, currentColor 8%, transparent)"
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										fontFamily: MONO,
										overflow: "hidden",
										textOverflow: "ellipsis"
									},
									children: `${entry.server}/${entry.skill}`
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										fontVariantNumeric: "tabular-nums",
										opacity: .8
									},
									children: entry.files
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										fontVariantNumeric: "tabular-nums",
										opacity: .8
									},
									children: fmtBytes(entry.bytes)
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: { opacity: .6 },
									children: when(entry.updatedAt)
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void remove(entry),
									style: {
										fontSize: 10.5,
										padding: "1px 7px",
										cursor: "pointer"
									},
									children: busy === `${entry.server}/${entry.skill}` ? "…" : t("remove")
								})
							]
						})),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => void remove(void 0),
							style: {
								marginTop: 8,
								fontSize: 11.5,
								padding: "3px 12px",
								cursor: "pointer"
							},
							children: busy === "*" ? "…" : t("cacheClearAll")
						})
					] })
				]
			});
		}
		/** The audit trail: what was called, what came back, how long it took. */
		function LogSection(props) {
			const t = props.t;
			const [state, setState] = react.default.useState({ loading: true });
			const [kind, setKind] = react.default.useState("");
			const [level, setLevel] = react.default.useState("");
			const load = react.default.useCallback(async () => {
				setState((p) => ({
					...p,
					loading: true
				}));
				try {
					const query = new URLSearchParams();
					query.set("limit", "200");
					if (kind !== "") query.set("kind", kind);
					if (level !== "") query.set("level", level);
					const data = await (await fetch(`${LOG_PATH}?${query}`)).json();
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
			react.default.useEffect(() => {
				load();
			}, [load]);
			const clear = async () => {
				await fetch(LOG_PATH, { method: "DELETE" });
				load();
			};
			const records = state.data?.records ?? [];
			const size = state.data?.size;
			const kinds = [
				"connect",
				"discover",
				"initialize",
				"list",
				"get",
				"read",
				"verify",
				"materialize",
				"config",
				"error"
			];
			const tone = (r) => r.level === "error" ? 1 : r.level === "warn" ? .85 : .62;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
				style: {
					...BOX,
					marginTop: 10
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("summary", {
						style: {
							cursor: "pointer",
							fontSize: 13
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("audit") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Muted, { children: [`  ${size === void 0 ? "" : `${size.held}/${size.max}`}`, size?.file === void 0 ? "" : `  ·  ${size.file}`] })]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: {
							fontSize: 11.5,
							opacity: .7,
							margin: "6px 0"
						},
						children: t("auditHint")
					}),
					size?.fileError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: {
							fontSize: 11.5,
							margin: "2px 0"
						},
						children: `⚠ ${t("auditFileError")}: ${size.fileError}`
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "flex",
							gap: 6,
							flexWrap: "wrap",
							alignItems: "center",
							marginBottom: 8
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
								value: kind,
								onChange: (e) => setKind(e.target.value),
								style: {
									...FIELD,
									width: "auto"
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: "",
									children: t("allKinds")
								}), kinds.map((k) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									key: k,
									value: k,
									children: k
								}))]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
								value: level,
								onChange: (e) => setLevel(e.target.value),
								style: {
									...FIELD,
									width: "auto"
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "",
										children: t("allLevels")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "warn",
										children: "warn+"
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "error",
										children: "error"
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void load(),
								style: {
									fontSize: 11.5,
									padding: "3px 10px",
									cursor: "pointer"
								},
								children: state.loading === true ? t("loading") : t("refreshNow")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void clear(),
								style: {
									fontSize: 11.5,
									padding: "3px 10px",
									cursor: "pointer"
								},
								children: t("auditClear")
							})
						]
					}),
					records.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: { fontSize: 12 },
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: t("auditEmpty") })
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: {
							maxHeight: 320,
							overflowY: "auto"
						},
						children: records.map((r, i) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							key: `${r.at}-${i}`,
							style: {
								display: "grid",
								gridTemplateColumns: "54px 74px 90px 1fr 42px",
								gap: 8,
								fontSize: 11,
								padding: "3px 0",
								borderTop: i === 0 ? "none" : "1px solid color-mix(in srgb, currentColor 8%, transparent)",
								opacity: tone(r)
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: { fontVariantNumeric: "tabular-nums" },
									children: r.at.slice(11, 19)
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: r.kind }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										fontFamily: MONO,
										overflow: "hidden",
										textOverflow: "ellipsis"
									},
									children: r.server ?? "—"
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									title: r.detail ?? "",
									children: r.detail ?? ""
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: {
										textAlign: "right",
										fontVariantNumeric: "tabular-nums"
									},
									children: r.ms === void 0 ? "" : `${r.ms}ms`
								})
							]
						}))
					})
				]
			});
		}
		/**
		* Keep a render error inside this section.
		*
		* A plugin that throws while rendering takes the whole settings page with
		* it — the user sees white and has nothing to report. Catching here turns
		* that into a message they can read back, and the rest of the page still
		* works.
		*/
		var Boundary = class extends react.default.Component {
			constructor(props) {
				super(props);
				this.state = { error: void 0 };
			}
			static getDerivedStateFromError(error) {
				return { error };
			}
			render() {
				if (this.state.error === void 0) return this.props.children;
				const detail = this.state.error instanceof Error ? this.state.error.message : String(this.state.error);
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					style: {
						...BOX,
						borderColor: "color-mix(in srgb, #f85149 45%, transparent)"
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
							style: { fontSize: 13 },
							children: this.props.title ?? "MCP skills"
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							style: {
								fontSize: 12,
								marginTop: 6,
								opacity: .9
							},
							children: detail
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => this.setState({ error: void 0 }),
							style: {
								marginTop: 8,
								fontSize: 11.5,
								padding: "2px 10px",
								cursor: "pointer"
							},
							children: this.props.retryLabel ?? "Retry"
						})
					]
				});
			}
		};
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
			const { tab, onChange, t, counts } = props;
			const tabs = [
				[
					"skills",
					t("tabSkills"),
					counts.skills
				],
				[
					"config",
					t("tabConfig"),
					void 0
				],
				[
					"diagnostics",
					t("tabDiagnostics"),
					counts.diagnostics
				]
			];
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				role: "tablist",
				style: {
					display: "flex",
					gap: 2,
					borderBottom: LINE,
					marginBottom: 10
				},
				children: tabs.map(([id, label, count]) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
					key: id,
					type: "button",
					role: "tab",
					"aria-selected": tab === id,
					onClick: () => onChange(id),
					style: {
						display: "flex",
						gap: 6,
						alignItems: "baseline",
						background: "transparent",
						border: "none",
						borderBottom: tab === id ? "2px solid currentColor" : "2px solid transparent",
						marginBottom: -1,
						color: "inherit",
						cursor: "pointer",
						padding: "5px 10px 4px",
						fontSize: 12.5,
						fontWeight: tab === id ? 600 : 400,
						opacity: tab === id ? 1 : .62
					},
					children: [label, count === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						style: { fontSize: 10.5 },
						children: String(count)
					}) })]
				}))
			});
		}
		function Panel(props) {
			const t = props.t ?? ((key) => EN[key] ?? key);
			const [state, setState] = react.default.useState({ loading: true });
			const [busyName, setBusyName] = react.default.useState();
			const [results, setResults] = react.default.useState({});
			const [probing, setProbing] = react.default.useState();
			const [confirming, setConfirming] = react.default.useState();
			const [tab, setTab] = react.default.useState("skills");
			const load = react.default.useCallback(async () => {
				setState((prev) => ({
					...prev,
					loading: true,
					error: void 0
				}));
				try {
					const [statusRes, configRes] = await Promise.all([fetch(STATUS_PATH, { headers: { accept: "application/json" } }), fetch(CONFIG_PATH, { headers: { accept: "application/json" } })]);
					if (!statusRes.ok) throw new Error("HTTP " + statusRes.status);
					setState({
						loading: false,
						data: await statusRes.json(),
						config: configRes.ok ? await configRes.json() : void 0
					});
				} catch (error) {
					setState({
						loading: false,
						error: error instanceof Error ? error.message : String(error)
					});
				}
			}, []);
			const act = react.default.useCallback(async (action, name) => {
				if (name !== void 0) setBusyName(name);
				try {
					const answer = await (await fetch(ACT_PATH, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({
							action,
							name
						})
					})).json().catch(() => ({}));
					if (name !== void 0) setResults((prev) => ({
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
					if (answer.status !== void 0) setState((prev) => ({
						...prev,
						data: answer.status
					}));
					else load();
				} finally {
					setBusyName(void 0);
				}
			}, [load]);
			const [pulling, setPulling] = react.default.useState();
			const pull = react.default.useCallback(async (name) => {
				setPulling(name ?? "*");
				try {
					const answer = await (await fetch(ACT_PATH, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify(name === void 0 ? { action: "pull" } : {
							action: "pull",
							name
						})
					})).json().catch(() => ({}));
					if (answer.status !== void 0) setState((prev) => ({
						...prev,
						data: answer.status
					}));
				} finally {
					setPulling(void 0);
				}
			}, []);
			const decision = react.default.useCallback(async (action, name, server) => {
				try {
					const answer = await (await fetch(ACT_PATH, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({
							action,
							name,
							server
						})
					})).json().catch(() => ({}));
					if (answer.status !== void 0) setState((prev) => ({
						...prev,
						data: answer.status
					}));
				} finally {
					load();
				}
			}, [load]);
			const markAllRead = () => void decision("reviewed-all");
			const approveAll = (server) => {
				setConfirming(void 0);
				decision("approve-all", void 0, server);
			};
			const exclude = react.default.useCallback(async (name) => {
				try {
					const answer = await (await fetch(ACT_PATH, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({
							action: "exclude",
							name
						})
					})).json().catch(() => ({}));
					if (answer.status !== void 0) setState((prev) => ({
						...prev,
						data: answer.status,
						config: answer.config ?? prev.config
					}));
				} finally {
					load();
				}
			}, [load]);
			const probe = react.default.useCallback(async (name) => {
				setProbing(name);
				try {
					const answer = await (await fetch(ACT_PATH, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({
							action: "probe",
							name
						})
					})).json().catch(() => ({}));
					if (answer.status !== void 0) setState((prev) => ({
						...prev,
						data: answer.status
					}));
				} finally {
					setProbing(void 0);
				}
			}, []);
			react.default.useEffect(() => {
				load();
			}, [load]);
			const data = state.data;
			const totals = data?.totals;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				style: {
					display: "block",
					fontSize: 13,
					lineHeight: 1.5
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "flex",
							alignItems: "center",
							gap: 10,
							marginBottom: 8,
							flexWrap: "wrap"
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
								style: { fontSize: 14 },
								children: t("title")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								disabled: state.loading === true,
								onClick: () => void load(),
								title: t("refreshHint"),
								style: {
									fontSize: 12,
									padding: "2px 10px",
									cursor: "pointer"
								},
								children: state.loading === true ? t("loading") : t("refreshNow")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void act("refresh"),
								title: t("rereadHint"),
								style: {
									fontSize: 12,
									padding: "2px 10px",
									cursor: "pointer"
								},
								children: t("reread")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void pull(),
								disabled: pulling !== void 0,
								title: t("pullHint"),
								style: {
									fontSize: 12,
									padding: "2px 10px",
									cursor: "pointer"
								},
								children: pulling === void 0 ? t("pullAll") : t("pulling")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: { fontSize: 11 },
								children: data === void 0 ? "" : t("updated") + " " + when(data.updatedAt)
							}) })
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TabBar, {
						tab,
						onChange: setTab,
						t,
						counts: {
							skills: totals === void 0 ? void 0 : totals.skills,
							diagnostics: data?.audit === void 0 ? void 0 : data.audit.held
						}
					}),
					state.error === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: { fontSize: 12 },
						children: "Could not read the status: " + state.error
					}),
					tab !== "skills" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: {
							fontSize: 12,
							opacity: .72,
							margin: "0 0 8px"
						},
						children: t("intro")
					}),
					tab !== "skills" || data?.catalogBudget === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							...BOX,
							marginBottom: 8,
							display: "flex",
							gap: 14,
							flexWrap: "wrap",
							fontSize: 11.5
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
								`${t("budget")}: `,
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: `~${data.catalogBudget.tokens}` }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: " tokens" })
							] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: `${t("budgetUnused")} ${data.catalogBudget.unused}` }),
							data.catalogBudget.changed === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: { color: "#d29922" },
								children: `${t("budgetChanged")} ${data.catalogBudget.changed}`
							})
						]
					}),
					tab !== "skills" || totals === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							display: "flex",
							gap: 8,
							flexWrap: "wrap",
							marginBottom: 4
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Stat, {
								value: totals.enabled + "/" + totals.servers,
								label: t("serversOn")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Stat, {
								value: totals.skills,
								label: t("skills")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Stat, {
								value: totals.files,
								label: t("files")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Stat, {
								value: fmtBytes(totals.bytes),
								label: t("published")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Stat, {
								value: totals.loads ?? 0,
								label: t("loads")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Stat, {
								value: totals.refusals ?? 0,
								label: t("refused")
							})
						]
					}),
					tab !== "skills" || data === void 0 || (data.catalogBudget?.unreviewed ?? 0) + (data.catalogBudget?.new ?? 0) === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							...BOX,
							marginBottom: 8,
							display: "flex",
							gap: 10,
							alignItems: "baseline",
							flexWrap: "wrap",
							fontSize: 11.5,
							borderColor: "color-mix(in srgb, #d29922 35%, transparent)"
						},
						children: [
							(data.catalogBudget?.unreviewed ?? 0) > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: { color: "#d29922" },
								children: "◦ " + data.catalogBudget.unreviewed + " · " + t("reviewBanner")
							}) : null,
							(data.catalogBudget?.new ?? 0) > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: { color: "#8ab4f8" },
								children: "✦ " + data.catalogBudget.new + " · " + t("newBanner")
							}) : null,
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: t("markReadHint") }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: markAllRead,
								style: {
									marginLeft: "auto",
									fontSize: 10.5,
									padding: "1px 8px",
									cursor: "pointer"
								},
								children: t("markReadAll")
							})
						]
					}),
					tab !== "skills" || data === void 0 ? null : data.servers.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: {
							...BOX,
							marginTop: 6
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								style: { fontSize: 13 },
								children: t("noServers")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: {
									fontSize: 12,
									opacity: .75,
									margin: "4px 0 0"
								},
								children: t("noServersHint")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setTab("config"),
								style: {
									marginTop: 8,
									fontSize: 12,
									padding: "3px 12px",
									cursor: "pointer"
								},
								children: t("noServersCta")
							})
						]
					}) : data.servers.map((server) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ServerCard, {
						key: server.name,
						server,
						onTest: (name) => void act("verify", name),
						onProbe: (name) => void probe(name),
						onPull: (name) => void pull(name),
						exclude,
						confirming,
						onConfirm: setConfirming,
						onApproveAll: approveAll,
						pulling,
						probing,
						busyName,
						results,
						t
					})),
					tab !== "config" ? null : state.config === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: {
							...BOX,
							fontSize: 12
						},
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Muted, { children: t("loading") })
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConfigEditor, {
						config: state.config,
						onSaved: () => void load(),
						t
					}),
					tab === "diagnostics" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(LogSection, { t }) : null,
					tab === "diagnostics" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CacheSection, {
						t,
						onChanged: () => void load()
					}) : null,
					tab === "skills" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ByUri, { t }) : null
				]
			});
		}
		const inject = ["slots", "locale"];
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register(NS, DICT), "dsh-skills-over-mcp: dictionaries");
			const t = ctx.locale.bind(NS);
			const Bound = () => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Boundary, {
				title: t("title"),
				retryLabel: t("refreshNow"),
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Panel, { t })
			});
			ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: NS,
				order: 5,
				label: () => t("title"),
				locale: NS
			}, Bound));
		}
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
