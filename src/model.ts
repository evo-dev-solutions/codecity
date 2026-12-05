// Repository model: flat file list -> directory tree + statistics.
import { getLang, locale } from './i18n';
import { categoryOf, languageOf, type Category } from './languages';

export interface FileEntry {
  readonly path: string;
  readonly size: number;
}

export interface FileNode {
  readonly kind: 'file';
  readonly path: string;
  readonly name: string;
  readonly size: number;
  readonly depth: number;
  readonly language: string;
  readonly color: string;
  readonly category: Category;
}

export interface DirNode {
  readonly kind: 'dir';
  readonly path: string;
  readonly name: string;
  readonly depth: number;
  readonly children: TreeNode[];
  size: number;
  fileCount: number;
}

export type TreeNode = FileNode | DirNode;

export interface RepoInfo {
  readonly owner: string;
  readonly name: string;
  readonly branch: string;
  readonly description: string | null;
  readonly stars: number | null;
  readonly forks: number | null;
  readonly htmlUrl: string;
  /** Bytes per language as reported by GitHub; null when estimated locally. */
  readonly languages: Readonly<Record<string, number>> | null;
  readonly truncated: boolean;
  readonly snapshotNote?: string;
}

export interface LanguageShare {
  readonly name: string;
  readonly bytes: number;
  readonly share: number;
  readonly color: string;
}

export interface RepoStats {
  readonly files: number;
  readonly directories: number;
  readonly bytes: number;
  readonly maxDepth: number;
  readonly deepestPath: string;
  readonly largest: readonly FileNode[];
  readonly languages: readonly LanguageShare[];
  readonly languagesSource: 'github' | 'extensions';
  readonly categories: Readonly<Record<Category, number>>;
}

export function buildTree(entries: readonly FileEntry[]): DirNode {
  const root: DirNode = { kind: 'dir', path: '', name: '/', depth: 0, children: [], size: 0, fileCount: 0 };
  const dirs = new Map<string, DirNode>([['', root]]);

  const dirFor = (path: string): DirNode => {
    const existing = dirs.get(path);
    if (existing) return existing;
    const cut = path.lastIndexOf('/');
    const parent = dirFor(cut < 0 ? '' : path.slice(0, cut));
    const node: DirNode = {
      kind: 'dir',
      path,
      name: path.slice(cut + 1),
      depth: parent.depth + 1,
      children: [],
      size: 0,
      fileCount: 0,
    };
    parent.children.push(node);
    dirs.set(path, node);
    return node;
  };

  for (const entry of entries) {
    if (!entry.path || entry.path.endsWith('/')) continue;
    const cut = entry.path.lastIndexOf('/');
    const parent = dirFor(cut < 0 ? '' : entry.path.slice(0, cut));
    const lang = languageOf(entry.path);
    parent.children.push({
      kind: 'file',
      path: entry.path,
      name: entry.path.slice(cut + 1),
      size: Math.max(0, entry.size || 0),
      depth: parent.depth + 1,
      language: lang.name,
      color: lang.color,
      category: categoryOf(entry.path),
    });
  }

  // Aggregate sizes bottom-up and sort children for a stable, readable layout.
  const aggregate = (dir: DirNode): void => {
    dir.size = 0;
    dir.fileCount = 0;
    for (const child of dir.children) {
      if (child.kind === 'dir') {
        aggregate(child);
        dir.size += child.size;
        dir.fileCount += child.fileCount;
      } else {
        dir.size += child.size;
        dir.fileCount += 1;
      }
    }
    dir.children.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1));
  };
  aggregate(root);
  return root;
}

export function* walkFiles(node: TreeNode): Generator<FileNode> {
  if (node.kind === 'file') {
    yield node;
    return;
  }
  for (const child of node.children) yield* walkFiles(child);
}

export function* walkDirs(node: DirNode): Generator<DirNode> {
  yield node;
  for (const child of node.children) if (child.kind === 'dir') yield* walkDirs(child);
}

export function computeStats(root: DirNode, githubLanguages: Readonly<Record<string, number>> | null): RepoStats {
  const categories: Record<Category, number> = { code: 0, test: 0, docs: 0, config: 0, asset: 0, other: 0 };
  const byLang = new Map<string, { bytes: number; color: string }>();
  const colorOf = new Map<string, string>();
  const files: FileNode[] = [];
  let maxDepth = 0;
  let deepestPath = '';

  for (const f of walkFiles(root)) {
    files.push(f);
    categories[f.category] += 1;
    colorOf.set(f.language, f.color);
    if (f.depth > maxDepth) {
      maxDepth = f.depth;
      deepestPath = f.path;
    }
    if (f.category === 'code' || f.category === 'test') {
      const cur = byLang.get(f.language) ?? { bytes: 0, color: f.color };
      cur.bytes += f.size;
      byLang.set(f.language, cur);
    }
  }

  let directories = -1; // exclude the synthetic root
  for (const _ of walkDirs(root)) directories += 1;

  let languages: LanguageShare[];
  let languagesSource: RepoStats['languagesSource'];
  if (githubLanguages && Object.keys(githubLanguages).length > 0) {
    const total = Object.values(githubLanguages).reduce((a, b) => a + b, 0) || 1;
    languages = Object.entries(githubLanguages).map(([name, bytes]) => ({
      name,
      bytes,
      share: bytes / total,
      color: colorOf.get(name) ?? '#6b7280',
    }));
    languagesSource = 'github';
  } else {
    const total = [...byLang.values()].reduce((a, b) => a + b.bytes, 0) || 1;
    languages = [...byLang.entries()].map(([name, v]) => ({ name, bytes: v.bytes, share: v.bytes / total, color: v.color }));
    languagesSource = 'extensions';
  }
  languages.sort((a, b) => b.bytes - a.bytes);

  return {
    files: files.length,
    directories: Math.max(0, directories),
    bytes: root.size,
    maxDepth,
    deepestPath,
    largest: [...files].sort((a, b) => b.size - a.size).slice(0, 5),
    languages,
    languagesSource,
    categories,
  };
}

export function formatBytes(bytes: number): string {
  const fr = getLang() === 'fr';
  const units = fr ? ['o', 'Ko', 'Mo', 'Go'] : ['B', 'KB', 'MB', 'GB'];
  if (bytes < 1024) return `${bytes} ${units[0]}`;
  let v = bytes / 1024;
  let i = 1;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toLocaleString(locale(), { minimumFractionDigits: v < 10 ? 1 : 0, maximumFractionDigits: v < 10 ? 1 : 0 })} ${units[i]}`;
}

export function formatCount(n: number): string {
  return n.toLocaleString(locale());
}
