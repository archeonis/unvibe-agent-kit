# Existing language tooling

Use the project's existing validation script first. With the compatible `@archeonis/unvibe-language` package installed locally, run:

```sh
npm exec -- unvibe-validate --root .
npm exec -- unvibe-validate --root . --entry spec/domain.unvibe
```

The first command discovers canonical files under `spec/`; repeat `--entry` to name multiple roots. This validates syntax and implemented static linking rules, not satisfiability or behavior.

A project-local Node script can also call:
```js
import { loadSpecification } from "@archeonis/unvibe-language";
await loadSpecification({
  projectRoot: process.cwd(),
  specification: ["spec/domain.unvibe"],
});
```
Replace the array with all relevant canonical entries (deterministically discover the project's spec files for a full validation). Use explicit moduleSources mappings if required by the project's wildcard imports. Preserve import closure and module visibility. If the package or Node version is unavailable, report the limitation; do not invent validation output. Use the project's dependency policy before installing tools.
