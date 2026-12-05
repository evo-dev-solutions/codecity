import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRepoInput, GitHubError } from '../../src/github';
import { buildTree, computeStats, formatBytes, walkFiles } from '../../src/model';
import { categoryOf, extensionOf, hexToRgb, languageOf } from '../../src/languages';
import { heightFor, layoutCity, lotWeight, maxHeightFor, WORLD_SIZE, MIN_HEIGHT } from '../../src/layout';
import { decodeView, encodeView, DEFAULT_VIEW } from '../../src/share';
import { rayBox } from '../../src/render/math';
import { DICTS, detectLang, setLang, t } from '../../src/i18n';

describe('parseRepoInput', () => {
  test('accepts owner/name, URLs, .git suffix and branches', () => {
    assert.deepEqual(parseRepoInput('vuejs/core'), { owner: 'vuejs', name: 'core' });
    assert.deepEqual(parseRepoInput('  https://github.com/facebook/react  '), { owner: 'facebook', name: 'react' });
    assert.deepEqual(parseRepoInput('github.com/denoland/deno.git'), { owner: 'denoland', name: 'deno' });
    assert.deepEqual(parseRepoInput('git@github.com:rust-lang/rust.git'), { owner: 'rust-lang', name: 'rust' });
    assert.deepEqual(parseRepoInput('https://github.com/a/b/tree/feature/x?tab=1'), {
      owner: 'a',
      name: 'b',
      branch: 'feature/x',
    });
    assert.deepEqual(parseRepoInput('https://www.github.com/a/b/'), { owner: 'a', name: 'b' });
  });
  test('rejects malformed input with a typed error', () => {
    for (const bad of ['', 'justone', 'a b/c', '../etc', 'owner/..', '-bad/repo', 'https://gitlab.com']) {
      assert.throws(
        () => parseRepoInput(bad),
        (e: unknown) => e instanceof GitHubError && e.kind === 'invalid',
        bad,
      );
    }
  });
});

describe('languages', () => {
  test('detects language from extension and special file names', () => {
    assert.equal(languageOf('src/app.tsx').name, 'TypeScript');
    assert.equal(languageOf('a/b/script.PY').name, 'Python');
    assert.equal(languageOf('Dockerfile').name, 'Dockerfile');
    assert.equal(languageOf('Makefile').name, 'Makefile');
    assert.equal(languageOf('weird.zzz').name, 'Other');
    assert.equal(extensionOf('.gitignore'), '');
    assert.equal(extensionOf('archive.tar.gz'), 'gz');
  });
  test('categorises files by role', () => {
    assert.equal(categoryOf('src/index.ts'), 'code');
    assert.equal(categoryOf('src/__tests__/a.ts'), 'test');
    assert.equal(categoryOf('src/a.spec.js'), 'test');
    assert.equal(categoryOf('README.md'), 'docs');
    assert.equal(categoryOf('package.json'), 'config');
    assert.equal(categoryOf('.eslintrc'), 'config');
    assert.equal(categoryOf('assets/logo.svg'), 'asset');
  });
  test('hexToRgb', () => {
    assert.deepEqual(hexToRgb('#ff0080'), [1, 0, 128 / 255]);
  });
});

const ENTRIES = [
  { path: 'src/index.ts', size: 1000 },
  { path: 'src/util/math.ts', size: 3000 },
  { path: 'src/util/deep/x/y.ts', size: 10 },
  { path: 'README.md', size: 500 },
  { path: 'package.json', size: 200 },
  { path: 'logo.png', size: 50_000 },
];

describe('model', () => {
  test('builds a sorted directory tree with aggregated sizes', () => {
    const root = buildTree(ENTRIES);
    assert.equal(root.fileCount, 6);
    assert.equal(root.size, 54_710);
    assert.equal(root.children[0]?.kind, 'dir'); // directories first
    const files = [...walkFiles(root)].map((f) => f.path).sort();
    assert.deepEqual(files, ENTRIES.map((e) => e.path).sort());
    const src = root.children.find((c) => c.name === 'src');
    assert.ok(src && src.kind === 'dir' && src.fileCount === 3);
  });
  test('ignores empty paths and clamps negative sizes', () => {
    const root = buildTree([
      { path: '', size: 4 },
      { path: 'a.ts', size: -5 },
      { path: 'dir/', size: 0 },
    ]);
    assert.equal(root.fileCount, 1);
    assert.equal(root.size, 0);
  });
  test('stats use GitHub languages when available, extensions otherwise', () => {
    const root = buildTree(ENTRIES);
    const local = computeStats(root, null);
    assert.equal(local.languagesSource, 'extensions');
    assert.equal(local.files, 6);
    assert.equal(local.directories, 4);
    assert.equal(local.maxDepth, 5);
    assert.equal(local.deepestPath, 'src/util/deep/x/y.ts');
    assert.equal(local.largest[0]?.path, 'logo.png');
    assert.equal(local.languages[0]?.name, 'TypeScript');
    const gh = computeStats(root, { Rust: 900, TypeScript: 100 });
    assert.equal(gh.languagesSource, 'github');
    assert.equal(gh.languages[0]?.name, 'Rust');
    assert.ok(Math.abs((gh.languages[0]?.share ?? 0) - 0.9) < 1e-9);
  });
  test('formatBytes follows the active language', () => {
    setLang('en', false);
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1536), '1.5 KB');
    assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB');
    setLang('fr', false);
    assert.equal(formatBytes(1536), '1,5 Ko');
    assert.equal(formatBytes(5 * 1024 * 1024), '5,0 Mo');
    setLang('en', false);
  });
});

