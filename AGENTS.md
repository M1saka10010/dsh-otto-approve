# AGENTS.md

本仓库是 `@deepseek-ai/dsh-experimental-auto-review` 的**薄封装副本**：上游行为是权威，本地只允许"贴片式"小改动，并且必须能跟着官方代码实时同步。任何让本地代码与上游结构分叉的改动都要先在这里登记理由。

## 上游锚点（唯一事实来源）

| 项 | 值 |
|---|---|
| 上游包 | `@deepseek-ai/dsh-experimental-auto-review` |
| 上游版本 | `0.2.2-rc.5`（必须与本机 dsh 安装版本一致，见下） |
| 上游源码 | `packages/experimental/auto-review/src/index.ts`（803 行）+ `src/locales.ts`（69 行） |
| 仓库 | <https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/experimental/auto-review> |

本机权威副本优先读**已安装**的包，而不是 master：安装版与运行中的 API 完全对齐，master 可能已经漂移。原生工具无法读取 `app.asar`，必须用 Host 的文件读取工具（`read`/`glob`），不要用 `cat`、`node`、`rg`。先由运行环境解析 `$env:DSH_INSTALL_DIR`，不要写死用户目录；Desktop 的典型位置为：

```
${env:DSH_INSTALL_DIR}\..\dsh-experimental-auto-review\src\index.ts
```

安装版本以该包 `package.json` 的 `version` 为准；`engines.dsh` 必须覆盖它。

## 同步规则

1. **上游优先**：改行为前先读安装版 `src/index.ts` 的对应函数。本地函数名、参数、错误信息、控制流尽量与上游逐字一致，方便逐段比对。
2. **本地差异局部化**：每处偏离上游的地方写一行 `// LOCAL: <原因>` 注释。同步时只重放这些 `LOCAL` 块，其余代码强制与上游一致。
3. **不引入运行时 import**：`lib/` 下不得 `import` 任何 `@deepseek-ai/*` 或第三方包。profile 插件只解析自身文件与 Node 内置模块；缺什么就在 `lib/dsh-compat.js` 里按上游语义复刻，并注明上游文件与版本。
4. **保持函数式插件形态**：只 `export const name` / `export const inject` / `export function apply`（外加为测试导出的纯函数），不得出现 default export，否则 Loader 会丢弃命名导出。
5. **生命周期不可拆分**：`apply()` 里的「pre-execute 监听器 + `permissionPresets.registerAuto` 贡献 + 卸载迁移」是一件事，删任何一块都会留下不可达的闸门或悬空的 `auto` 会话。
6. **不加无上游依据的抽象**：不为了"以后可能要用"配置化、不改目录结构。除已登记的本地扩展外不新增文件；当前例外是 `lib/review-route.js`（差异 8）与 `lib/client.js`（差异 10），新增前必须在差异清单里先占一行。
7. **界面走命令桥**：profile 插件无法自带生成的 Remote 命名空间，界面对主机的读写只能经 `/otto` 命令（`ctx.remote.commands.execute`）。命令按会话寻址，而插件页是全局页面，所以页面先用 `ctx.remote.session.list({})` 取最近活动的普通会话作为写入目标，并在页脚标出它。`lib/client.js` 与 `lib/review-route.js` 之间的契约就是 `/otto json` 的输出字段与 `/otto apply` 的参数文法，改任一侧必须同改另一侧并补 `.dev/check.mjs`。

## 升级 dsh 后的同步流程

1. 读安装版 `package.json` 的 `version`，与本仓库 `package.json` 的 `engines.dsh`、`README` 中的来源版本比对。
2. 读安装版 `src/index.ts`、`src/locales.ts`，与 `lib/index.js`、`lib/locales.js` 逐函数对照（重点：`snapshotReview`、`parseReviewDecision`、`readDecision`、`classifyRisk`、`apply`）。
3. 上游有行为变化时，只重放变化点；`LOCAL` 块原样保留。
4. 上游新增服务依赖时，同步 `inject` 数组。
5. 上游若改用了新的 `@deepseek-ai/*` helper，在 `lib/dsh-compat.js` 里补对应实现并写明上游出处与版本。
6. 更新本文件「上游锚点」与「本地差异清单」，再跑 `node .dev/check.mjs`。

对照上游也可以用稀疏克隆，避免整仓下载：

```powershell
git init .tmp-src; git -C .tmp-src remote add origin https://github.com/deepseek-ai/deepseek-harness.git
git -C .tmp-src sparse-checkout init --cone
git -C .tmp-src sparse-checkout set packages/experimental/auto-review
git -C .tmp-src fetch --depth 1 origin master; git -C .tmp-src checkout -q FETCH_HEAD
```

