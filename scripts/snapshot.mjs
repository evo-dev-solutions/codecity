// Generates src/data/self.json: CodeCity's own source tree, shown instantly on first visit.
import { execFileSync } from 'node:child_process';
import { statSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src/data/self.json');
let files;
try {
  files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n');
} catch {
  files = [];
}
files = files.filter((f) => f && f !== 'src/data/self.json' && existsSync(join(root, f)));
const entries = files.sort().map((f) => [f, statSync(join(root, f)).size]);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), entries }) + '\n');
console.log(`snapshot: ${entries.length} files`);