describe('layout', () => {
  const root = buildTree(ENTRIES);
  const city = layoutCity(root, 'size');

  test('one building per file, one district per directory', () => {
    assert.equal(city.buildings.length, 6);
    assert.equal(city.districts.length, 4);
  });
  test('everything stays inside the world bounds', () => {
    const h = WORLD_SIZE / 2 + 1e-6;
    for (const b of city.buildings) {
      assert.ok(b.cx - b.w / 2 >= -h && b.cx + b.w / 2 <= h && b.cz - b.d / 2 >= -h && b.cz + b.d / 2 <= h);
      assert.ok(b.w > 0 && b.d > 0 && b.height >= MIN_HEIGHT);
    }
  });
  test('buildings never overlap', () => {
    const bs = city.buildings;
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const a = bs[i]!;
        const b = bs[j]!;
        const ox = Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 - 1e-6;
        const oz = Math.abs(a.cz - b.cz) < (a.d + b.d) / 2 - 1e-6;
        assert.ok(!(ox && oz), `${a.file.path} overlaps ${b.file.path}`);
      }
    }
  });
  test('buildings sit on top of their district plate', () => {
    const deep = city.buildings.find((b) => b.file.path === 'src/util/deep/x/y.ts');
    const top = city.buildings.find((b) => b.file.path === 'README.md');
    assert.ok(deep && top && deep.base > top.base);
  });
  test('height grows with size and flat mode flattens', () => {
    assert.ok(heightFor(10_000, 100_000, 'size') > heightFor(100, 100_000, 'size'));
    assert.ok(heightFor(10_000_000, 100_000, 'size') <= heightFor(100_000, 100_000, 'size') * 1.6, 'outliers are capped');
    assert.equal(heightFor(10_000, 100_000, 'flat'), MIN_HEIGHT);
    assert.ok(lotWeight(1_000_000) > lotWeight(10));
    assert.ok(maxHeightFor(20) > maxHeightFor(50_000));
  });
});

describe('share', () => {
  test('round-trips a view and drops defaults', () => {
    const v = { repo: 'vuejs/core@main', color: 'depth' as const, height: 'flat' as const, query: 'router', file: 'src/a.ts' };
    assert.deepEqual(decodeView(encodeView(v)), v);
    assert.equal(encodeView(DEFAULT_VIEW), '');
  });
  test('sanitises hostile parameters', () => {
    const v = decodeView('?repo=<script>&color=evil&height=tall&q=' + 'x'.repeat(500));
    assert.equal(v.repo, null);
    assert.equal(v.color, 'language');
    assert.equal(v.height, 'size');
    assert.equal(v.query.length, 120);
  });
});

describe('picking', () => {
  test('ray/box slab test', () => {
    const ray = { origin: [0, 10, -10] as [number, number, number], dir: [0, 0, 1] as [number, number, number] };
    assert.equal(rayBox(ray, [-1, 0, -1], [1, 20, 1]), 9);
    assert.equal(rayBox(ray, [5, 0, -1], [6, 20, 1]), null);
    const inside = { origin: [0, 5, 0] as [number, number, number], dir: [1, 0, 0] as [number, number, number] };
    assert.equal(rayBox(inside, [-1, 0, -1], [1, 20, 1]), 1);
  });
});

describe('i18n', () => {
  test('English by default, French on request', () => {
    assert.equal(detectLang(''), 'en');
    assert.equal(detectLang('?lang=fr'), 'fr');
    assert.equal(detectLang('?lang=de'), 'en');
  });
  test('both dictionaries define exactly the same keys', () => {
    assert.deepEqual(Object.keys(DICTS.fr).sort(), Object.keys(DICTS.en).sort());
    for (const [k, v] of Object.entries(DICTS.fr)) assert.ok(v.trim().length > 0, k);
  });
  test('interpolation', () => {
    setLang('en', false);
    assert.equal(t('stats.branch', { branch: 'main' }), 'branch main');
    setLang('fr', false);
    assert.equal(t('stats.branch', { branch: 'main' }), 'branche main');
    setLang('en', false);
  });
});
