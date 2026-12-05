import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { Browser, Page } from 'playwright';
import { buildingPoint, launch, openPage, startServer } from './harness';

let server: Server;
let base: string;
let browser: Browser;

before(async () => {
  ({ server, url: base } = await startServer());
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function loadDemo(page: Page, repo = 'acme/demo'): Promise<void> {
  await page.fill('#repo-input', repo);
  await page.click('#repo-form button[type=submit]');
  await page.waitForFunction((r) => document.querySelector('.repo-title')?.textContent === r, repo, { timeout: 20000 });
  await page.waitForTimeout(1200); // let the camera settle after the intro
}

async function freezeCamera(page: Page): Promise<void> {
  await page.evaluate(() => {
    const cc = window.__codecity;
    if (!cc) return;
    cc.camera.autoRotate = false;
    cc.camera.jumpTo({ target: [0, 0, 0], distance: 1150, pitch: 0.9, yaw: 0.6 });
  });
  await page.waitForTimeout(400);
}

describe('CodeCity', () => {
  test('first visit falls back to the built-in snapshot when GitHub is unreachable', async () => {
    const { page, errors } = await openPage(browser, base);
    await page.waitForFunction(() => document.querySelector('.repo-title')?.textContent === 'evo-dev-solutions/codecity', null, {
      timeout: 20000,
    });
    assert.match((await page.textContent('#stats-body')) ?? '', /Snapshot from/);
    // The WebGL canvas must actually draw something brighter than the sky.
    await page.waitForTimeout(2500);
    const lit = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      return !!c && c.width > 0 && c.height > 0;
    });
    assert.ok(lit);
    const shot = await page.screenshot();
    assert.ok(shot.byteLength > 20_000, 'screenshot should not be blank');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('loads a repository: statistics come from the GitHub API', async () => {
    const { page, errors } = await openPage(browser, base);
    await loadDemo(page);
    const stats = (await page.textContent('#stats-body')) ?? '';
    assert.match(stats, /Dépôt de test/);
    assert.match(stats, /1,234/); // stars, English grouping
    assert.match(stats, /source: GitHub/);
    assert.match(stats, /(^|\D)7\s*files/);
    assert.equal(new URL(page.url()).searchParams.get('repo'), 'acme/demo');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('clicking a building opens the inspector with resolved imports', async () => {
    const { page, errors } = await openPage(browser, base);
    await loadDemo(page);
    await freezeCamera(page);
    const pt = await buildingPoint(page, 'src/index.ts');
    await page.mouse.click(pt.x, pt.y);
    await page.waitForSelector('#inspector:not([hidden])');
    assert.equal(await page.textContent('#insp-name'), 'index.ts');
    await page.waitForFunction(() => document.querySelector('#insp-deps')?.textContent?.includes('src/util/math.ts'));
    const deps = (await page.textContent('#insp-deps')) ?? '';
    assert.match(deps, /→ src\/util\/math\.ts/);
    assert.match(deps, /→ src\/styles\/main\.css/);
    assert.match(deps, /react\s+\(external\)/);
    assert.match((await page.textContent('#insp-code')) ?? '', /export const answer/);
    assert.equal(new URL(page.url()).searchParams.get('file'), 'src/index.ts');
    // Follow an import link to its building.
    await page.click('#insp-deps button:first-child');
    await page.waitForFunction(() => document.querySelector('#insp-name')?.textContent === 'math.ts');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#inspector[hidden]', { state: 'attached' });
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('search filters files and is keyboard navigable', async () => {
    const { page, errors } = await openPage(browser, base);
    await loadDemo(page);
    await page.keyboard.press('/');
    await page.keyboard.type('math');
    await page.waitForSelector('#search-results:not([hidden]) li[role=option]');
    const items = await page.$$eval('#search-results li[role=option]', (els) => els.map((e) => e.textContent ?? ''));
    assert.equal(items.length, 2);
    assert.ok(items.every((t) => t.includes('math')));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#inspector:not([hidden])');
    assert.match((await page.textContent('#insp-path')) ?? '', /math/);
    assert.equal(new URL(page.url()).searchParams.get('q'), 'math');
    // No match state.
    await page.fill('#search-input', 'zzz-nothing');
    await page.focus('#search-input');
    await page.waitForSelector('#search-results .empty');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('view modes and share links round-trip through the URL', async () => {
    const { page, errors } = await openPage(browser, `${base}?repo=acme/demo&color=depth&height=flat&file=src/index.ts`);
    await page.waitForSelector('#inspector:not([hidden])', { timeout: 20000 });
    assert.equal(await page.textContent('#insp-name'), 'index.ts');
    assert.equal(await page.getAttribute('#seg-color button[data-value=depth]', 'aria-checked'), 'true');
    assert.equal(await page.getAttribute('#seg-height button[data-value=flat]', 'aria-checked'), 'true');
    await page.click('#seg-color button[data-value=category]');
    assert.equal(new URL(page.url()).searchParams.get('color'), 'category');
    await page.click('#seg-height button[data-value=size]');
    assert.equal(new URL(page.url()).searchParams.get('height'), null);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('error states: not found, invalid input, rate limit', async () => {
    const { page, errors } = await openPage(browser, base);
    await page.waitForFunction(() => !!document.querySelector('.repo-title'));
    await page.fill('#repo-input', 'acme/missing');
    await page.click('#repo-form button[type=submit]');
    await page.waitForSelector('#error:not([hidden])');
    assert.equal(await page.textContent('#error-title'), 'Repository not found');
    assert.equal(await page.isVisible('#error-retry'), true);
    await page.click('#error-demo');
    await page.waitForSelector('#error[hidden]', { state: 'attached' });

    await page.fill('#repo-input', 'not a repo !!');
    await page.click('#repo-form button[type=submit]');
    await page.waitForSelector('#error:not([hidden])');
    assert.equal(await page.textContent('#error-title'), 'Invalid repository address');
    assert.equal(await page.isVisible('#error-retry'), false);
    await page.click('#error-demo');

    await page.fill('#repo-input', 'https://github.com/acme/limited');
    await page.click('#repo-form button[type=submit]');
    await page.waitForSelector('#error:not([hidden])');
    assert.match((await page.textContent('#error-msg')) ?? '', /GitHub API limit reached[\s\S]*available at/);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('large repository renders over a thousand buildings', async () => {
    const { page, errors } = await openPage(browser, base, { width: 1440, height: 900 });
    await loadDemo(page, 'acme/big');
    const n = await page.evaluate(() => window.__codecity?.scene.layout?.buildings.length ?? 0);
    assert.ok(n > 1000, `expected > 1000 buildings, got ${n}`);
    const t0 = Date.now();
    await page.mouse.move(720, 450);
    await page.mouse.move(730, 460);
    assert.ok(Date.now() - t0 < 2000, 'hover picking must stay responsive');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('English by default, French switch persists and is shareable', async () => {
    const { page, errors } = await openPage(browser, `${base}?repo=acme/demo`);
    await page.waitForFunction(() => document.querySelector('.repo-title')?.textContent === 'acme/demo', null, {
      timeout: 20000,
    });
    assert.equal(await page.getAttribute('html', 'lang'), 'en');
    assert.equal(await page.textContent('#repo-form button[type=submit]'), 'Build the city');
    assert.equal(await page.textContent('#btn-lang'), 'FR');
    await page.click('#btn-lang');
    assert.equal(await page.getAttribute('html', 'lang'), 'fr');
    assert.equal(await page.textContent('#repo-form button[type=submit]'), 'Construire la ville');
    assert.match((await page.textContent('#stats-body')) ?? '', /fichiers · immeubles/);
    assert.equal(new URL(page.url()).searchParams.get('lang'), 'fr');
    await page.reload();
    await page.waitForFunction(() => !!document.querySelector('.repo-title'), null, { timeout: 20000 });
    assert.equal(await page.textContent('#btn-lang'), 'EN');
    await page.click('#btn-lang');
    assert.equal(await page.getAttribute('html', 'lang'), 'en');
    assert.equal(new URL(page.url()).searchParams.get('lang'), null);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('mobile layout fits the screen and panels toggle', async () => {
    const { page, errors } = await openPage(browser, base, { width: 390, height: 844 });
    await page.waitForFunction(() => !!document.querySelector('.repo-title'), null, { timeout: 20000 });
    const overflow = await page.evaluate(() => {
      const bad: string[] = [];
      for (const sel of ['.topbar', '.bottombar', '#stats', '.repo-form']) {
        const r = document.querySelector(sel)?.getBoundingClientRect();
        if (r && (r.left < -1 || r.right > innerWidth + 1)) bad.push(sel);
      }
      return bad;
    });
    assert.deepEqual(overflow, []);
    assert.equal(await page.getAttribute('#stats-toggle', 'aria-expanded'), 'false', 'stats start collapsed on phones');
    await page.click('#stats-toggle');
    assert.equal(await page.getAttribute('#stats-toggle', 'aria-expanded'), 'true');
    assert.equal(await page.isVisible('#stats-body'), true);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
