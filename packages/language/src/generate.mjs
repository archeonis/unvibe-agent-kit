import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const grammar = 'grammar/Unvibe.g4';
const output = join(root, 'src/generated');
const check = process.argv[2] === '--check';
const temp = mkdtempSync(join(tmpdir(), 'unvibe-parser-'));
try {
  const cli = fileURLToPath(new URL('../cli/runner.js', import.meta.resolve('antlr-ng')));
  execFileSync(process.execPath, [cli, '-Dlanguage=TypeScript', '--generate-listener', 'false', '--warnings-are-errors', '-o', temp, grammar], { cwd: root, stdio: 'inherit' });
  if (!check) mkdirSync(output, { recursive: true });
  for (const file of ['UnvibeLexer.ts', 'UnvibeParser.ts']) {
    let generated = readFileSync(join(temp, file), 'utf8');
    if (file === 'UnvibeParser.ts') {
      // antlr4ng.Parser already has a context property. Rename only the
      // parser method and its call, not the rule or child-context accessor.
      for (const [before, after] of [
        ['public context(): ContextContext {', 'public parseContext(): ContextContext {'],
        ['this.context()', 'this.parseContext()'],
      ]) {
        if (generated.split(before).length !== 2) throw new Error(`Unexpected generated parser shape: ${before}`);
        generated = generated.replace(before, after);
      }
    }
    const target = join(output, file);
    if (!check) writeFileSync(target, generated);
    else if (!Buffer.from(generated).equals(readFileSync(target))) throw new Error(`Stale generated parser: ${file}`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
