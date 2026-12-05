import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeImports, extractSpecifiers, joinPath, resolveImport } from '../../src/deps';

const FILES = new Set([
  'packages/shared/ReactSymbols.js',
  'packages/scheduler/src/index.js',
  'packages/ui/src/Button.tsx',
  'src/index.ts',
  'src/util/math.ts',
  'src/util/index.ts',
  'src/components/Button.tsx',
  'src/styles/_vars.scss',
  'src/styles/main.scss',
  'pkg/__init__.py',
  'pkg/core.py',
  'pkg/sub/helpers.py',
  'app/main.py',
  'crate/src/lib.rs',
  'crate/src/net.rs',
  'crate/src/io/mod.rs',
  'native/a.c',
  'native/a.h',
]);

describe('extractSpecifiers', () => {
  test('JavaScript / TypeScript forms', () => {
    const src = `
      import a from './a';
      import { b, c } from "../b";
      import type { T } from './types';
      import * as ns from '@scope/pkg';
      import './side-effect.css';
      export { x } from './x';
      export * from './all';
      const lazy = import('./lazy');
      const cjs = require('./cjs');
    `;
    assert.deepEqual(
      extractSpecifiers(src, 'js').sort(),
      ['../b', './a', './all', './cjs', './lazy', './side-effect.css', './types', './x', '@scope/pkg'].sort(),
    );
  });
  test('Python, Rust, Go, C, CSS', () => {
    assert.deepEqual(extractSpecifiers('from .core import x\nimport os.path\nfrom ..sub import y', 'py').sort(), [
      '..sub',
      '.core',
      'os.path',
    ]);
    assert.deepEqual(extractSpecifiers('mod net;\npub mod io;\nuse std::fs;', 'rs').sort(), ['io', 'net']);
    assert.deepEqual(extractSpecifiers('import (\n  "fmt"\n  "github.com/x/y"\n)\nimport "os"', 'go').sort(), [
      'fmt',
      'github.com/x/y',
      'os',
    ]);
    assert.deepEqual(extractSpecifiers('#include "a.h"\n#include <stdio.h>', 'c'), ['a.h']);
    assert.deepEqual(extractSpecifiers('@use "vars";\n@import url("theme.css");', 'css').sort(), ['theme.css', 'vars']);
  });
});

describe('resolveImport', () => {
  test('JS: extensions, index files, parent dirs, packages', () => {
    assert.equal(resolveImport('./util/math', 'src/index.ts', 'js', FILES), 'src/util/math.ts');
    assert.equal(resolveImport('./util', 'src/index.ts', 'js', FILES), 'src/util/index.ts');
    assert.equal(resolveImport('../util/math', 'src/components/Button.tsx', 'js', FILES), 'src/util/math.ts');
    assert.equal(resolveImport('react', 'src/index.ts', 'js', FILES), null);
    assert.equal(resolveImport('../../../../escape', 'src/index.ts', 'js', FILES), null);
  });
  test('JS: monorepo workspace aliases', () => {
    assert.equal(resolveImport('shared/ReactSymbols', 'packages/react/src/x.js', 'js', FILES), 'packages/shared/ReactSymbols.js');
    assert.equal(resolveImport('scheduler', 'packages/react/src/x.js', 'js', FILES), 'packages/scheduler/src/index.js');
    assert.equal(resolveImport('@acme/ui/src/Button', 'apps/web/a.ts', 'js', FILES), 'packages/ui/src/Button.tsx');
    assert.equal(resolveImport('@scope', 'a.ts', 'js', FILES), null);
    assert.equal(resolveImport('left-pad', 'a.ts', 'js', FILES), null);
  });
  test('SCSS partials, Python packages, Rust modules, C headers', () => {
    assert.equal(resolveImport('vars', 'src/styles/main.scss', 'css', FILES), 'src/styles/_vars.scss');
    assert.equal(resolveImport('.core', 'pkg/sub/helpers.py', 'py', FILES), null);
    assert.equal(resolveImport('..core', 'pkg/sub/helpers.py', 'py', FILES), 'pkg/core.py');
    assert.equal(resolveImport('pkg.sub.helpers', 'app/main.py', 'py', FILES), 'pkg/sub/helpers.py');
    assert.equal(resolveImport('pkg', 'app/main.py', 'py', FILES), 'pkg/__init__.py');
    assert.equal(resolveImport('net', 'crate/src/lib.rs', 'rs', FILES), 'crate/src/net.rs');
    assert.equal(resolveImport('io', 'crate/src/lib.rs', 'rs', FILES), 'crate/src/io/mod.rs');
    assert.equal(resolveImport('a.h', 'native/a.c', 'c', FILES), 'native/a.h');
  });
  test('joinPath refuses to climb above the root', () => {
    assert.equal(joinPath('a/b', '../c'), 'a/c');
    assert.equal(joinPath('', '../x'), null);
  });
});

describe('analyzeImports', () => {
  test('returns resolved and external references', () => {
    const refs = analyzeImports("import x from './util/math';\nimport y from 'lodash';", 'src/index.ts', FILES);
    assert.deepEqual(refs, [
      { spec: './util/math', target: 'src/util/math.ts' },
      { spec: 'lodash', target: null },
    ]);
  });
  test('unsupported languages yield nothing', () => {
    assert.deepEqual(analyzeImports('anything', 'notes.txt', FILES), []);
  });
});
