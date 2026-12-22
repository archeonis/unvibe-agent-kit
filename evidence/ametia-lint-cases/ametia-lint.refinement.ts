import { fileURLToPath } from 'node:url';
import { defineRefinements, refinement, source, specification } from '@archeonis/unvibe-verification';
import { examples } from '@archeonis/unvibe-verification/examples';
import { typescriptFacts } from '@archeonis/unvibe-verification/typescript';
import { lintInventory, lintObserver, lintScreen, type LintRequirements, type OptionTemplate } from '@archeonis/unvibe-verification/oxlint-policy';

// Data only. The specification lists the requirement identifiers, the policy values and every expected diagnostic; this file says which Oxlint
// rule and options each identifier means and where the plugin lives. The same mapping serves the source screen and the rule-behavior cases.
const plugin = 'packages/code-quality/src/oxlint/plugin.ts';
const executable = fileURLToPath(new URL('../node_modules/.bin/oxlint', import.meta.url));
const mapping = (internalPackages: OptionTemplate): LintRequirements => {
  const aware = { internalPackages };
  return {
    'FT-DECL-CLASS': { rule: 'ametia/no-classes', options: aware }, 'FT-DECL-INTERFACE': { rule: 'ametia/no-interfaces', options: aware },
    'FT-DECL-ENUM': { rule: 'ametia/no-enums', options: aware }, 'FT-DECL-MODULE': { rule: 'ametia/no-module-declarations', options: aware },
    'FT-LOOPS': { rule: 'ametia/no-loops' }, 'FT-LET': { rule: 'ametia/no-let' }, 'FT-VAR': { rule: 'no-var' },
    'FT-REASSIGN': { rule: 'ametia/no-reassignment' }, 'FT-MUTATION': { rule: 'ametia/no-mutation' },
    'FT-THIS': { rule: 'ametia/no-this', options: aware }, 'FT-THROW': { rule: 'ametia/no-throw', options: aware },
    'FT-TRY': { rule: 'ametia/no-try', options: aware }, 'FT-ANY': { rule: 'ametia/no-any', options: aware },
    'FT-ASSERTION': { rule: 'typescript/consistent-type-assertions', options: { assertionStyle: 'never' } },
    'FT-READONLY': { rule: 'ametia/readonly-types', options: aware }, 'BLOCK-SINGLE': { rule: 'ametia/single-statement-blocks' },
  };
};
const base = { executable, plugins: [plugin] };
const behavior = lintObserver({ ...base, id: 'ametia-rules', requirements: mapping({ $case: 'internal' }) });
const messages = lintObserver({ ...base, id: 'ametia-messages', report: 'diagnostics', requirements: mapping({ $case: 'internal' }) });
const lint = specification('../spec/lint-cases.uv');
const scaffold = specification('../packages/cbd/spec/cbd-typescript-scaffold.uv');
const rule = (claim: string, domain: string) => refinement(lint.claim(`AmetiaLint.${claim}`), source(`../${plugin}`), { verifiers: { cases: examples({ observe: behavior, cases: { domain: `AmetiaLint.${domain}` } }) } });

export default defineRefinements({
  inventory: refinement(lint.claim('AmetiaLint.PluginInventory'), source(`../${plugin}`), { verifiers: { inventory: examples({ cases: [{ name: 'plugin and mapping', args: [] }],
    observe: lintInventory({ ...base, id: 'ametia-inventory', requirements: mapping({ $case: 'internal' }),
      caseSets: ['AmetiaLint.declarationCases', 'AmetiaLint.constructCases', 'AmetiaLint.blockCases', 'AmetiaLint.mutationCases'] }) }) } }),
  declarations: rule('DeclarationLines', 'declarationCases'),
  constructs: rule('ConstructLines', 'constructCases'),
  blocks: rule('BlockLines', 'blockCases'),
  mutationScreen: rule('MutationScreenLines', 'mutationCases'),
  messages: refinement(lint.claim('AmetiaLint.MessageLines'), source(`../${plugin}`), { verifiers: { cases: examples({ observe: messages, cases: { domain: 'AmetiaLint.messageCases' } }) } }),
  reexportedContract: rule('ReexportedContractLines', 'reexportCases'),
  receiverTypedMutation: rule('ReceiverTypedMutationLines', 'nonArrayReceiverCases'),
  receiverFacts: refinement(lint.claim('AmetiaLint.ReceiverFacts'), source(`../${plugin}`), { verifiers: { cases: examples({ cases: { domain: 'AmetiaLint.receiverFactCases' },
    observe: typescriptFacts({ id: 'receivers', version: '1', files: { declaration: 'AmetiaLint.receiverFiles' }, include: ['app/**/*.ts'], inputs: [plugin],
      query: { memberCalls: { names: ['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin'],
        relations: { array: { assignable: { from: { receiver: {} }, to: { declared: { file: 'app/types.ts', name: 'Items' } } } } } } } }) }) } }),
  cbdScreen: refinement(scaffold.claim('CbdTypeScriptScaffold.CleanLintScreen'), source('../packages/cbd/{src,tools,adapters,refinements}/**/*.ts'), {
    verifiers: { lint: lintScreen({ ...base, id: 'ametia-screen', selection: 'CbdTypeScriptScaffold.lintRequirements',
      requirements: mapping({ $point: 'CbdTypeScriptScaffold.internalPackagePrefixes' }) }) },
  }),
});
