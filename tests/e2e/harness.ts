// E2E harness: static server for dist/ + Chromium with a mocked GitHub API.
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';

const ROOT = join(import.meta.dirname, '../..');
const DIST = join(ROOT, 'dist');
const FIX = join(ROOT, 'tests/fixtures');
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.map': 'application/json',
};

export function startServer(): Promise<{ url: string; server: Server }> {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/'));
    let file = join(DIST, path);
    if (!file.startsWith(DIST)) return void res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) return void res.writeHead(404).end('not found');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ url: `http://127.0.0.1:${port}/`, server });
    }),
  );
}

export function launch(): Promise<Browser> {
  return chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
}

const fixture = (name: string): string => readFileSync(join(FIX, name), 'utf8');

export const RAW_INDEX =
  "import { add } from './util/math';\nimport React from 'react';\nimport './styles/main.css';\n\nexport const answer = add(40, 2);\n";

/** Mock GitHub so tests are deterministic and never hit the network. */
export async function mockGitHub(page: Page): Promise<void> {
  await page.route('https://api.github.com/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    // Mirror GitHub's CORS behaviour: rate-limit headers are explicitly exposed to browsers.
    const json = (body: string, status = 200, headers: Record<string, string> = {}): Promise<void> =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: {
          'access-control-allow-origin': '*',
          'access-control-expose-headers': 'x-ratelimit-limit, x-ratelimit-remaining, x-ratelimit-reset',
          ...headers,
        },
        body,
      });
    if (p.startsWith('/repos/facebook/react')) return route.abort('internetdisconnected');
    if (p.startsWith('/repos/acme/missing')) return json('{"message":"Not Found"}', 404);
    if (p.startsWith('/repos/acme/limited')) {
      return json('{"message":"API rate limit exceeded"}', 403, {
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1800),
      });
    }
    const m = /^\/repos\/acme\/(demo|big)(\/.*)?$/.exec(p);
    if (!m) return json('{"message":"Not Found"}', 404);
    const rest = m[2] ?? '';
    if (rest === '') return json(fixture('repo.json'));
    if (rest.startsWith('/git/trees/')) return json(fixture(m[1] === 'big' ? 'tree-large.json' : 'tree-small.json'));
    if (rest === '/languages') return json(fixture('languages.json'));
    return json('{"message":"Not Found"}', 404);
  });
  await page.route('https://raw.githubusercontent.com/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === '/acme/demo/main/src/index.ts') return route.fulfill({ status: 200, contentType: 'text/plain', body: RAW_INDEX });
    return route.fulfill({ status: 404, body: 'Not Found' });
  });
}

export interface Watched {
  page: Page;
  errors: string[];
}

export async function openPage(browser: Browser, url: string, viewport = { width: 1280, height: 800 }): Promise<Watched> {
  const page = await browser.newPage({ viewport });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|GPU stall/.test(m.text()))
      errors.push(m.text());
  });
  await mockGitHub(page);
  await page.goto(url);
  return { page, errors };
}

/** Screen position of the building for a given file path. */
export async function buildingPoint(page: Page, path: string): Promise<{ x: number; y: number }> {
  const pt = await page.evaluate((p) => {
    const cc = window.__codecity;
    if (!cc?.scene.layout) return null;
    const i = cc.scene.layout.buildings.findIndex((b) => b.file.path === p);
    return i < 0 ? null : cc.project(i);
  }, path);
  if (!pt) throw new Error(`building not visible: ${path}`);
  return { x: pt[0], y: pt[1] };
}