用完删除 `.tmp-src`（已在 `.gitignore` 中忽略）。

## 当前本地差异清单

| # | 差异 | 位置 | 原因 | 可否放弃 |
|---|---|---|---|---|
| 1 | TypeScript → 纯 ESM JavaScript | `lib/*.js` | profile 插件没有构建步骤 | 否 |
| 2 | 上游 5 个 helper 本地复刻 | `lib/dsh-compat.js` | 无法 import `@deepseek-ai/*` | 否，除非官方提供注入入口 |
| 3 | 根上下文存活判断 `ctx.root.fiber.state === 2` | `apply()` 卸载分支 | 上游用 `Context.root` 符号 + `FiberState` 枚举 | 否 |
| 4 | 省略 `purpose: 'auto-review'` | `classifyRisk` | 该标识声明在原包的 `LlmRequestPurposeMap` | 是，若上游导出该常量 |
| 5 | 改名：`otto-approve` / `OTTO_APPROVE_*` / `Otto approve` | `lib/index.js`、`lib/locales.js`、`locale/` | 与官方包共存时区分身份 | 否 |
| 6 | 原创盾牌/勾选图标与无文字详情插图 | `icon.svg`、`docs/preview.svg` | 不复用官方美术资源，发布资源可再分发 | 否，除非换成另一套有明确授权的正式设计 |
| 7 | 无工作区 testkit 测试 | `.dev/check.mjs` | 上游 `tests/` 依赖 `@deepseek-ai/dsh-*-testkit` | 否 |
| 8 | `/otto model` / `/otto effort` / `/otto reset` 与审查路由配置 | `lib/review-route.js`；`classifyRisk` 只多一行 `...route.options(snapshot)` | 上游固定用当前会话的 provider/model，无法给审查另选模型 | 否，这是本副本的功能 |
| 9 | 卸载迁移多一条 `ctx.fiber.uid === null` | `apply()` 卸载分支 | `/otto` 把选择写回 profile 会触发插件重载，只看根 fiber 是否存活会把在用会话从 `auto` 迁走 | 否，除非放弃 `/otto` 的持久化 |
| 10 | 浏览器半身：插件详情页里的下拉（`dsh.client`、`./client` 导出、`plugins.bundle.config` 键控槽、Client locale 8 语言字典） | `lib/client.js`、`package.json`、`/otto json` 与 `/otto apply` | 用户要图形下拉而非聊天命令，且要放在插件自己的页面上；profile 插件没有自己的 Remote，只能经命令桥；可见文案接入宿主语言与主题 | 是，删掉 `lib/client.js` 与 `dsh.client` 即回到纯命令形态 |
| 11 | 审查请求失败后退避重试 3 次（`REVIEW_RETRY_DELAYS` = 250/500/1000ms） | `lib/index.js`：`classifyRisk` 末尾改调 `readDecisionWithRetry`，新增 `readDecisionWithRetry` / `backoff` | 上游一次失败即 fail-closed 拒绝；模型或适配器抖动会让工具调用被误拒 | 是，把 `classifyRisk` 的最后一行改回 `readDecision(ctx.llm.stream(options))` |
| 12 | 自动拒绝开关 `autoReject`：审查给出拒绝后不再询问用户，直接最终拒绝 | `lib/review-route.js`（`CONFIG_KEYS`、`ReviewRoute#autoReject/useAutoReject`、`/otto auto-reject on\|off`、`/otto json` 的 `autoReject` 字段）、`lib/index.js`（拒绝分支多一个 `route.autoReject()`）、`lib/client.js`（第三个 chip） | 用户要求在插件里可开关的自动拒绝；上游只在 approval 为 `never` 时走这条分支 | 是，删掉分支里的 `route.autoReject() \|\|` 与开关，回到只看 approval 策略 |
| 13 | 父指令来源额外要求 `header.origin === 'subagent'` | `lib/index.js` 的 `isDirectParentInstruction` 与 `classifySource` 调用点 | 普通/历史 fork 也可能保留 `parentSession`；只凭父会话 id 会把事实误升格为 direct-parent 授权 | 否，除非上游以等价方式修复；同步时保留这项安全收紧 |

第 8 条的侵入面必须保持在一行：审查请求的路由字段只能从 `Route.options(snapshot)` 来，不得改写 `snapshotReview` 的校验、历史构造或决策协议，否则同步上游时无法机械重放。

注意第 5 条只改**身份与文案**；风险分级、审查策略、决策协议属于上游行为，不在改名范围内。第 8 条同理只换**路由**，不换策略。

