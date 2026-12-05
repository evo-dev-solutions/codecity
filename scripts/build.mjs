// Production build: bundle + minify TypeScript with esbuild, copy static files into dist/.
import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const watch = process.argv.includes('--watch');

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'assets'), { recursive: true });

const options = {
  entryPoints: [join(root, 'src/main.ts')],
  bundle: true,
  format: 'esm',
  target: ['es2022', 'chrome100', 'safari15', 'firefox100'],
  outfile: join(dist, 'assets/app.js'),
  minify: !watch,
  sourcemap: true,
  legalComments: 'eof',
  logLevel: 'info',
};

for (const f of ['index.html', 'styles.css']) cpSync(join(root, f), join(dist, f));
if (existsSync(join(root, 'public'))) cpSync(join(root, 'public'), dist, { recursive: true });

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log('watching…');
} else {
  await esbuild.build(options);
  // Cache-bust the bundle reference.
  const hash = Date.now().toString(36);
  const html = readFileSync(join(dist, 'index.html'), 'utf8')
    .replace('assets/app.js', `assets/app.js?v=${hash}`)
    .replace('styles.css', `styles.css?v=${hash}`);
  writeFileSync(join(dist, 'index.html'), html);
}
