# My POV on AI · local launch-readiness kit

A free, offline set of tools for launch-readiness observations. It does not run scans, collect credentials, contact a website, upload evidence, or make payments. It does not imply accessibility conformance or verify checks for which no evidence was supplied.

Requires Node.js 22 or newer. No dependency installation.

## Three commands

```sh
node cli.mjs journey fixtures/journey-before.json > before.json
node cli.mjs report before.json > launch-report.html
node cli.mjs report before.json --locale ar > launch-report-ar.html
node cli.mjs journey fixtures/journey-after.json > after.json
node cli.mjs compare before.json after.json > release-diff.json
node --test modules/*.test.mjs cli.test.mjs
```

All files in `fixtures/` are synthetic and describe a made-up app. Use local or test-data observations, never client data or URLs containing access tokens.

- **Journey:** records small viewport/content widths, keyboard completion, visible focus, the intended sequence of customer outcomes, and language/RTL behavior. The fixture shows the fields. Omit observations you did not make: they remain **not checked**, and a desktop-only layout check cannot pass the mobile check.
- **Report:** displays every supplied finding, not just the top three. Priorities sort by severity. Open the HTML file directly; it does not need a server or sign-in. Arabic localizes the report UI and uses RTL; findings remain in the language you supplied.
- **Compare:** use the same target label, stable check IDs, and comparable coverage and scoring rules. Shows fixed items, regressions, worsened or improved failures, newly detected findings, and lost coverage. A disappearing or unchecked item is not fixed. Scores are optional and the delta is hidden when coverage differs.

Report schema version 1: `{ schemaVersion: 1, target?, score?, generatedAt?, checks: [{ id, title, status, severity?, summary?, resolution?, verify? }] }`. Status is `pass`, `fail`, or `not_checked`; severity is `high`, `medium`, `low`, or `info`. Score, if provided, is a number from 0 to 100. Input text is rendered as text rather than markup.

These tools are a standalone addition for the DIY launch-readiness work. They do not change the current package release, hosted Audit access, token balances, refund reconciliation, checkout, repo visibility, or package license.

## License

Apache License 2.0. See [LICENSE](LICENSE). This license applies only to this repository’s standalone kit.
