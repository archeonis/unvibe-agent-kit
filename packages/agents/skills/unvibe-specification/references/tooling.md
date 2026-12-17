# Project-local language tooling

Use the project's existing validation script first. Installing the agent kit only installs skills and role definitions; it does not install the validator into the target project. Check the project's lockfile and Node version. The documented language package version (0.1.0) requires Node.js 26.15.0 or later. If the dependency is missing, follow the project's dependency policy before adding `@archeonis/unvibe-language` as a direct dev dependency. Published packages are on GitHub Packages (`https://npm.pkg.github.com`), not npmjs.org. Never ask for credentials in the conversation or put them in committed files.

From the target project root, with the compatible package installed locally (npm on a POSIX shell; use `node_modules/.bin/unvibe-validate.cmd` with npm on Windows):

```sh
./node_modules/.bin/unvibe-validate --root .
./node_modules/.bin/unvibe-validate --root . --entry spec/domain.unvibe
./node_modules/.bin/unvibe-validate --root . --entry spec/domain.unvibe --module-source Tools=vendor/tools.unvibe
```

The first command discovers `spec/**/*.unvibe`; repeat `--entry` to name multiple roots, and repeat `--module-source` for additional wildcard import mappings. Paths are relative to the project root. Whole-project discovery can find a wildcard provider among the selected files; focused validation may need an explicit mapping. Selected entries do not grant each other visibility. Use the same roots and mappings as the project.

This validates syntax and implemented static linking rules. Version 0.1.0 does not, for example, validate regex contents or enforce loop context for `continue` and `done`. A passing result does not establish full v6.25 well-formedness, satisfiability, behavior or refinement correctness.

For a project-local Node script, use the same public operation as the CLI:

```js
import { validateProject } from "@archeonis/unvibe-language";

await validateProject({ projectRoot: process.cwd() });
```

Supply `entries: ["spec/domain.unvibe"]` for explicit roots and `moduleSources: new Map([["Tools", "vendor/tools.unvibe"]])` when needed. If the package, compatible Node version, or required inputs are unavailable, report what could not be validated. Do not fetch a substitute executable or invent validation results.
