import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'src/generated');
const check = process.argv[2] === '--check';
const temp = mkdtempSync(join(tmpdir(), 'unvibe-parser-'));
try {
  const cli = fileURLToPath(new URL('../cli/runner.js', import.meta.resolve('antlr-ng')));
  if (!check) mkdirSync(output, { recursive: true });
  execFileSync(process.execPath, [cli, '-Dlanguage=TypeScript', '--generate-listener', 'false', '--warnings-are-errors', '-o', temp, 'grammar/Unvibe.g4'], { cwd: root, stdio: 'inherit' });
  const files = ['UnvibeLexer.ts', 'UnvibeParser.ts'];
  if (check && readdirSync(output).sort().join('\n') !== files.join('\n')) throw new Error('Unexpected files in generated parser directory');
  for (const file of files) {
    const generated = readFileSync(join(temp, file));
    const target = join(output, file);
    if (!check) writeFileSync(target, generated);
    else if (!generated.equals(readFileSync(target))) throw new Error(`Stale generated parser: ${file}`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