## 硬约束（提交前逐条确认）

- [ ] `rg "@deepseek-ai/" lib/` 只在注释里出现，没有 import。
- [ ] `node .dev/check.mjs` 通过。
- [ ] 没有 default export，`name` / `inject` / `apply` 三个导出齐全。
- [ ] 新增偏离都带 `// LOCAL:` 注释，并在差异清单里有一行。
- [ ] `/otto` 只改路由：`classifyRisk` 对上游的侵入仍是一行 `...route.options(snapshot)`，风险策略与决策协议未动。
- [ ] `/otto` 写命令在同一插件实例内串行；先持久化不可变 candidate，失败不改变 live route，异步 rejection 由命令 `catch` 归一化。
- [ ] 审查请求的 `deepFreeze` 不冻结 `AbortSignal`；审查开始后的调用方取消、卸载取消与退避重试都有回归测试。
- [ ] 第 11 条的重试只包在 `readDecision` 外围：成功路径的 `parseReviewDecision`、`denied`/`askUser`/`failed` 语义与上游一致；取消（信号已 abort）不重试。
- [ ] 第 12 条的开关只改「拒绝后是否询问」：`allow` 路径、`ask` 的文案与 `never` 策略未动；默认关闭，配置为 `true` 才生效。
- [ ] 卸载迁移仍带 `ctx.fiber.uid === null` 判定（否则每次 `/otto` 写回都会清掉在用会话的 `auto`）。
- [ ] `lib/client.js` 只经 `ctx.remote.commands.execute`（写入）与 `ctx.remote.session.list`（定位会话）与主机通信，不新增 `@deepseek-ai/*` import；异步读取可取消且只允许最新操作提交状态，样式随自身组件卸载；可见文本经槽位 `t` 与 8 语言字典，控件颜色只用主题令牌。
- [ ] `/otto json` 的字段与 `lib/client.js` 读取的字段一致（`route`、`autoReject`、`sessionRoute`、`providers[].models[].efforts`）。
- [ ] 与官方 `@deepseek-ai/dsh-experimental-auto-review` 不同时装载：两者都注册 `auto` 权限模式，后注册方抛 `permission: preset "auto" is already registered`。
- [ ] 文件以单个换行结尾。

## 变更记录

| 日期 | 上游版本 | 变更 |
|---|---|---|
| 2026-12-01 | 0.2.2-rc.5 | 从安装版 `src/index.ts` 建立骨架，完成 7 项本地差异 |
| 2026-12-01 | 0.2.2-rc.5 | 新增审查模型与思考深度选择（差异 8、9）：`/otto` 从实时目录选模型/深度，写回 profile 行配置 |
| 2026-12-01 | 0.2.2-rc.5 | 新增输入框图形下拉（差异 10）：`lib/client.js` 注册 `conversation.input.activity`，经 `/otto json` 读、`/otto apply` 写 |
| 2026-12-02 | 0.2.2-rc.5 | 下拉从输入框挪到插件自己的页面（差异 10 改写）：注册 `plugins.bundle.config` 键控槽（key = 包名），用 `ctx.remote.session.list({})` 取最近活动会话承载 `/otto` 命令桥 |
| 2026-12-02 | 0.2.2-rc.5 | 页面控件改成与输入框模型选择器同款的两个独立 chip（模型 / 深度），失败时显示警示条与「重试」，重放失败的那条命令 |
| 2026-12-02 | 0.2.2-rc.5 | 新增审查失败退避重试（差异 11）：`readDecisionWithRetry` 以 250/500/1000ms 退避重试 3 次，仍失败才 fail-closed |
| 2026-12-02 | 0.2.2-rc.5 | 新增自动拒绝开关（差异 12）：`/otto auto-reject on\|off` + 插件页第三个 chip + 行配置 `autoReject`，打开后审查拒绝直接生效不再询问 |
| 2026-12-02 | 0.2.2-rc.5 | 开源发布加固：修复 AbortSignal 冻结与未知 chunk 协议偏差；路由改为 candidate 事务与串行命令；客户端对齐真实 Remote 契约；登记差异 13；补回归测试、CI、许可证与发布资产 |
| 2026-12-03 | 0.2.2-rc.5 | 独立 UX 审查整改：差异 10 接入 Client locale 8 语言与主题令牌；补保存状态、持久化反馈、无会话禁用、菜单焦点与 live region 语义 |
| 2026-12-03 | 0.2.2-rc.5 | 用户协助实机验收通过显示、幂等写入、键盘、语言、窄屏与明暗主题；[验收记录](docs/ACCEPTANCE.md) 记录证据来源及未覆盖的安全/异常路径 |
