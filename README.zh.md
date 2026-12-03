---
description: "面向 Auto 权限模式的逐调用 LLM 授权审查，支持选择审查模型、思考深度、失败重试与自动拒绝。"
kind: "package-bundle"
---

# dsh-otto-approve

[English](README.md) | 中文

[![CI](https://github.com/M1saka10010/dsh-otto-approve/actions/workflows/check.yml/badge.svg)](https://github.com/M1saka10010/dsh-otto-approve/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## 概要

Otto approve 是派生自 `@deepseek-ai/dsh-experimental-auto-review` 0.2.2-rc.5 的独立 DeepSeek Harness profile 插件。它持有 `auto` 权限模式：会话选中该模式时，每次原生工具调用和每次已启动的 PTC 内部调用，都会在工具体执行前接受审查。

审查默认跟随会话模型，也可以固定其他 provider、模型与思考深度，或选择自动执行审查器的拒绝决定。放行的调用会以**完整宿主权限立即执行，之后不再确认**。本插件不是沙箱；模型放行并不意味着原本的调用就变得安全。

![Otto approve 权限审查示意图](docs/preview.svg)

## 安全与数据发送披露

每次审查都会通过 DSH 已配置的 LLM 运行时，向所选审查 provider 发送以下请求数据：

- 固定授权策略；
- 保留的指令、assistant 消息和工具调用历史，包括调用身份与参数；
- 当前工作目录（`cwd`）；
- 待审查工具的名称、参数和 schema，以及解释保留历史所需的相关历史工具 schema；
- 所选 provider/model 路由、思考深度和会话路由标识。

Otto 没有独立服务器。实际网络传输、provider 侧留存和计费都由所选审查 provider 决定。选择与 agent 不同的 provider，会把上述会话数据发送给另一个 provider。在敏感会话中启用该模式前，请先确认相应 provider 的数据政策。

正常情况下，每个进入闸门的调用会新增一次审查模型请求。请求失败后最多再重试 3 次，退避依次为 250、500、1000 ms，因此一个工具调用最多产生 4 次审查尝试。已经取消的请求不会重试。全部尝试失败后，工具体不会执行，并以 `OttoApproveFailedError` / `OTTO_APPROVE_FAILED` 报告失败。

**PTC 边界：**只有内部 `tools.*` 调用进入闸门；外层 `run_code` 传输与 PTC 程序内的直接 Node.js 副作用不在范围内。不要把本插件当作完整的 PTC 或文件系统沙箱。

## 安装与使用

Otto approve 和随附的 `@deepseek-ai/dsh-experimental-auto-review` bundle 都注册固定的 `auto` 模式，二者不能同时参与组合。请先停用或移除官方 bundle；同时装载会让后注册方抛出 `permission: preset "auto" is already registered`。

兼容范围：DSH `>=0.2.2-rc.5 <0.3.0`。

1. 打开 **Plugins**，如果官方 auto-review 已启用，先将其停用。
2. 选择 **Add plugin**，粘贴下面的仓库地址，再按页面提示检查、安装并启用：

   ```text
   https://github.com/M1saka10010/dsh-otto-approve.git
   ```

3. 在输入框的访问模式菜单选择 `Otto approve`，或执行 `/permission auto`。该模式按会话选择。

对应的 CLI 命令是 `dsh plugin --profile desktop add https://github.com/M1saka10010/dsh-otto-approve.git`；如使用其他 profile，请替换 `desktop`。

## 配置审查器

**插件**页面提供三个控件：

- **审查模型**——跟随会话模型，或从实时注册表固定 provider/model。
- **思考深度**——使用模型默认值，或固定一个模型声明的深度。
- **自动拒绝**——选择审查拒绝后先询问你，还是直接最终拒绝。默认关闭。

下拉通过 `/otto` 命令桥读写。命令按会话寻址，而插件页是全局页面，因此页面借用最近活动的普通会话，并在页脚标出该会话。读写也会在这个会话的日志里留下命令记录。使用下拉前请先打开一个普通会话。

同样的操作也可通过命令完成：

| 命令 | 作用 |
|---|---|
| `/otto` | 显示当前固定路由与用法。 |
| `/otto model` | 列出已注册的 provider/model 目录。 |
| `/otto model <provider:model>` | 固定执行审查的模型。 |
| `/otto effort` | 列出当前生效路由声明的深度。 |
| `/otto effort <id>` | 固定思考深度。 |
| `/otto effort reset` | 使用当前模型的默认深度。 |
| `/otto apply <provider:model> [effort]` | 一次设置模型及兼容的深度。 |
| `/otto auto-reject on\|off` | 开启最终拒绝，或恢复拒绝前的审批询问。 |
| `/otto json` | 把下拉状态输出为一行 JSON。 |
| `/otto reset` | 恢复跟随会话模型及其默认深度。 |

未知 provider 会被拒绝。目录之外的模型 id 可以在警告后接受，因为底层路由同样接受未列出的 id。图形目录当前每个 provider 最多接收 40 个模型；目标 id 不在这个窗口内时，请使用命令形式。

组合中有配置编辑器时，选择会保存到本插件的 profile 行，重启后仍然有效；没有配置编辑器时，修改只在本次运行有效，命令结果会明确说明。例如：

```yaml
- id: otto-approve
  name: 'dsh-otto-approve'
  config:
    provider: example-provider
    model: example-model
    reasoningEffort: high
    autoReject: false
```

写入普通配置会重载插件。闸门按新路由恢复，在用会话会在重载后继续保留 `auto` 模式。

## 决策行为

| 审查器或请求结果 | 行为 |
|---|---|
| `low + allow` 或 `medium + allow` | 立即以完整宿主权限执行。 |
| `medium + deny` 或 `high + deny`，且为 `ask`、自动拒绝关闭 | 询问用户是否批准这次待执行调用；只有获批才继续。 |
| `never` 下的审查拒绝，或开启自动拒绝 | 不再询问，直接以 `OttoApproveDeniedError` / `OTTO_APPROVE_DENIED` 终局。 |
| 审查输出不合协议或发生技术失败 | 不执行工具体；技术失败按上述策略重试，最终以 `OTTO_APPROVE_FAILED` 终局。 |

自动拒绝只改变**审查器已经给出拒绝之后**的行为。它不会把异常响应或传输失败变成允许，也不改变其他插件的 `ask`/`never` 策略。

## 上游关系与本地修改

安装版上游源码是兼容性锚点。固定审查策略、风险协议、保留历史校验、严格决策解析器和核心生命周期，都以 `@deepseek-ai/dsh-experimental-auto-review` 0.2.2-rc.5 为同步基准。来源与归属见 [NOTICE](NOTICE)，同步规则见 [AGENTS.md](AGENTS.md)。

本地修改包括：

- 以纯 ESM JavaScript 和本地兼容辅助件代替对 DSH 工作区的运行时 import；
- Otto 独立标识、错误码与显示文案；
- 可选择并持久化审查 provider/model/思考深度；
- 插件页的命令桥控件；
- 审查请求失败后的有界退避重试；
- 可选的自动拒绝行为；
- 将父消息视为授权前额外校验 subagent 来源；
- 原创、可再分发的图标和无文字详情插图。

`apply()` 生命周期必须整体保留：执行前监听器、`registerAuto` 准入贡献和卸载迁移是一件事。只调整路由时，不得同时改变审查策略或决策语义。

## 开发与验证

开发调试时再克隆仓库，并在受支持的 Node.js 版本上运行离线检查：

```sh
git clone https://github.com/M1saka10010/dsh-otto-approve.git
cd dsh-otto-approve
npm test
```

这些检查属于 smoke/regression 检查，不能替代上游工作区 testkit 或真实 DSH 集成测试。修改规则和人工验证清单见 [CONTRIBUTING.md](CONTRIBUTING.md)，安全模型与私密报告方式见 [SECURITY.md](SECURITY.md)，发布记录见 [CHANGELOG.md](CHANGELOG.md)。可复现的非安全缺陷请提交到 [GitHub Issues](https://github.com/M1saka10010/dsh-otto-approve/issues)；不要在那里公开未披露漏洞。

2026-12-03 已完成用户协助的实机验收：插件卡片、图标、详情插图、三个菜单、幂等保存、键盘焦点、中英文切换、390 px 窄屏及明暗主题均通过。屏幕阅读器、不同取值后的重启持久化及异常/安全矩阵仍未完成实机验证；证据来源和剩余范围见[验收记录](docs/ACCEPTANCE.md)。

## 已知限制

- 闸门依赖本 bundle 保持参与组合。已持久化并选择 `auto` 的会话，在没有活动集成提供该模式时无法重新打开。
- 风险分级、阈值与审查指令固定；只有上述审查路由和拒绝处理可配置。
- 审查历史通过已废弃的同步 `session.snapshotEvents()` 读取，因为目前没有投影或分页读取器提供所需记录。
- 下拉需要普通会话承载命令通道，并会向该会话写入命令记录。
- 下拉通过 Client locale 提供 8 种语言并跟随 DSH 语言设置；宿主或 provider 返回的技术错误及原始命令结果细节仍可能以原始语言显示，以保留路由警告。
- 上述未覆盖的异常、安全和辅助技术路径仍只有离线覆盖，或需要在隔离 profile 中验收。
