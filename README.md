---
description: "Per-call LLM authorization review for the Auto permission preset, with a selectable review model, reasoning effort, retry policy, and automatic-denial option."
kind: "package-bundle"
---

# dsh-otto-approve

English | [中文](README.zh.md)

[![CI](https://github.com/M1saka10010/dsh-otto-approve/actions/workflows/check.yml/badge.svg)](https://github.com/M1saka10010/dsh-otto-approve/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## Summary

Otto approve is a standalone DeepSeek Harness profile plugin derived from `@deepseek-ai/dsh-experimental-auto-review` 0.2.2-rc.5. It owns the `auto` permission preset: while a session uses that preset, every native tool call and every started PTC inner call is reviewed before its body runs.

The reviewer follows the session model by default. You can pin another provider, model, and reasoning effort, or enable automatic rejection of reviewer denials. Allowed calls execute with **full host access and no later confirmation**. This plugin is not a sandbox and does not make an unsafe call safe merely because a model allowed it.

![Otto approve permission review illustration](docs/preview.svg)

## Security and data disclosure

Each review sends the following request data to the selected review provider through DSH's configured LLM runtime:

- the fixed authorization policy;
- retained instruction, assistant-message, and tool-call history, including call identities and arguments;
- the current working directory (`cwd`);
- the pending tool name, arguments, and schema, plus relevant earlier tool schemas needed to interpret retained history;
- the selected provider/model route, reasoning effort, and session routing identifier.

There is no separate Otto server. Any network transfer, provider-side retention, and billing are those of the configured review provider. Selecting a provider different from the agent's provider therefore sends the listed session data across that provider boundary. Review the provider's policy before enabling the preset on sensitive sessions.

A review normally adds one model request per covered call. A failed request is retried at most three times, after 250, 500, and 1000 ms, so one covered call can cause up to four review attempts. An already-aborted request is not retried. If every attempt fails, the tool body is not executed and the failure is reported as `OttoApproveFailedError` / `OTTO_APPROVE_FAILED`.

**PTC boundary:** only inner `tools.*` calls enter this gate. The outer `run_code` transport and direct Node.js effects inside a PTC program are outside it. Do not treat this plugin as a complete PTC or filesystem sandbox.

## Install and use

Otto approve and the shipped `@deepseek-ai/dsh-experimental-auto-review` bundle both register the fixed `auto` preset. Do not compose them together; disable or remove the official bundle first. Loading both makes the later registration fail with `permission: preset "auto" is already registered`.

Compatibility: DSH `>=0.2.2-rc.5 <0.3.0`.

1. Open **Plugins** and disable the official auto-review bundle if it is enabled.
2. Choose **Add plugin** and paste the repository URL, then follow the check, install, and enable prompts:

   ```text
   https://github.com/M1saka10010/dsh-otto-approve.git
   ```

3. Select `Otto approve` in the composer's access-mode menu or run `/permission auto`. The preset selection is per session.

The CLI equivalent is `dsh plugin --profile desktop add https://github.com/M1saka10010/dsh-otto-approve.git`; replace `desktop` with your profile name as needed.

## Configure the reviewer

The plugin page under **Plugins** contributes three controls:

- **Review model** — follow the session model or pin a provider/model from the live registry.
- **Reasoning depth** — use the model default or pin an advertised effort.
- **Auto reject** — choose whether a reviewer denial asks you first or becomes final immediately. It is off by default.

The picker uses `/otto` through the command bridge. Because commands are session-addressed while the plugin page is global, the page borrows the most recently active ordinary session and identifies it in the footer. Its reads and writes consequently leave command records in that session's log. Open an ordinary session before using the picker.

The same operations are available as commands:

| Command | Effect |
|---|---|
| `/otto` | Show the pinned route and usage. |
| `/otto model` | List the registered provider/model catalog. |
| `/otto model <provider:model>` | Pin the model that performs reviews. |
| `/otto effort` | List efforts advertised for the effective route. |
| `/otto effort <id>` | Pin a reasoning effort. |
| `/otto effort reset` | Use the effective model's default effort. |
| `/otto apply <provider:model> [effort]` | Set the model and compatible effort in one operation. |
| `/otto auto-reject on\|off` | Enable final reviewer denials or restore the approval prompt. |
| `/otto json` | Print picker state as one JSON line. |
| `/otto reset` | Follow the session model and its default effort again. |

An unknown provider is rejected. An unlisted model id can be accepted with a warning because the underlying router also accepts unlisted ids. The graphical catalog currently receives at most 40 models per provider; use the command form when an intended id is outside that window.

When a configuration editor is composed, selections are saved in this plugin's profile row and survive restart. Without one, changes last only for the current run and the command result says so. For example:

```yaml
- id: otto-approve
  name: 'dsh-otto-approve'
  config:
    provider: example-provider
    model: example-model
    reasoningEffort: high
    autoReject: false
```

Writing ordinary configuration reloads the plugin. The gate resumes with the new route, while live sessions retain `auto` across that reload.

## Decision behavior

| Reviewer or request outcome | Behavior |
|---|---|
| `low + allow` or `medium + allow` | Execute immediately with full host access. |
| `medium + deny` or `high + deny`, with `ask` and Auto reject off | Ask the user about the exact pending call; it continues only if approved. |
| Reviewer denial with `never`, or Auto reject on | Finish with `OttoApproveDeniedError` / `OTTO_APPROVE_DENIED`, without asking. |
| Malformed reviewer output or technical failure | Do not execute the body. Technical attempts use the retry policy above, then finish with `OTTO_APPROVE_FAILED`. |

Auto reject changes only what happens **after a reviewer denial**. It does not turn a malformed response or transport failure into an allow, and it does not alter the `ask`/`never` policies for other plugins.

## Upstream relationship and local changes

The installed upstream source is the compatibility anchor. The fixed review policy, risk protocol, retained-history validation, strict decision parser, and core lifecycle are intended to track `@deepseek-ai/dsh-experimental-auto-review` 0.2.2-rc.5. See [NOTICE](NOTICE) for provenance and [AGENTS.md](AGENTS.md) for synchronization rules.

Local changes include:

- plain ESM JavaScript packaging and local compatibility helpers instead of runtime imports from the DSH workspace;
- Otto-specific identities, error codes, and display text;
- selectable review provider/model/effort with profile persistence;
- the plugin-page command-bridge controls;
- bounded backoff retry for failed review requests;
- the opt-in Auto reject behavior;
- the additional subagent-origin check before treating a parent message as authorization;
- original, redistributable icon and text-free detail artwork.

Keep the `apply()` lifecycle together: the pre-execute listener, `registerAuto` admission contribution, and unload migration are one unit. Do not change review policy or decision semantics as part of route-only changes.

## Development and verification

For development, clone the repository and run the offline checks on a supported Node.js version:

```sh
git clone https://github.com/M1saka10010/dsh-otto-approve.git
cd dsh-otto-approve
npm test
```

These are smoke and regression checks, not a substitute for the upstream workspace testkit or real DSH integration testing. See [CONTRIBUTING.md](CONTRIBUTING.md) for change rules and the manual verification checklist, [SECURITY.md](SECURITY.md) for the security model and private reporting, and [CHANGELOG.md](CHANGELOG.md) for release notes. Use [GitHub Issues](https://github.com/M1saka10010/dsh-otto-approve/issues) for reproducible non-security defects; never post undisclosed vulnerabilities there.

User-assisted live acceptance on 2026-12-03 passed for the plugin card, icon, detail artwork, three menus, idempotent writes, keyboard focus, Chinese/English switching, approximately 390 px layout, and light/dark themes. Screen readers, distinct-value persistence across restart, and the exception/security matrix remain unverified live; see the [acceptance record](docs/ACCEPTANCE.md) for evidence sources and remaining scope.

## Known limitations

- The gate requires this bundle to remain composed. A persisted session that selected `auto` cannot be reopened without an active integration providing that preset.
- Risk classes, thresholds, and reviewer instructions are fixed; only the review route and denial handling described above are configurable.
- Review history is read through the deprecated synchronous `session.snapshotEvents()` API because no projection or paged reader currently exposes the required records.
- The picker needs an ordinary session for its command channel and writes command records into that session.
- Picker copy uses Client locale in all eight DSH languages. Technical errors and raw command-result details can still appear in their original language so that route warnings are not discarded.
- Exception, security-matrix, and assistive-technology paths not listed as live-covered above still have offline coverage only or require an isolated-profile check.
