# Security policy

## Supported versions

Security fixes target the current development branch and, once public releases exist, the latest published release. Older snapshots and release candidates are not guaranteed to receive backports. Check [CHANGELOG.md](CHANGELOG.md) and the DSH compatibility range before upgrading.

## Report a vulnerability privately

Use the canonical repository's **Security** > **Advisories** > **Report a vulnerability** form to open a private GitHub Security Advisory. Maintainers should keep private vulnerability reporting enabled for the public repository.

If that form is unavailable, use a verified private contact channel on the repository owner's profile and request a secure reporting route. **Do not open a public issue, discussion, or pull request containing an undisclosed vulnerability.**

Include:

- the Otto approve version or commit and the DSH/Node.js versions;
- affected provider/model route and approval mode, with credentials and private identifiers removed;
- the security impact and a minimal reproduction;
- whether the same behavior exists in `@deepseek-ai/dsh-experimental-auto-review` 0.2.2-rc.5;
- relevant logs only after removing tokens, personal paths, private source, and session contents.

There is no guaranteed response or remediation timeline. Keep the report private until the maintainers agree on disclosure.

## Security model and boundaries

Otto approve uses an LLM as an authorization reviewer. Model output can be wrong or influenced by untrusted content. The plugin is therefore **not a sandbox, a deterministic policy engine, or a guarantee against prompt injection and misclassification**.

Reviewers and users should account for these properties:

- An allowed native or started PTC inner call executes with full host access and no later confirmation.
- The reviewer receives `cwd`, retained instruction/assistant/tool-call history, tool arguments, and relevant tool schemas. Choosing another provider sends those data to that provider.
- A failed review request is retried up to three times before the call is denied. Malformed output and exhausted technical failures are intended to fail closed, but an incorrect model `allow` is still possible.
- Auto reject changes only whether a reviewer denial asks the user. It does not improve model accuracy and does not affect the allow path.
- The outer `run_code` transport and direct Node.js effects inside a PTC program are outside the review gate. Use appropriate sandbox and approval controls for those effects.
- The plugin-page command bridge borrows an ordinary session and records `/otto` commands in its log. Route configuration applies to the plugin, not only to that borrowed session.
- Removing the last active integration can migrate live `auto` sessions to `danger-full-access`; installation, removal, and reload behavior must be reviewed carefully.

Defense in depth is required for sensitive credentials, production systems, destructive operations, and untrusted content. Use filesystem/process sandboxing, least-privilege credentials, provider data controls, and explicit human approval where appropriate.

## Upstream vulnerabilities

If a finding affects the copied upstream behavior, report it privately to both this project and the upstream DeepSeek Harness maintainers through their respective private channels. Do not assume an upstream fix automatically reaches this copy; synchronization must preserve the registered local differences.
