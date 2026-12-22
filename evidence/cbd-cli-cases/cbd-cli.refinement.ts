import { defineRefinements, refinement, source, specification } from '@archeonis/unvibe-verification';
import { examples } from '@archeonis/unvibe-verification/examples';
import { cliSession } from '@archeonis/unvibe-verification/cli-session';

// Data only: the specification supplies the cases and every expected value; the sessions say how to run the real tool and what to read back.
const spec = specification('../spec/cbd-cli.uv');
const cli = source('../packages/cbd/tools/cbd.ts');
const common = { runtime: 'node', timeoutMs: 5000, inputs: ['packages/cbd/src/**/*.ts'] } as const;
const scaffoldFlag = { flag: '--application-domain', when: { field: [0, 'applicationDomain'] }, equals: true } as const;
const unit = 'generated unit';
const manifest = (path: readonly string[], as?: 'keys') => ({ json: { file: `${unit}/package.json`, path, ...(as ? { as } : {}) } }) as const;
const root = { json: 'package.json', value: { name: 'fixture', private: true, workspaces: [] } } as const;
const add = (kind: string, name: string, ...rest: string[]) => ({ args: ['add', kind, '--source-root', 'datavault/src', '--package-prefix', '@host-project/datavault-', name, ...rest] }) as const;
const registered = ['datavault/src/components/parent', 'datavault/src/components/parent/src/internal/components/child'] as const;
const occupied = [{ dir: 'occupied' }, { file: 'occupied/index.ts', text: 'existing directory content\n' }, { file: 'occupied-file', text: 'existing file content\n' }] as const;

export default defineRefinements({
  rawScaffold: refinement(spec.claim('CbdCli.RawScaffold'), cli, { verifiers: { cases: examples({ cases: { domain: 'CbdTypeScriptScaffold.scaffoldCases' },
    observe: cliSession({ ...common, id: 'cbd-raw', version: '1', steps: [{ args: ['scaffold', { field: [0, 'kind'] }, unit, scaffoldFlag] }],
      result: { record: { status: { exit: 0 }, paths: { tree: { under: unit } } } } }) }) } }),
  rawBoundary: refinement(spec.claim('CbdCli.RawBoundary'), cli, { verifiers: { cases: examples({ cases: { domain: 'CbdTypeScriptScaffold.scaffoldCases' },
    observe: cliSession({ ...common, id: 'cbd-raw-boundary', version: '1', steps: [{ args: ['scaffold', { field: [0, 'kind'] }, unit, scaffoldFlag] }],
      result: { record: { status: { exit: 0 }, provided: { file: `${unit}/boundary/provided.ts`, as: 'text' }, required: { file: `${unit}/boundary/required.ts`, as: 'text' },
        index: { file: `${unit}/index.ts`, as: 'text' } } } }) }) } }),
  workspaceScaffold: refinement(spec.claim('CbdCli.WorkspaceScaffold'), cli, { verifiers: { cases: examples({ cases: { domain: 'CbdTypeScriptScaffold.scaffoldCases' },
    observe: cliSession({ ...common, id: 'cbd-workspace', version: '1',
      steps: [{ args: ['scaffold', { field: [0, 'kind'] }, unit, '--workspace', '@fixture/generated-unit', scaffoldFlag] }],
      result: { record: { status: { exit: 0 }, paths: { tree: { under: unit } }, name: manifest(['name']), isPrivate: manifest(['private']), version: manifest(['version']),
        kind: manifest(['cbd', 'kind']), metadata: manifest(['cbd'], 'keys') } } }) }) } }),
  rejected: refinement(spec.claim('CbdCli.Rejected'), cli, { verifiers: { cases: examples({ cases: { domain: 'CbdCli.rejectedCommands' },
    observe: cliSession({ ...common, id: 'cbd-rejected', version: '1', steps: [{ args: ['scaffold', { spread: { arg: 0 } }] }],
      result: { record: { status: { exit: 0 }, unchanged: { unchanged: {} }, paths: { tree: {} } } } }) }) } }),
  rejectedOccupied: refinement(spec.claim('CbdCli.RejectedOccupied'), cli, { verifiers: { cases: examples({ cases: { domain: 'CbdCli.occupiedCommands' },
    observe: cliSession({ ...common, id: 'cbd-occupied', version: '1', fixture: occupied, steps: [{ args: ['scaffold', { spread: { arg: 0 } }] }],
      result: { record: { status: { exit: 0 }, unchanged: { unchanged: {} } } } }) }) } }),
  registration: refinement(spec.claim('CbdCli.Registration'), cli, { verifiers: { cases: examples({ cases: [{ name: 'four adds', args: [] }],
    observe: cliSession({ ...common, id: 'cbd-registration', version: '1', fixture: [root],
      steps: [add('composite-component', 'parent'), add('component', 'child', '--parent', 'parent'),
        add('connector', 'wire', '--parent', '@host-project/datavault-parent'), add('composite-connector', 'nested', '--parent', 'parent', '--application-domain')],
      result: { record: { first: { exit: 0 }, second: { exit: 1 }, third: { exit: 2 }, fourth: { exit: 3 },
        workspaces: { json: { file: 'package.json', path: ['workspaces'], as: 'strings' } },
        kinds: { each: { list: { file: 'package.json', path: ['workspaces'], as: 'strings' }, file: 'package.json', path: ['cbd', 'kind'] } },
        applicationDomains: { each: { list: { file: 'package.json', path: ['workspaces'], as: 'strings' }, file: 'package.json', path: ['cbd', 'applicationDomain'], absent: false } } } } }) }) } }),
  rejectedRegistration: refinement(spec.claim('CbdCli.RejectedRegistration'), cli, { verifiers: { cases: examples({ cases: { domain: 'CbdCli.rejectedRegistrations' },
    observe: cliSession({ ...common, id: 'cbd-rejected-registration', version: '1',
      fixture: [{ json: 'package.json', value: { name: 'fixture', private: true, workspaces: registered } },
        { json: `${registered[0]}/package.json`, value: { name: '@host-project/datavault-parent', cbd: { kind: 'composite-component' } } },
        { json: `${registered[1]}/package.json`, value: { name: '@host-project/datavault-child', cbd: { kind: 'component' } } }],
      steps: [{ args: ['add', { spread: { arg: 0 } }] }],
      result: { record: { status: { exit: 0 }, unchanged: { unchanged: {} } } } }) }) } }),
  wiring: refinement(spec.claim('CbdCli.Wiring'), cli, { verifiers: { cases: examples({ cases: [{ name: 'component script', args: [] }],
    observe: cliSession({ ...common, id: 'cbd-wiring', version: '1', steps: [{ args: ['--help'] }],
      result: { json: { file: 'package.json', path: ['scripts', 'cbd:component'], from: 'project' } } }) }) } }),
});
