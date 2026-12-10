# 工具链

这个文件记录**依据**，不是偏好。结论都来自读真实插件的仓库。

## 同生态里做得最成熟的几个

| 项目 | 宿主半边 | 浏览器半边 | 测试 |
| --- | --- | --- | --- |
| `PeterBon/dsh-hooks` | `tsc` → `lib/*.js` | **`tsdown`** → `lib/client.js`（CJS 闭包工厂） | vitest |
| `xarleyn/dsh-plugins` | nx 多包 + tsdown | 同左 | vitest + `node --test` |
| `439436269-ctrl/dsh-automations` | 无构建，纯 JS | 无构建 | `node test/selftest.mjs` |
| **本插件** | 无构建，纯 JS | 无构建，`h()` 调用 | `node --test` |

`dsh-hooks` 是最相关的先例：它也是「宿主 + 浏览器半边」的双面插件，浏览器半边是**单文件 IIFE**，通过 `window.__ModuleLoader__.load({ id, factory })` 注册，React 作为 external 由宿主注入。

## 浏览器半边应该怎么打包（可直接照做的配方）

`dsh-hooks` 的 `tsdown.config.ts` 里这一段是关键：

```ts
export default defineConfig({
  entry: { client: 'src/client/index.tsx' },
  outDir: 'lib',
  format: 'cjs',
  platform: 'browser',
  external: ['react', 'react/jsx-runtime', 'react-dom/client'],
  outputOptions: {
    entryFileNames: 'client.js',
    banner: `window.__ModuleLoader__.load({ id: "dsh-skills-over-mcp", factory: (require) => {`,
    footer: 'return module.exports; } });',
    intro: 'var module = { exports: {} }; var exports = module.exports;',
  },
})
```

三个要点：

1. **tsdown 就是 rolldown**（tsdown 是 rolldown 的上层封装），所以引入它就是引入 rolldown。
2. **`format: 'cjs'`**，因为宿主的 module loader 期待一个 `factory(require)`，而 `require` 由 shell 注入。
3. **React 必须是 external**，否则会和宿主的 React 变成两份实例，hooks 立刻报错。

## 已引入（2.0.0）

浏览器半边现在是 `src/client/index.jsx`，由 **tsdown（rolldown）** 打成 `lib/client.js`：

- `package.json` 的 `exports["./client"]` 指向 `lib/client.js`
- `files` 里包含 `lib`（本地是 link 安装，产物必须存在于工作区）
- `npm run build` = `tsdown`，`prepare` 也在装依赖时跑
- CI 顺序：**build → typecheck → node 测试 → 渲染测试**

JSX 用 automatic 运行时（`react/jsx-runtime`），所以它和 `react` 一样必须是 external——宿主的模块表里这两项都是 seed entry。渲染测试的 harness 也照此提供，否则会立刻以 `unexpected require: react/jsx-runtime` 失败。

### 迁移怎么做的

不是手抄 2000 行。`scripts/to-jsx.mjs` 用 Babel 做**一次性**转换，规则极简：

```
h(Tag, props, ...children)  →  <Tag {...props}>children</Tag>
```

props **整体保留为 spread**（`{...{...BOX, marginTop: 10}}`），因为那正是调用时的语义——不重写成属性、不重排、不美化。唯一需要自底向上遍历的原因：`.map()` 回调里的 `h()` 不是父调用的直接子节点，先序 + skip 会漏掉它们（第一次只转了 18 个，改成后序才转完 206 个）。

转换脚本运行一次、结果进 git，所以之后的改动是普通的 JSX 编辑，不需要再生成。

## 迁移之前的情况（历史）

三个条件缺一不可，目前只满足两个半：

- ✅ 打包配方明确（上面）
- ✅ 有 CI 能把构建产物和源对账（`client.js` 里的 id 必须等于包名，已有守卫）
- ❌ **没有一个可信的渲染验证手段**：本插件没有浏览器测试环境，我试过用无头 Chrome 加载 `client.js` 做渲染验证，但它对任何版本都崩，不可信。把 2000 行 `h()` 机械改写为 JSX 之后，如果哪里错了，代价是设置页白屏——这正是之前出过的问题。

所以顺序是：**先有渲染验证，再上 JSX + tsdown**。渲染验证的最小可行方案是用 vitest + jsdom 挂载组件、断言关键文案与交互（dsh-hooks 用的是 vitest，但没有 jsdom 组件测试；这块得自己补）。

## 现在做了什么

- **`tsc --checkJs`（零错误）** 覆盖三个宿主文件：`index.js`、`mcp.js`、`audit.js`。它立刻抓到两个真 bug：
  - `timeoutMs` 被放在 `Client` 构造选项里，而 SDK 的 timeout 是**每次请求**的选项——所以每个服务器的超时设置其实一直没生效。
  - `candidateOf` 返回的对象字面量里 `tokens` 写了两次，后一个静默覆盖前一个。
  - 另外它暴露了 `readConfig` 的 JSDoc 声称配置只有 3 个字段（实际 16 个），已改为 `ResolvedSettings` 单一声明。
- 浏览器半边**暂不纳入 checkJs**：它的类型噪音来自 React 的 `createElement` 重载，而这块会在 JSX 迁移时自然消失。写清楚比假装通过好。

## 测试工具链的选择

`node --test` 保留，不换 vitest：

- 97 项在 ~0.5 秒内跑完，无需任何依赖
- `--experimental-test-coverage` 已经够用（当前行覆盖 ~90%）
- vitest 的价值主要在浏览器/组件测试，而那正是我们**缺**的部分——所以引入 vitest 的时机是补组件测试时，不是现在

一个例外值得记下：`dsh-hooks` 用 vitest 是因为它要测 React 组件（`@tsdown/css`、`@types/react` 都在它的 devDeps 里），与「测试框架偏好」无关。

## 命令

```bash
npm test          # node --test，97 项
npm run typecheck # tsc --checkJs，三个宿主文件，零错误
npm run check     # typecheck + test（提交前跑这个）
```
