# Existing language tooling

The inspected library exports parseSpecification, loadSpecification, findDeclaration, rules and tokens through @archeonis/unvibe. If installed and compatible, use the existing project validation script first. The current library is not a universal semantic evaluator. Future proposed CLI commands are not assumed to exist.

For a Node project with the published compatible dependency installed, a small project-local validation script can call:
```js
import { loadSpecification } from "@archeonis/unvibe";
await loadSpecification({
  projectRoot: process.cwd(),
  specification: ["spec/domain.unvibe"],
});
```
Replace the array with all relevant canonical entries (deterministically discover the project's spec files for a full validation). Use explicit moduleSources mappings if required by the project's wildcard imports. Preserve import closure and module visibility. If the package or Node version is unavailable, report the limitation; do not invent validation output. Use the project's dependency policy before installing tools.
