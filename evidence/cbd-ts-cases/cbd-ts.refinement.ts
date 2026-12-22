import { defineRefinements, refinement, source, specification } from '@archeonis/unvibe-verification';
import { examples } from '@archeonis/unvibe-verification/examples';
import { callSession, typescriptFacts } from '@archeonis/unvibe-verification/typescript';

// Data only. The specification builds each fixture project from a small description and states the facts and the verdict that it entails; this
// file says where the implementation lives, which export is observed and how the checker's failure messages are told apart.
const spec = specification('../spec/cbd-ts.uv');
const index = source('../packages/cbd/src/index.ts');
const attach = source('../packages/cbd/src/internal/cbd-attachment.ts');
const implementation = 'packages/cbd/src/internal/cbd-attachment.ts';
const inputs = ['packages/cbd/src/**/*.ts', 'packages/cbd/package.json'];
const modules = { '@host-project/cbd': 'packages/cbd' };
const checker = (id: string, filesOf: string, calls: readonly string[]) => callSession({
  id, version: '1', files: { declaration: filesOf }, modules, inputs,
  options: { target: 'ES2024', rewriteRelativeImportExtensions: true }, include: ['src/**/*.ts'],
  steps: [
    { call: 'selectWorkspaceProject', args: [{ record: { tsconfig: { workspace: 'tsconfig.json' }, roots: ['.'] } }], as: 'target' },
    { call: 'architectureChecks', args: [{ ref: 'target' }], as: 'checks' },
    ...calls.map((method) => ({ call: { ref: 'checks', method } })),
  ],
  classes: [
    { name: 'misplaced-attachment', pattern: 'only in a composite facade' },
    { name: 'same-child', pattern: 'two different children' },
    { name: 'missing-required-contract', pattern: 'No required contract' },
    { name: 'missing-provided-contract', pattern: 'No provided contract' },
    { name: 'incompatible-contracts', pattern: 'Provided contract does not satisfy required contract' },
    { name: 'wrong-value-type', pattern: 'value does not satisfy provided contract' },
    { name: 'connect-mismatch', pattern: 'connect function must accept' },
    { name: 'shadowed-facade', pattern: 'is missing or shadowed' },
    { name: 'incomplete-facade', pattern: 'full boundary: [^:]+: missing /' },
    { name: 'hidden-boundary-file', pattern: 'Unexpected source file in boundary' },
    { name: 'test-file-in-source', pattern: 'Test file in source' },
    { name: 'javascript-in-source', pattern: 'Unexpected source file \\(expected TypeScript\\)' },
    { name: 'missing-metadata', pattern: 'Missing or invalid CBD metadata' },
    { name: 'wrong-child-kind', pattern: 'is not a CBD component' },
    { name: 'composite-adapters', pattern: 'Composite unit cannot own adapters' },
    { name: 'invalid-binding', pattern: 'Invalid composite boundary binding' },
    { name: 'boundary-value', pattern: 'Non-type boundary statements' },
    { name: 'internal-to-facade', pattern: 'internal to facade within unit' },
    { name: 'cross-unit-private', pattern: 'cross-unit edge to a private layer' },
    { name: 'internal-to-library', pattern: 'internal to library' },
    { name: 'boundary-to-library', pattern: 'boundary to library' },
    { name: 'descendant-to-facade', pattern: 'descendant to ancestor facade' },
    ...['boundary-to-internal', 'boundary-to-driving', 'boundary-to-driven', 'internal-to-boundary', 'internal-to-driving', 'internal-to-driven', 'driving-to-driven', 'driven-to-driving']
      .map((name) => ({ name, pattern: `${name.replace('-to-', ' to ')} within unit` })),
    { name: 'cycle', pattern: 'Dependency cycles' },
    { name: 'missing-directories', pattern: 'Opt-in requires observable application/domain directories' },
    { name: 'domain-uses-application', pattern: 'Domain depends on application' },
  ],
});
const attachmentFixture = { files: { declaration: 'CbdTs.attachmentFiles' }, modules, inputs, options: { target: 'ES2024', rewriteRelativeImportExtensions: true }, include: ['src/**/*.ts'] };
const unitFixture = { files: { declaration: 'CbdTs.unitFiles' }, inputs, options: { target: 'ES2024', rewriteRelativeImportExtensions: true }, include: ['src/**/*.ts'] };
const required = (side: 'required' | 'provided') => ({ declared: { file: `src/{${side}Child}/src/boundary/${side}.ts`, name: `{${side}Contract}` } });
const cases = (domain: string) => ({ domain: `CbdTs.${domain}` });

