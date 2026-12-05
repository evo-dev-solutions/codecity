// Integration: GitHub client (mocked fetch) -> model -> layout.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { GitHubClient, GitHubError } from '../../src/github';
import { buildTree, computeStats } from '../../src/model';
import { layoutCity } from '../../src/layout';

class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  get length(): number {
    return this.m.size;
  }
  clear(): void {
    this.m.clear();
  }
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  key(i: number): string | null {
    return [...this.m.keys()][i] ?? null;
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
  setItem(k: string, v: string): void {
    this.m.set(k, v);
  }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

function fakeGitHub(calls: string[]) {
  return async (url: string): Promise<Response> => {
    calls.push(url);
    if (url.endsWith('/repos/acme/demo'))
      return json({
        default_branch: 'trunk',
        description: 'd',
        stargazers_count: 3,
        forks_count: 1,
        html_url: 'https://github.com/acme/demo',
      });
    if (url.includes('/git/trees/trunk')) {
      return json({
        truncated: false,
        tree: [
          { path: 'src', type: 'tree' },
          { path: 'src/a.ts', type: 'blob', size: 10 },
          { path: 'b.md', type: 'blob', size: 5 },
        ],
      });
    }
    if (url.endsWith('/languages')) return json({ TypeScript: 10 });
    return json({ message: 'Not Found' }, 404);
  };
}

describe('GitHubClient', () => {
  test('loads metadata, tree and languages, then caches the result', async () => {
    const calls: string[] = [];
    const steps: string[] = [];
    const storage = new MemoryStorage();
    const client = new GitHubClient(fakeGitHub(calls), storage);
    const repo = await client.loadRepo({ owner: 'acme', name: 'demo' }, (s) => steps.push(s));
    assert.equal(repo.info.branch, 'trunk');
    assert.equal(repo.entries.length, 2);
    assert.deepEqual(repo.info.languages, { TypeScript: 10 });
    assert.equal(steps.length, 3);
    assert.equal(calls.length, 3);

    await client.loadRepo({ owner: 'acme', name: 'demo' });
    assert.equal(calls.length, 3, 'second load must come from cache');

    const root = buildTree(repo.entries);
    const stats = computeStats(root, repo.info.languages);
    const city = layoutCity(root);
    assert.equal(stats.files, 2);
    assert.equal(city.buildings.length, 2);
  });

  test('maps HTTP failures to typed errors', async () => {
    const reset = Math.floor(Date.now() / 1000) + 600;
    const cases: [Response, string][] = [
      [json({ message: 'Not Found' }, 404), 'not-found'],
      [json({ message: 'API rate limit exceeded for 1.2.3.4' }, 403), 'rate-limit'],
      [json({ message: 'x' }, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset) }), 'rate-limit'],
      [json({ message: 'Git Repository is empty.' }, 409), 'empty'],
      [json({ message: 'boom' }, 500), 'unknown'],
    ];
    for (const [res, kind] of cases) {
      const client = new GitHubClient(async () => res.clone(), null);
      await assert.rejects(
        client.loadRepo({ owner: 'a', name: 'b' }),
        (e: unknown) => e instanceof GitHubError && e.kind === kind,
        kind,
      );
    }
    const withReset = new GitHubClient(
      async () => json({}, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset) }),
      null,
    );
    await assert.rejects(
      withReset.loadRepo({ owner: 'a', name: 'b' }),
      (e: unknown) => e instanceof GitHubError && e.resetAt?.getTime() === reset * 1000,
    );
  });

  test('network failures and empty trees', async () => {
    const offline = new GitHubClient(async () => {
      throw new TypeError('Failed to fetch');
    }, null);
    await assert.rejects(
      offline.loadRepo({ owner: 'a', name: 'b' }),
      (e: unknown) => e instanceof GitHubError && e.kind === 'network',
    );
    const empty = new GitHubClient(
      async (url) =>
        url.includes('/git/trees/')
          ? json({ truncated: false, tree: [] })
          : json({ default_branch: 'main', description: null, stargazers_count: 0, forks_count: 0, html_url: '' }),
      null,
    );
    await assert.rejects(
      empty.loadRepo({ owner: 'a', name: 'b' }),
      (e: unknown) => e instanceof GitHubError && e.kind === 'empty',
    );
  });

  test('languages endpoint failure degrades gracefully', async () => {
    const client = new GitHubClient(async (url) => {
      if (url.endsWith('/languages')) return json({ message: 'oops' }, 500);
      return fakeGitHub([])(url);
    }, null);
    const repo = await client.loadRepo({ owner: 'acme', name: 'demo' });
    assert.equal(repo.info.languages, null);
  });

  test('loadFile encodes paths and truncates huge files', async () => {
    let seen = '';
    const client = new GitHubClient(async (url) => {
      seen = url;
      return new Response('x'.repeat(1000));
    }, null);
    const info = {
      owner: 'o',
      name: 'n',
      branch: 'feat/x',
      description: null,
      stars: null,
      forks: null,
      htmlUrl: '',
      languages: null,
      truncated: false,
    };
    const text = await client.loadFile(info, 'dir with space/é.ts', 100);
    assert.equal(seen, 'https://raw.githubusercontent.com/o/n/feat/x/dir%20with%20space/%C3%A9.ts');
    assert.equal(text.length, 100);
  });
});
