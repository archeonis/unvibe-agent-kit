# Project-local language tooling

Use the project's existing validation script first. Installing the agent kit only installs skills and role definitions; it does not install the validator into the target project. Check the project's lockfile and Node version. The documented language package version (0.4.0) requires Node.js 26.15.0 or later. If the dependency is missing, follow the project's dependency policy before adding `@archeonis/unvibe-language` as a direct dev dependency. Published packages are on GitHub Packages (`https://npm.pkg.github.com`), not npmjs.org. Never ask for credentials in the conversation or put them in committed files.

From the target project root, with a compatible `@archeonis/unvibe-cli` installed locally:

```sh
npm exec -- unvibe validate --root .
npm exec -- unvibe validate --root . --entry spec/domain.uv8
npm exec -- unvibe validate --root . --entry spec/domain.uv8 --module-source Tools=vendor/tools.uv8
```

The first command discovers `spec/**/*.uv8`; repeat `--entry` to name multiple roots, and repeat `--module-source` for additional wildcard import mappings. Paths are relative to the project root. A wildcard import requires an explicit module-source mapping. Selected entries do not grant each other visibility. Use the same roots and mappings as the project.

This validates v8 syntax, linkage and supported structural rules. Add `--semantics` to check supported scalar formation rules. It does not evaluate contracts or selected truth claims and cannot form every v8 descriptor.

For a project-local Node script, use the same public operation as the CLI:

```js
import { validateProject } from "@archeonis/unvibe-language";

await validateProject({ projectRoot: process.cwd() });
```

Supply `entries: ["spec/domain.uv8"]` for explicit roots and `moduleSources: new Map([["Tools", "vendor/tools.uv8"]])` when needed. If the package, compatible Node version, or required inputs are unavailable, report what could not be validated. Do not fetch a substitute executable or invent validation results.
