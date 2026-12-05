// Static import extraction and resolution against the repository's file list.
// Only local (in-repo) dependencies can be resolved; package imports are reported as external.

export interface ImportRef {
  readonly spec: string;
  readonly target: string | null; // resolved repository path, or null if external/unresolved
}

const JS_EXTS = ['', '.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '.vue', '.svelte', '.json', '.d.ts'];
const JS_INDEX = ['/index.ts', '/index.tsx', '/index.js', '/index.jsx', '/index.mjs', '/index.vue'];

type Family = 'js' | 'css' | 'py' | 'rs' | 'go' | 'c' | null;

export function familyOf(path: string): Family {
  const ext = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  if (['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs', 'vue', 'svelte', 'astro'].includes(ext)) return 'js';
  if (['css', 'scss', 'sass', 'less'].includes(ext)) return 'css';
  if (ext === 'py') return 'py';
  if (ext === 'rs') return 'rs';
  if (ext === 'go') return 'go';
  if (['c', 'h', 'cc', 'cpp', 'hpp', 'cxx', 'hh'].includes(ext)) return 'c';
  return null;
}

export function extractSpecifiers(source: string, family: Family): string[] {
  const out = new Set<string>();
  const add = (re: RegExp, group = 1): void => {
    for (const m of source.matchAll(re)) {
      const v = m[group];
      if (v) out.add(v);
    }
  };
  switch (family) {
    case 'js':
      add(/\bimport\s+(?:type\s+)?(?:[\w*{}\s,$]+\s+from\s+)?['"]([^'"\n]+)['"]/g);
      add(/\bexport\s+(?:type\s+)?(?:\*|\{[^}]*\})(?:\s+as\s+\w+)?\s+from\s+['"]([^'"\n]+)['"]/g);
      add(/\b(?:require|import)\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g);
      break;
    case 'css':
      add(/@(?:import|use|forward)\s+(?:url\()?['"]([^'"\n]+)['"]/g);
      break;
    case 'py':
      add(/^\s*from\s+([.\w]+)\s+import\b/gm);
      add(/^\s*import\s+([\w.]+)/gm);
      break;
    case 'rs':
      add(/^\s*(?:pub\s+)?mod\s+(\w+)\s*;/gm);
      break;
    case 'go': {
      for (const block of source.matchAll(/^import\s*\(([\s\S]*?)\)/gm)) {
        for (const m of (block[1] ?? '').matchAll(/"([^"\n]+)"/g)) if (m[1]) out.add(m[1]);
      }
      add(/^import\s+(?:\w+\s+)?"([^"\n]+)"/gm);
      break;
    }
    case 'c':
      add(/^\s*#\s*include\s+"([^"\n]+)"/gm);
      break;
    default:
      break;
  }
  return [...out];
}

function dirname(path: string): string {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

export function joinPath(base: string, rel: string): string | null {
  const parts = base ? base.split('/') : [];
  for (const seg of rel.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (parts.length === 0) return null;
      parts.pop();
    } else parts.push(seg);
  }
  return parts.join('/');
}

export function resolveImport(spec: string, from: string, family: Family, files: ReadonlySet<string>): string | null {
  const dir = dirname(from);
  const tryAll = (base: string | null, exts: readonly string[], index: readonly string[] = []): string | null => {
    if (base === null) return null;
    for (const e of exts) if (files.has(base + e)) return base + e;
    for (const i of index) if (files.has(base + i)) return base + i;
    return null;
  };

  switch (family) {
    case 'js': {
      if (spec.startsWith('.') || spec.startsWith('/')) {
        return tryAll(spec.startsWith('/') ? joinPath('', spec) : joinPath(dir, spec), JS_EXTS, JS_INDEX);
      }
      // Monorepo workspaces: "shared/utils" -> packages/shared/utils(.ts|/src/index.ts…).
      if (spec.startsWith('@') && spec.split('/').length < 2) return null;
      const name = spec.startsWith('@') ? spec.split('/').slice(1).join('/') : spec;
      for (const root of ['packages', 'libs', 'apps']) {
        const hit =
          tryAll(joinPath(root, name), JS_EXTS, JS_INDEX) ??
          (name.includes('/') ? null : tryAll(joinPath(root, `${name}/src`), [], JS_INDEX));
        if (hit) return hit;
      }
      return null;
    }
    case 'css': {
      if (/^(https?:)?\/\//.test(spec)) return null;
      const base = joinPath(dir, spec);
      if (base === null) return null;
      const partial = joinPath(dirname(base), '_' + base.slice(base.lastIndexOf('/') + 1));
      return tryAll(base, ['', '.css', '.scss', '.sass', '.less']) ?? tryAll(partial, ['.scss', '.sass']);
    }
    case 'py': {
      const dots = /^\.+/.exec(spec)?.[0].length ?? 0;
      const mod = spec.slice(dots).replace(/\./g, '/');
      let base: string | null = dir;
      for (let i = 1; i < dots; i++) base = base === null ? null : joinPath(base, '..');
      const candidates = dots > 0 ? [joinPath(base ?? '', mod)] : [mod, joinPath(dir, mod)];
      for (const c of candidates) {
        const hit = tryAll(c, ['.py'], ['/__init__.py']);
        if (hit) return hit;
      }
      return null;
    }
    case 'rs':
      return tryAll(joinPath(dir, spec), ['.rs'], ['/mod.rs']);
    case 'c':
      return tryAll(joinPath(dir, spec), ['']);
    default:
      return null;
  }
}

export function analyzeImports(source: string, from: string, files: ReadonlySet<string>): ImportRef[] {
  const family = familyOf(from);
  if (!family) return [];
  return extractSpecifiers(source, family).map((spec) => ({ spec, target: resolveImport(spec, from, family, files) }));
}
