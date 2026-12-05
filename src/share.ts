// Shareable view state encoded in the URL query string.
import type { HeightMode } from './layout';

export type ColorMode = 'language' | 'category' | 'depth';

export interface ViewState {
  repo: string | null; // "owner/name" or "owner/name@branch"; null = built-in snapshot
  color: ColorMode;
  height: HeightMode;
  query: string;
  file: string | null;
}

export const DEFAULT_VIEW: ViewState = { repo: null, color: 'language', height: 'size', query: '', file: null };

const COLORS: readonly ColorMode[] = ['language', 'category', 'depth'];
const HEIGHTS: readonly HeightMode[] = ['size', 'flat'];

export function decodeView(search: string): ViewState {
  const q = new URLSearchParams(search);
  const color = q.get('color') as ColorMode | null;
  const height = q.get('height') as HeightMode | null;
  const repo = q.get('repo');
  return {
    repo: repo && /^[\w.-]+\/[\w.-]+(@[\w./-]+)?$/.test(repo) ? repo : null,
    color: color && COLORS.includes(color) ? color : DEFAULT_VIEW.color,
    height: height && HEIGHTS.includes(height) ? height : DEFAULT_VIEW.height,
    query: (q.get('q') ?? '').slice(0, 120),
    file: q.get('file')?.slice(0, 500) ?? null,
  };
}

export function encodeView(v: ViewState): string {
  const q = new URLSearchParams();
  if (v.repo) q.set('repo', v.repo);
  if (v.color !== DEFAULT_VIEW.color) q.set('color', v.color);
  if (v.height !== DEFAULT_VIEW.height) q.set('height', v.height);
  if (v.query) q.set('q', v.query);
  if (v.file) q.set('file', v.file);
  // Keep slashes readable in shared links (owner/repo, file paths).
  const s = q.toString().replace(/%2F/gi, '/');
  return s ? `?${s}` : '';
}
