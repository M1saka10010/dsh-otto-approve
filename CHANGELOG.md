# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project intends to follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Dates and release versions are added only when a release is actually made.

## Unreleased

### Added

- Standalone DSH profile packaging derived from `@deepseek-ai/dsh-experimental-auto-review` 0.2.2-rc.5.
- Selectable review provider, model, and reasoning effort, with `/otto` commands and plugin-page controls.
- Eight-language Client locale dictionaries, reactive slot translations, and theme-token-only picker styling.
- Bounded 250/500/1000 ms retry backoff for failed review requests.
- Opt-in Auto reject behavior for final reviewer denials.
- Original icon and shared text-free detail preview.
- Contribution guidance, security policy, upstream provenance notice, and bilingual release documentation.

### Changed

- Converted the upstream TypeScript integration to standalone ESM JavaScript with local compatibility helpers.
- Renamed plugin identities, structured errors, and display text for Otto approve.
- Preserved direct-parent authorization only for messages from a verified subagent origin.
- Expanded all eight package metadata locales with capability, data-transfer, permission, retry, and PTC-boundary disclosures.
- Replaced personal configuration examples with neutral provider/model values.

### Fixed

- Removed the unsupported boolean `setup-node` cache input from CI; caching remains disabled by omission.
- Kept `AbortSignal` mutable during deep request freezing, handled cyclic/frozen object graphs, and made unknown stream chunks fail closed.
- Made route persistence transactional and serialized, reconciled reasoning effort across model changes, removed stale capability caching, and tightened command argument validation.
- Aligned the picker with the real Session-list response, surfaced localized persistence warnings and catalog errors, prevented stale async commits, and made post-write retries read-only.
- Disabled writes without a command target, added visible pending state, kept trigger focus stable during writes and retries, retained Host result details and route warnings, distinguished refresh failures after successful writes, and completed menu keyboard/focus and live-region semantics.
- Added a resolvable package icon export and included the offline test and project policies in the publish manifest.

### Documentation

- Documented full-host execution for allowed calls, exact denial behavior, review data sent to providers, retry cost, configuration persistence, and PTC exclusions.
- Clarified that offline checks are not a substitute for DSH integration tests or browser verification.
- Added repository and CI links, preview artwork, direct GitHub installation, development setup, and issue-reporting guidance to both READMEs.

### Verification notes

- The offline regression suite passed on the DSH-bundled Node.js 24.21.0 runtime. Syntax, JSON, SVG, YAML, local-link, newline, sensitive-data, and npm publish-manifest audits also completed. [GitHub Actions run #4](https://github.com/M1saka10010/dsh-otto-approve/actions/runs/47029313382) passed both the Node.js 22.19.0 and 24.21.0 matrix jobs after the cache-input correction.
- A static UI/UX expert review was completed and its should-fix findings were addressed. User-assisted live acceptance on 2026-12-03 passed for display, idempotent command writes, keyboard navigation, Chinese/English switching, approximately 390 px layout, and light/dark themes. See the [acceptance record](docs/ACCEPTANCE.md) for evidence and the remaining screen-reader, distinct-value persistence, exception, and security-matrix scope.
