# Acceptance record

## Scope and environment

- Date: 2026-12-03.
- Plugin: `dsh-otto-approve` 0.9.0.
- Installed compatibility target: DSH 0.2.2-rc.5; DSH-bundled Node.js 24.21.0.
- Method: offline automated checks plus user-assisted acceptance in the running Windows Desktop application.
- The user confirmed that Otto approve was enabled and the official auto-review bundle was not enabled at the same time. Live registry inspection was unavailable because the active reviewer rejected the read-only plugin-manager request.

This is a release-candidate record, not a security certification. User-confirmed visual and keyboard checks are identified separately from tool-observed results.

## Passed checks

| Area | Result | Evidence |
|---|---|---|
| Offline regression suite | Pass | `npm test` and the same suite under DSH-bundled Node.js 24.21.0 completed successfully. |
| Hosted CI | Pass, GitHub observed | [check run #4](https://github.com/M1saka10010/dsh-otto-approve/actions/runs/47029313382) passed the Node.js 22.19.0 and 24.21.0 setup, syntax, regression, and publish-manifest jobs on commit `81c53e8`. |
| Publish manifest | Pass | `npm pack --dry-run --json --ignore-scripts` completed; the package audit included all runtime, policy, locale, test, and artwork files. |
| Plugin composition | Pass by user confirmation | Otto approve was enabled and the official auto-review bundle was disabled. |
| Direct-parent read probe | Pass, tool observed | A subagent performed a read-only request for [package.json](../package.json); the read succeeded and returned the expected package name and version without an Otto approve denial. |
| Plugin display | Pass by user confirmation | Title, icon, detail artwork, model/effort/Auto reject chips, and all three menus displayed and opened normally. |
| Auto reject command bridge | Pass by user confirmation | Reselecting the already-selected `on` value produced the localized success summary and the original Host detail. The value was `on` before the probe and remained unchanged. |
| Model and effort command bridge | Pass by user confirmation | Reselecting the current model and current effort each succeeded, closed the menu, and preserved the original values. |
| Keyboard interaction | Pass by user confirmation | Enter, arrows, Home/End, Escape, Tab, and Shift+Tab behaved as documented, including menu dismissal and forward/backward focus movement. |
| Themes and narrow layout | Pass by user confirmation | Light and dark themes and an approximately 390 px layout showed no reported clipping or overflow. The original theme was restored. |
| Client locale switching | Pass by user confirmation | Switching from Chinese to English and back updated plugin metadata, chips, and menus without a reported manual refresh. Chinese was restored. |

No user setting was intentionally left changed by the acceptance probes. The model, effort, Auto reject value, theme, and language were preserved or restored.

## Not covered by live acceptance

- Screen-reader announcements and focus order with actual assistive technology.
- The complete live allow/ask/deny decision matrix, PTC inner-call boundary, malformed reviewer output, retry exhaustion, cancellation, and unload behavior. These paths have offline regression coverage only.
- Changes between distinct model, effort, or Auto reject values followed by a restart. Live writes were deliberately idempotent; distinct-value persistence remains a manual isolated-profile check.
- Live no-session, transport-failure, Retry, rejected-write, and missing-editor feedback. These paths have offline coverage only.
- Automated browser control, screenshots, console inspection, and live Client-slot inspection; none were available in this session.

Before a stable release claim, run the remaining security and failure-path checks in an isolated test profile, record actual versions and outcomes, and keep the offline verification boundary explicit.
