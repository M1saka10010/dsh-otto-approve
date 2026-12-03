# Contributing

Thank you for improving Otto approve. Because this plugin can authorize tool calls with full host access, correctness and explicit review are more important than adding features quickly.

## Development setup

The plugin has no build step or third-party runtime package installation. Use a Node.js version accepted by `package.json` and test against the DSH version named by its `engines.dsh` range. The current upstream compatibility anchor is `@deepseek-ai/dsh-experimental-auto-review` 0.2.2-rc.5.

Run the offline checks before submitting a change:

```sh
node .dev/check.mjs
npm pack --dry-run --json --ignore-scripts
```

Do not claim that these commands prove real DSH or browser behavior. They are offline checks only.

## Preserve upstream synchronization

Read [AGENTS.md](AGENTS.md) before changing runtime code. In particular:

1. Compare behavior with the installed upstream source, not an assumed current master branch.
2. Keep local changes small and marked with `// LOCAL: <reason>` where applicable. Register every behavioral divergence in the local difference list.
3. Do not add runtime imports from `@deepseek-ai/*` or other third-party packages under `lib/`. Reproduce required semantics locally with an upstream source/version note.
4. Keep the named `name`, `inject`, and `apply` exports; do not add a default export.
5. Keep the pre-execute listener, `registerAuto` contribution, and unload migration in the same lifecycle.
6. Route changes must not silently change the review policy, history validation, decision protocol, or fail-closed behavior.
7. Persist immutable configuration candidates through the configuration editor. Keep write commands serialized, and ensure a rejected write does not change live route state.
8. If `/otto json` or command arguments change, update both the Host and Client sides and their offline contract checks together.

Add regression coverage for every bug fix. Cancellation, unload during an active review, retry backoff, persistence rejection, and unsupported reasoning efforts require explicit cases; a pre-aborted signal alone does not test cancellation after a review starts.

## Documentation and artwork

- Update both [README.md](README.md) and [README.zh.md](README.zh.md) when behavior, security boundaries, commands, or verification status change.
- Update all eight `locale/*.json` descriptions when the capability or data disclosure changes. Keep the eight picker dictionaries in `lib/client.js` key-aligned and render visible copy through the slot-injected `t`; metadata localization and Client UI localization are separate checks.
- Keep detail documents to one image line. Shared text-free artwork can be used by both language variants.
- Use only DSH theme tokens for control colors and elevated surfaces; literal colors belong to self-contained artwork, not plugin CSS. Keep errors and pending state exposed through appropriate live-region roles without duplicate announcements.
- New artwork must be original or redistribution-permitted, self-contained, and recorded in [NOTICE](NOTICE) when it has a separate provenance requirement. Do not add scripts, remote resources, fonts, or third-party brand marks to the SVG assets.
- Never claim that browser rendering, accessibility, responsive layout, or theme appearance passed unless the corresponding live check was actually performed.

Record notable user-facing changes under `Unreleased` in [CHANGELOG.md](CHANGELOG.md). Do not invent a release date or version.

## Live verification before a release claim

Use an isolated test profile and never compose Otto approve with the official auto-review bundle at the same time. As applicable to the change, verify:

- native and started PTC inner calls are reviewed, while the documented outer/direct-Node boundary remains understood;
- allow, user-approved denial, final denial, malformed output, retry exhaustion, caller cancellation, and plugin unload;
- model/effort selection, Auto reject, configuration persistence, missing-editor behavior, and rejected writes;
- command-bridge behavior when sessions are absent, changed, or return errors;
- plugin icon and detail preview loading without metadata diagnostics;
- menu keyboard/focus behavior, error and retry feedback, 390 px layout, and light/dark appearance.

Record what was tested, the DSH and Node.js versions, and any remaining unverified surface in the change description.

## Security and sensitive data

Do not open a public issue for an undisclosed vulnerability. Follow [SECURITY.md](SECURITY.md). Remove credentials, private provider names, personal paths, and sensitive session content from examples, tests, logs, and screenshots. Never commit environment files, key material, packed archives, or local credentials; [.gitignore](.gitignore) is a safeguard, not a substitute for reviewing the diff.

By contributing, you agree that your changes are distributed under the project's MIT license. Preserve the DeepSeek and local copyright notices in [LICENSE](LICENSE).
