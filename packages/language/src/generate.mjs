import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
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
  for (const grammar of ['Unvibe', 'Unvibe_v8']) {
    execFileSync(process.execPath, [cli, '-Dlanguage=TypeScript', '--generate-listener', 'false', '--warnings-are-errors', '-o', temp, `grammar/${grammar}.g4`], { cwd: root, stdio: 'inherit' });
    for (const suffix of ['Lexer.ts', 'Parser.ts']) {
      const file = grammar + suffix;
      const generated = readFileSync(join(temp, file));
      const target = join(output, file);
      if (!check) writeFileSync(target, generated);
      else if (!generated.equals(readFileSync(target))) throw new Error(`Stale generated parser: ${file}`);
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
