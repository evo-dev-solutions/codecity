// Language and category detection from file paths.
// Colours follow GitHub Linguist, lifted where needed to stay readable on a dark scene.

export type Category = 'code' | 'test' | 'docs' | 'config' | 'asset' | 'other';

export interface Language {
  readonly name: string;
  readonly color: string;
}

const L = (name: string, color: string): Language => ({ name, color });

const BY_EXT: Readonly<Record<string, Language>> = {
  ts: L('TypeScript', '#3178c6'),
  tsx: L('TypeScript', '#3178c6'),
  mts: L('TypeScript', '#3178c6'),
  cts: L('TypeScript', '#3178c6'),
  js: L('JavaScript', '#f1e05a'),
  jsx: L('JavaScript', '#f1e05a'),
  mjs: L('JavaScript', '#f1e05a'),
  cjs: L('JavaScript', '#f1e05a'),
  py: L('Python', '#4b8bbe'),
  pyi: L('Python', '#4b8bbe'),
  ipynb: L('Jupyter Notebook', '#da5b0b'),
  go: L('Go', '#00add8'),
  rs: L('Rust', '#dea584'),
  java: L('Java', '#b07219'),
  kt: L('Kotlin', '#a97bff'),
  kts: L('Kotlin', '#a97bff'),
  scala: L('Scala', '#c22d40'),
  c: L('C', '#8a8a8a'),
  h: L('C', '#8a8a8a'),
  cc: L('C++', '#f34b7d'),
  cpp: L('C++', '#f34b7d'),
  cxx: L('C++', '#f34b7d'),
  hpp: L('C++', '#f34b7d'),
  hh: L('C++', '#f34b7d'),
  cs: L('C#', '#2da44e'),
  fs: L('F#', '#b845fc'),
  rb: L('Ruby', '#cc342d'),
  php: L('PHP', '#7a86b8'),
  swift: L('Swift', '#f05138'),
  m: L('Objective-C', '#438eff'),
  mm: L('Objective-C', '#438eff'),
  dart: L('Dart', '#00b4ab'),
  lua: L('Lua', '#5c6fd6'),
  zig: L('Zig', '#ec915c'),
  ex: L('Elixir', '#8e5cb2'),
  exs: L('Elixir', '#8e5cb2'),
  erl: L('Erlang', '#c43e70'),
  hs: L('Haskell', '#8f7cc8'),
  ml: L('OCaml', '#ef7a08'),
  clj: L('Clojure', '#db5855'),
  r: L('R', '#4a8fe0'),
  jl: L('Julia', '#a270ba'),
  vue: L('Vue', '#41b883'),
  svelte: L('Svelte', '#ff3e00'),
  astro: L('Astro', '#ff5a03'),
  html: L('HTML', '#e34c26'),
  htm: L('HTML', '#e34c26'),
  css: L('CSS', '#8c6bc8'),
  scss: L('SCSS', '#c6538c'),
  sass: L('Sass', '#c6538c'),
  less: L('Less', '#4d77b8'),
  sh: L('Shell', '#89e051'),
  bash: L('Shell', '#89e051'),
  zsh: L('Shell', '#89e051'),
  ps1: L('PowerShell', '#4f8ad6'),
  sql: L('SQL', '#e38c00'),
  graphql: L('GraphQL', '#e10098'),
  gql: L('GraphQL', '#e10098'),
  proto: L('Protocol Buffers', '#8fb3d9'),
  glsl: L('GLSL', '#7fb2ff'),
  wgsl: L('WGSL', '#7fb2ff'),
  vert: L('GLSL', '#7fb2ff'),
  frag: L('GLSL', '#7fb2ff'),
  wasm: L('WebAssembly', '#654ff0'),
  sol: L('Solidity', '#aa6746'),
  md: L('Markdown', '#5f8dd3'),
  mdx: L('MDX', '#fcb32c'),
  rst: L('reStructuredText', '#8aa4c8'),
  txt: L('Text', '#9aa3ad'),
  tex: L('TeX', '#3d6117'),
  json: L('JSON', '#c9b458'),
  json5: L('JSON', '#c9b458'),
  jsonc: L('JSON', '#c9b458'),
  yml: L('YAML', '#cb171e'),
  yaml: L('YAML', '#cb171e'),
  toml: L('TOML', '#9c4221'),
  xml: L('XML', '#0060ac'),
  ini: L('INI', '#d1dbe0'),
  lock: L('Lockfile', '#6b7280'),
  svg: L('SVG', '#ff9a00'),
  png: L('Image', '#a78bfa'),
  jpg: L('Image', '#a78bfa'),
  jpeg: L('Image', '#a78bfa'),
  gif: L('Image', '#a78bfa'),
  webp: L('Image', '#a78bfa'),
  ico: L('Image', '#a78bfa'),
  avif: L('Image', '#a78bfa'),
  woff: L('Font', '#94a3b8'),
  woff2: L('Font', '#94a3b8'),
  ttf: L('Font', '#94a3b8'),
  otf: L('Font', '#94a3b8'),
};

const BY_NAME: Readonly<Record<string, Language>> = {
  dockerfile: L('Dockerfile', '#4f9fdc'),
  makefile: L('Makefile', '#6fbf4f'),
  cmakelists: L('CMake', '#da3434'),
  gemfile: L('Ruby', '#cc342d'),
  rakefile: L('Ruby', '#cc342d'),
  license: L('Text', '#9aa3ad'),
};

const OTHER: Language = L('Other', '#6b7280');

export function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export function languageOf(path: string): Language {
  const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase();
  const base = name.split('.')[0] ?? '';
  return BY_EXT[extensionOf(path)] ?? BY_NAME[base] ?? OTHER;
}

const TEST_RE = /(^|\/)(__tests__|tests?|spec|specs|e2e|__mocks__|fixtures?)(\/|$)|\.(test|spec)\.[a-z0-9]+$/i;
const DOC_EXT = new Set(['md', 'mdx', 'rst', 'txt', 'tex', 'adoc']);
const CONFIG_EXT = new Set(['json', 'json5', 'jsonc', 'yml', 'yaml', 'toml', 'ini', 'xml', 'lock', 'cfg', 'conf', 'env']);
const ASSET_EXT = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'ico',
  'avif',
  'svg',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'mp3',
  'mp4',
  'wav',
  'pdf',
]);

export function categoryOf(path: string): Category {
  const ext = extensionOf(path);
  const name = path.slice(path.lastIndexOf('/') + 1);
  if (ASSET_EXT.has(ext)) return 'asset';
  if (TEST_RE.test(path)) return 'test';
  if (DOC_EXT.has(ext) || /^(readme|changelog|license|contributing)/i.test(name)) return 'docs';
  if (CONFIG_EXT.has(ext) || name.startsWith('.') || /config|rc$/i.test(name.split('.')[0] ?? '')) return 'config';
  if (languageOf(path) !== OTHER) return 'code';
  return 'other';
}

export const CATEGORY_COLORS: Readonly<Record<Category, string>> = {
  code: '#4cc9f0',
  test: '#80ed99',
  docs: '#ffd166',
  config: '#c77dff',
  asset: '#ff8fab',
  other: '#6b7280',
};

export const CATEGORY_LABELS: Readonly<Record<Category, string>> = {
  code: 'Code',
  test: 'Tests',
  docs: 'Documentation',
  config: 'Configuration',
  asset: 'Ressources',
  other: 'Autres',
};

/** Parse "#rrggbb" into linear-ish [0..1] floats. */
export function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
