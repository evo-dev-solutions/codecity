// Minimal, typed GitHub REST client (unauthenticated, public repositories only).
import type { FileEntry, RepoInfo } from './model';

export interface RepoRef {
  readonly owner: string;
  readonly name: string;
  readonly branch?: string;
}

export type GitHubErrorKind = 'invalid' | 'not-found' | 'rate-limit' | 'empty' | 'network' | 'unknown';

export class GitHubError extends Error {
  constructor(
    readonly kind: GitHubErrorKind,
    message: string,
    readonly resetAt: Date | null = null,
  ) {
    super(message);
    this.name = 'GitHubError';
  }
}

const NAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;

/** Accepts "owner/repo", full GitHub URLs (with /tree/<branch>), or a trailing ".git". */
export function parseRepoInput(raw: string): RepoRef {
  let s = raw.trim();
  if (!s) throw new GitHubError('invalid', 'Saisis un dépôt, par exemple « vuejs/core ».');
  s = s.replace(/^git@github\.com:/i, '').replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '');
  s = s.replace(/[?#].*$/, '').replace(/\/+$/, '');
  const parts = s.split('/');
  const owner = parts[0] ?? '';
  const name = (parts[1] ?? '').replace(/\.git$/i, '');
  if (!NAME_RE.test(owner) || !REPO_RE.test(name) || name === '.' || name === '..') {
    throw new GitHubError('invalid', 'Format attendu : propriétaire/dépôt ou une URL github.com.');
  }
  const branch = parts[2] === 'tree' && parts.length > 3 ? parts.slice(3).join('/') : undefined;
  return branch ? { owner, name, branch } : { owner, name };
}

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

interface RawRepo {
  default_branch: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  html_url: string;
}
interface RawTree {
  truncated: boolean;
  tree: { path: string; type: string; size?: number }[];
}

export interface LoadedRepo {
  readonly info: RepoInfo;
  readonly entries: FileEntry[];
}

const CACHE_TTL_MS = 60 * 60 * 1000;
const API = 'https://api.github.com';

export class GitHubClient {
  constructor(
    private readonly fetcher: Fetcher = (i, init) => fetch(i, init),
    private readonly storage: Storage | null = safeStorage(),
  ) {}

  async loadRepo(ref: RepoRef, onStep?: (step: string) => void): Promise<LoadedRepo> {
    const key = `codecity:v1:${ref.owner}/${ref.name}@${ref.branch ?? ''}`.toLowerCase();
    const cached = this.readCache(key);
    if (cached) return cached;

    onStep?.('Lecture des métadonnées du dépôt');
    const repo = await this.getJson<RawRepo>(`/repos/${ref.owner}/${ref.name}`);
    const branch = ref.branch ?? repo.default_branch;

    onStep?.("Téléchargement de l'arborescence");
    const tree = await this.getJson<RawTree>(
      `/repos/${ref.owner}/${ref.name}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    );
    const entries: FileEntry[] = tree.tree.filter((e) => e.type === 'blob').map((e) => ({ path: e.path, size: e.size ?? 0 }));
    if (entries.length === 0) throw new GitHubError('empty', 'Ce dépôt ne contient aucun fichier.');

    onStep?.('Analyse des langages');
    let languages: Record<string, number> | null = null;
    try {
      languages = await this.getJson<Record<string, number>>(`/repos/${ref.owner}/${ref.name}/languages`);
    } catch (err) {
      // Non-essential: keep `languages` null and fall back to the extension-based estimate.
      if (err instanceof GitHubError && err.kind === 'rate-limit') throw err;
    }

    const result: LoadedRepo = {
      info: {
        owner: ref.owner,
        name: ref.name,
        branch,
        description: repo.description,
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        htmlUrl: repo.html_url,
        languages,
        truncated: tree.truncated,
      },
      entries,
    };
    this.writeCache(key, result);
    return result;
  }

  /** Raw file contents (raw.githubusercontent.com is not subject to the REST rate limit). */
  async loadFile(info: RepoInfo, path: string, maxBytes = 400_000): Promise<string> {
    const enc = (s: string): string => s.split('/').map(encodeURIComponent).join('/');
    const url = `https://raw.githubusercontent.com/${info.owner}/${info.name}/${enc(info.branch)}/${enc(path)}`;
    let res: Response;
    try {
      res = await this.fetcher(url);
    } catch {
      throw new GitHubError('network', 'Impossible de joindre GitHub.');
    }
    if (!res.ok) throw new GitHubError(res.status === 404 ? 'not-found' : 'unknown', `Fichier indisponible (${res.status}).`);
    const text = await res.text();
    return text.length > maxBytes ? text.slice(0, maxBytes) : text;
  }

  private async getJson<T>(path: string): Promise<T> {
    let res: Response;
    try {
      res = await this.fetcher(API + path, { headers: { Accept: 'application/vnd.github+json' } });
    } catch {
      throw new GitHubError('network', "Connexion à l'API GitHub impossible. Vérifie ta connexion.");
    }
    if (res.ok) return (await res.json()) as T;
    const remaining = res.headers.get('x-ratelimit-remaining');
    const reset = res.headers.get('x-ratelimit-reset');
    let message = '';
    try {
      message = String(((await res.clone().json()) as { message?: unknown }).message ?? '');
    } catch {
      /* non-JSON error body */
    }
    if (res.status === 429 || (res.status === 403 && (remaining === '0' || /rate limit/i.test(message)))) {
      const resetAt = reset ? new Date(Number(reset) * 1000) : null;
      throw new GitHubError('rate-limit', "Limite de l'API GitHub atteinte (60 requêtes par heure sans compte).", resetAt);
    }
    if (res.status === 404) throw new GitHubError('not-found', 'Dépôt introuvable. Vérifie le nom, ou il est peut-être privé.');
    if (res.status === 409) throw new GitHubError('empty', 'Ce dépôt est vide.');
    throw new GitHubError('unknown', `Erreur GitHub inattendue (${res.status}).`);
  }

  private readCache(key: string): LoadedRepo | null {
    try {
      const raw = this.storage?.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { t: number; v: LoadedRepo };
      return Date.now() - parsed.t < CACHE_TTL_MS ? parsed.v : null;
    } catch {
      return null;
    }
  }

  private writeCache(key: string, value: LoadedRepo): void {
    try {
      this.storage?.setItem(key, JSON.stringify({ t: Date.now(), v: value }));
    } catch {
      /* quota exceeded or storage disabled: caching is optional */
    }
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