export default defineRefinements({
  attachmentVerdict: refinement(spec.claim('CbdTs.AttachmentVerdict'), index, { verifiers: { cases: examples({ cases: cases('attachmentCases'),
    observe: checker('attachment', 'CbdTs.attachmentFiles', ['attachments']) }) } }),
  attachmentFacts: refinement(spec.claim('CbdTs.AttachmentFacts'), attach, { verifiers: { cases: examples({ cases: cases('attachmentCases'),
    observe: typescriptFacts({ ...attachmentFixture, id: 'attach-calls', version: '1', query: { calls: {
      callee: { module: { project: implementation }, export: 'attach' },
      fields: { requiredChild: { arg: 0, property: 'child' }, requiredContract: { arg: 0, property: 'contract' }, providedChild: { arg: 1, property: 'child' }, providedContract: { arg: 1, property: 'contract' } },
      relations: {
        requiredExists: { exists: required('required') }, providedExists: { exists: required('provided') },
        providedSatisfiesRequired: { assignable: { from: required('provided'), to: required('required') } },
        valueSatisfiesProvided: { assignable: { from: { argProperty: { arg: 1, property: 'value' } }, to: required('provided') } },
        consumerAcceptsRequired: { assignable: { from: required('required'), to: { paramOf: { arg: 0, property: 'connect', index: 0 } } } },
      } } } }) }) } }),
  attachmentErrors: refinement(spec.claim('CbdTs.AttachmentErrors'), attach, { verifiers: { cases: examples({ cases: cases('attachmentCases'),
    observe: typescriptFacts({ ...attachmentFixture, id: 'attach-errors', version: '1', query: { diagnostics: {} } }) }) } }),
  unitVerdict: refinement(spec.claim('CbdTs.UnitVerdict'), index, { verifiers: { cases: examples({ cases: cases('unitCases'),
    observe: checker('unit', 'CbdTs.unitFiles', ['structure', 'boundary', 'layers']) }) } }),
  unitFacts: refinement(spec.claim('CbdTs.UnitFacts'), index, { verifiers: { cases: examples({ cases: cases('unitCases'),
    observe: typescriptFacts({ ...unitFixture, id: 'unit-facts', version: '1', query: { record: {
      providedStatements: { statements: { file: 'src/boundary/provided.ts' } }, requiredStatements: { statements: { file: 'src/boundary/required.ts' } },
      facadeForwards: { forwards: { file: 'src/index.ts' } }, facadeExports: { exports: { file: 'src/index.ts' } }, boundaryExports: { exports: { file: 'src/boundary/provided.ts' } } } } }) }) } }),
  bindingVerdict: refinement(spec.claim('CbdTs.BindingVerdict'), index, { verifiers: { cases: examples({ cases: cases('bindingCases'),
    observe: checker('binding', 'CbdTs.bindingFiles', ['layout', 'structure', 'boundary']) }) } }),
  bindingFacts: refinement(spec.claim('CbdTs.BindingFacts'), index, { verifiers: { cases: examples({ cases: cases('bindingFactCases'),
    observe: typescriptFacts({ ...attachmentFixture, files: { declaration: 'CbdTs.bindingFiles' }, id: 'binding-facts', version: '1', query: { record: {
      forwards: { forwards: { file: 'src/boundary/provided.ts' } }, statements: { statements: { file: 'src/boundary/provided.ts' } } } } }) }) } }),
  edgeVerdict: refinement(spec.claim('CbdTs.EdgeVerdict'), index, { verifiers: { cases: examples({ cases: cases('edgeCases'),
    observe: checker('edge', 'CbdTs.edgeFiles', ['structure', 'boundary', 'layers', 'cycles']) }) } }),
  edgeFacts: refinement(spec.claim('CbdTs.EdgeFacts'), index, { verifiers: { cases: examples({ cases: cases('edgeCases'),
    observe: typescriptFacts({ ...attachmentFixture, files: { declaration: 'CbdTs.edgeFiles' }, id: 'edge-facts', version: '1', query: { imports: { file: { field: [0, 'from'] } } } }) }) } }),
  domainVerdict: refinement(spec.claim('CbdTs.DomainVerdict'), index, { verifiers: { cases: examples({ cases: cases('domainCases'),
    observe: checker('domain', 'CbdTs.domainFiles', ['structure', 'boundary', 'layers', 'applicationDomain']) }) } }),
  domainProgram: refinement(spec.claim('CbdTs.DomainProgram'), index, { verifiers: { cases: examples({ cases: cases('domainCases'),
    observe: typescriptFacts({ ...unitFixture, files: { declaration: 'CbdTs.domainFiles' }, id: 'domain-program', version: '1', query: { programFiles: {} } }) }) } }),
  domainFacts: refinement(spec.claim('CbdTs.DomainFacts'), index, { verifiers: { cases: examples({ cases: cases('domainFactCases'),
    observe: typescriptFacts({ ...unitFixture, files: { declaration: 'CbdTs.domainFiles' }, id: 'domain-facts', version: '1', query: { record: {
      application: { imports: { file: 'src/internal/application/app.ts' } }, domain: { imports: { file: 'src/internal/domain/model.ts' } } } } }) }) } }),
});
