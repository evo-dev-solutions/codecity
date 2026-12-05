// Regenerates the README screenshots from CodeCity's own bundled snapshot (no network needed).
// Usage: npm run build && npx tsx scripts/screenshots.ts
import { readFileSync } from 'node:fs';
import { buildingPoint, launch, openPage, startServer } from '../tests/e2e/harness';

const { server, url } = await startServer();
const browser = await launch();
try {
  const { page } = await openPage(browser, url, { width: 1567, height: 784 });
  await page.waitForFunction(() => /codecity/.test(document.querySelector('.repo-title')?.textContent ?? ''), null, {
    timeout: 30000,
  });
  // Serve this repository's real file contents for the inspector preview and import links.
  await page.route('https://raw.githubusercontent.com/evo-dev-solutions/codecity/**', (route) => {
    const path = new URL(route.request().url()).pathname.split('/').slice(4).join('/');
    try {
      return route.fulfill({
        status: 200,
        contentType: 'text/plain',
        headers: { 'access-control-allow-origin': '*' },
        body: readFileSync(path),
      });
    } catch {
      return route.fulfill({ status: 404, body: '' });
    }
  });
  await page.evaluate(() => {
    const c = window.__codecity!;
    c.camera.autoRotate = false;
  });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/screenshot-city.jpg', type: 'jpeg', quality: 85, timeout: 120000 });
  const pt = await buildingPoint(page, 'src/main.ts');
  await page.mouse.click(pt.x, pt.y);
  await page.waitForSelector('#inspector:not([hidden])');
  await page
    .waitForFunction(
      () =>
        /main/.test(document.querySelector('#inspector')?.textContent ?? '') &&
        !!document.querySelector('#inspector pre, #inspector code'),
      null,
      { timeout: 15000 },
    )
    .catch(() => undefined);
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const c = window.__codecity!;
    c.camera.jumpTo({ distance: c.camera.pose.distance * 2.6, pitch: 0.75, yaw: c.camera.pose.yaw + 0.5 });
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/screenshot-inspector.jpg', type: 'jpeg', quality: 85, timeout: 120000 });
  await page.close();
} finally {
  await browser.close();
  server.close();
}
