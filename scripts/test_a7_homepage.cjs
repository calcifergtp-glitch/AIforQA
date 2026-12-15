const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const testLive = process.argv[2] === '--live';
const publicSite = 'https://www.aiforqa.org';
const publicRoot = path.resolve(process.argv[2] || '');
if (!testLive && (!process.argv[2] || !fs.existsSync(path.join(publicRoot, 'index.html')))) {
  throw new Error('Pass --live or a built public directory containing index.html');
}

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }

  if (pathname === '/') pathname = '/index.html';
  let file = path.resolve(publicRoot, '.' + pathname);
  if (file !== publicRoot && !file.startsWith(publicRoot + path.sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    file = path.join(file, 'index.html');
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end('Not found');
    return;
  }

  res.writeHead(200, {
    'Content-Type': mimeTypes[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(file).pipe(res);
});

function activeElementInfo(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    const style = getComputedStyle(el);
    return {
      id: el.id,
      href: el.getAttribute('href'),
      text: (el.textContent || '').trim().slice(0, 60),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
    };
  });
}

async function tabUntil(page, predicate, limit = 24) {
  for (let step = 0; step < limit; step += 1) {
    await page.keyboard.press('Tab');
    if (await predicate(await activeElementInfo(page))) return true;
  }
  return false;
}

async function assertVisibleFocus(page, label) {
  const info = await activeElementInfo(page);
  assert.notEqual(info.outlineStyle, 'none', label + ' has no visible focus outline');
  assert.ok(parseFloat(info.outlineWidth) > 0, label + ' focus outline has zero width');
}

async function checkLayout(page, width) {
  const metrics = await page.evaluate(() => {
    const regions = ['.topbar', 'main', '.footer']
      .map(selector => {
        const el = document.querySelector(selector);
        return el && {
          selector,
          clientWidth: el.clientWidth,
          scrollWidth: el.scrollWidth,
        };
      })
      .filter(Boolean);

    const overflow = [...document.querySelectorAll('.topbar *, main *, .footer *')]
      .filter(el => {
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' ||
            style.position === 'fixed' || el.closest('[aria-hidden="true"]')) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && (rect.left < -1 || rect.right > innerWidth + 1);
      })
      .map(el => ({
        tag: el.tagName.toLowerCase(),
        id: el.id,
        className: typeof el.className === 'string' ? el.className : '',
        text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 80),
        parent: el.parentElement ? (typeof el.parentElement.className === 'string' ? el.parentElement.className : el.parentElement.tagName.toLowerCase()) : '',
        left: Math.round(el.getBoundingClientRect().left),
        right: Math.round(el.getBoundingClientRect().right),
      }))
      .slice(0, 8);

    return {
      innerWidth,
      htmlClientWidth: document.documentElement.clientWidth,
      htmlScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      regions,
      overflow,
    };
  });

  assert.equal(metrics.innerWidth, width, 'Chromium did not use the requested CSS viewport');
  assert.ok(metrics.htmlScrollWidth <= width + 1, 'document has horizontal scroll: ' + JSON.stringify(metrics));
  assert.ok(metrics.bodyScrollWidth <= width + 1, 'body has horizontal scroll: ' + JSON.stringify(metrics));
  for (const region of metrics.regions) {
    assert.ok(region.scrollWidth <= region.clientWidth + 1, region.selector + ' overflows: ' + JSON.stringify(metrics));
  }
  assert.deepEqual(metrics.overflow, [], 'visible homepage content crosses viewport edge: ' + JSON.stringify(metrics));
  return metrics;
}

async function checkMobileMenu(page, width) {
  const menu = page.locator('#menuBtn');
  const nav = page.locator('#mainNav');

  assert.equal(await menu.isVisible(), true, 'menu button is not visible at ' + width + 'px');
  assert.equal(await nav.isVisible(), false, 'closed mobile nav is visible at ' + width + 'px');

  const reached = await tabUntil(page, info => info.id === 'menuBtn');
  assert.equal(reached, true, 'Tab could not reach the mobile menu button at ' + width + 'px');
  await assertVisibleFocus(page, 'mobile menu button at ' + width + 'px');

  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('mainNav').classList.contains('navOpen'));
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  assert.equal(await menu.getAttribute('aria-label'), 'Close menu');
  assert.equal(await nav.isVisible(), true);

  const firstLink = nav.locator('a').first();
  assert.equal(await firstLink.getAttribute('href'), 'articles.html');
  assert.equal(
    await firstLink.evaluate(el => el === document.activeElement),
    true,
    'Enter opened the menu but did not place keyboard focus on its first link at ' + width + 'px'
  );
  await assertVisibleFocus(page, 'first mobile nav link at ' + width + 'px');

  await page.keyboard.press('Tab');
  const secondLink = nav.locator('a').nth(1);
  assert.equal(
    await secondLink.evaluate(el => el === document.activeElement),
    true,
    'Tab did not advance through the open mobile navigation at ' + width + 'px'
  );
  await page.keyboard.press('Shift+Tab');
  assert.equal(
    await firstLink.evaluate(el => el === document.activeElement),
    true,
    'Shift+Tab did not return to the previous mobile navigation link at ' + width + 'px'
  );

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('mainNav').classList.contains('navOpen'));
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.equal(await menu.getAttribute('aria-label'), 'Open menu');
  assert.equal(
    await menu.evaluate(el => el === document.activeElement),
    true,
    'Escape closed the mobile navigation without restoring focus to its trigger at ' + width + 'px'
  );
  await assertVisibleFocus(page, 'mobile menu trigger after Escape at ' + width + 'px');
}

async function main() {
  if (!testLive) await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = testLive ? publicSite : 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ headless: true, channel: 'chrome' });
    console.log('A7 browser: Google Chrome ' + browser.version() + (testLive ? ' (live Pages)' : ' (built Pages)'));
    for (const width of [320, 375, 412, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const externalRequests = [];
      await context.route('**/*', route => {
        const requestUrl = new URL(route.request().url());
        if (requestUrl.origin !== origin) {
          externalRequests.push(requestUrl.origin);
          return route.abort();
        }
        return route.continue();
      });

      const page = await context.newPage();
      const response = await page.goto(origin + '/', { waitUntil: 'load', timeout: 15000 });
      assert.ok(response?.ok(), 'homepage HTTP status ' + response?.status());
      await page.waitForTimeout(150);

      const metrics = await checkLayout(page, width);
      if (width <= 620) {
        await checkMobileMenu(page, width);
      } else {
        assert.equal(await page.locator('#mainNav').isVisible(), true, 'desktop nav is hidden');
        assert.equal(await page.locator('#menuBtn').isVisible(), false, 'mobile menu button is visible on desktop');
        const reachedArticles = await tabUntil(page, info => info.href === 'articles.html');
        assert.equal(reachedArticles, true, 'Tab could not reach the primary Articles link at desktop width');
        await assertVisibleFocus(page, 'primary Articles link at desktop width');
      }

      assert.deepEqual(externalRequests, [], 'homepage test attempted an external request');
      console.log(
        'A7 viewport ' + width + 'px: layout fits; ' +
        (width <= 620 ? 'mobile menu Tab/Enter/Shift+Tab/Escape and focus checks passed.' :
          'desktop navigation and visible focus checks passed.') +
        ' Metrics: ' + JSON.stringify({
          htmlScrollWidth: metrics.htmlScrollWidth,
          bodyScrollWidth: metrics.bodyScrollWidth,
          regions: metrics.regions,
        })
      );
      await context.close();
    }
  } finally {
    if (browser) await browser.close();
    if (server.listening) await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
