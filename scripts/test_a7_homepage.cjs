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
      articleSearch: el.matches('[data-article-search]'),
      articleCategory: el.matches('[data-article-category]'),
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


async function checkResponsiveNavigation(page, width, label) {
  if (width <= 620) {
    await checkMobileMenu(page, width);
    return;
  }
  assert.equal(await page.locator('#mainNav').isVisible(), true, label + ' desktop nav is hidden');
  assert.equal(await page.locator('#menuBtn').isVisible(), false, label + ' mobile menu button is visible on desktop');
  const reachedArticles = await tabUntil(page, info => info.href === 'articles.html');
  assert.equal(reachedArticles, true, label + ' Tab could not reach the primary Articles link at desktop width');
  await assertVisibleFocus(page, label + ' primary Articles link at desktop width');
}

async function checkSearchPage(context, origin, width) {
  const page = await context.newPage();
  try {
    const response = await page.goto(origin + '/search.html', { waitUntil: 'load', timeout: 15000 });
    assert.ok(response?.ok(), 'Search page HTTP status ' + response?.status());
    await page.waitForFunction(
      () => document.querySelector('#searchStatus')?.textContent !== 'Loading the resource list…',
      null,
      { timeout: 10000 }
    );
    await checkLayout(page, width);
    await checkResponsiveNavigation(page, width, 'Search');

    const reachedSearch = await tabUntil(page, info => info.id === 'siteSearch');
    assert.equal(reachedSearch, true, 'Tab could not reach Search input at ' + width + 'px');
    await assertVisibleFocus(page, 'Search input at ' + width + 'px');
    await page.keyboard.type('calibration');
    await page.waitForFunction(
      () => document.querySelector('#searchStatus')?.textContent?.includes('result'),
      null,
      { timeout: 10000 }
    );

    const targetPath = '/articles/equipment-calibration-out-of-tolerance-investigation.html';
    const target = page.locator('#searchResults a[href="' + targetPath + '"]').first();
    assert.equal(await target.isVisible(), true, 'Search does not surface the expected calibration guide at ' + width + 'px');
    await checkLayout(page, width);

    await page.keyboard.press('Tab');
    assert.equal((await activeElementInfo(page)).id, 'typeFilter', 'Tab did not reach the Search type filter at ' + width + 'px');
    await assertVisibleFocus(page, 'Search type filter at ' + width + 'px');
    // Verify keyboard access and visible focus above; use Playwright's native-select API
    // to avoid platform-specific popup focus behavior in headless Chrome.
    await page.locator('#typeFilter').selectOption('article');
    await page.waitForFunction(() => document.querySelector('#typeFilter')?.value === 'article', null, { timeout: 5000 });
    assert.equal(await target.isVisible(), true, 'Articles filter hid the expected calibration guide at ' + width + 'px');
    const resultTypes = await page.locator('#searchResults .badge2').allTextContents();
    assert.ok(resultTypes.length > 0 && resultTypes.every(type => type === 'Article'),
      'Search type filter returned a non-article result at ' + width + 'px');
    await checkLayout(page, width);

    await page.locator('#siteSearch').focus();
    assert.equal((await activeElementInfo(page)).id, 'siteSearch', 'Search input could not regain focus at ' + width + 'px');
    await page.keyboard.press('Control+A');
    await page.keyboard.type('zzq-a7-no-match-2026');
    await page.waitForFunction(
      () => document.querySelector('#searchStatus')?.textContent?.startsWith('No matches.'),
      null,
      { timeout: 10000 }
    );
    assert.equal(await page.locator('#searchResults a').count(), 0, 'Search no-match state retained result links at ' + width + 'px');
    await checkLayout(page, width);

    await page.keyboard.press('Control+A');
    await page.keyboard.type('calibration');
    await page.waitForFunction(
      () => document.querySelector('#searchStatus')?.textContent?.includes('result'),
      null,
      { timeout: 10000 }
    );
    assert.equal(await target.isVisible(), true, 'Search did not recover after editing the query at ' + width + 'px');
    await assertVisibleFocus(page, 'Search input after recovery at ' + width + 'px');
    const href = await target.getAttribute('href');
    assert.equal(href, targetPath, 'Search result target changed at ' + width + 'px');
    const navigation = page.waitForNavigation({ waitUntil: 'load', timeout: 15000 });
    await target.click();
    const destinationResponse = await navigation;
    assert.ok(destinationResponse?.ok(), 'Search result destination HTTP status ' + destinationResponse?.status());
    assert.equal(new URL(page.url()).pathname, targetPath, 'Search result opened an unexpected destination');
    console.log('A7 Search ' + width + 'px: layout, keyboard focus, type filter, no-match recovery, and target navigation passed.');
  } finally {
    await page.close();
  }
}

async function checkArticlesPage(context, origin, width) {
  const page = await context.newPage();
  try {
    const response = await page.goto(origin + '/articles.html', { waitUntil: 'load', timeout: 15000 });
    assert.ok(response?.ok(), 'Articles page HTTP status ' + response?.status());
    await page.waitForFunction(
      () => document.querySelectorAll('[data-article-card]').length > 0 &&
        document.querySelector('[data-article-status]')?.textContent,
      null,
      { timeout: 10000 }
    );
    await checkLayout(page, width);
    await checkResponsiveNavigation(page, width, 'Articles');

    const reachedSearch = await tabUntil(page, info => info.articleSearch);
    assert.equal(reachedSearch, true, 'Tab could not reach Articles search input at ' + width + 'px');
    await assertVisibleFocus(page, 'Articles search input at ' + width + 'px');
    await page.keyboard.type('calibration');
    await page.waitForFunction(
      () => document.querySelector('[data-article-status]')?.textContent !== '',
      null,
      { timeout: 10000 }
    );

    const targetPath = '/articles/equipment-calibration-out-of-tolerance-investigation.html';
    const targetHref = 'articles/equipment-calibration-out-of-tolerance-investigation.html';
    const target = page.locator('[data-article-card][href="' + targetHref + '"]');
    assert.equal(await target.isVisible(), true, 'Articles search does not surface the expected calibration guide at ' + width + 'px');
    await page.keyboard.press('Tab');
    assert.equal((await activeElementInfo(page)).articleCategory, true,
      'Tab did not reach the Articles topic filter at ' + width + 'px');
    await assertVisibleFocus(page, 'Articles topic filter at ' + width + 'px');
    // Verify keyboard access and visible focus above; use Playwright's native-select API
    // to avoid platform-specific popup focus behavior in headless Chrome.
    await page.locator('[data-article-category]').selectOption({ label: 'GMP Practice Guides' });
    await page.waitForFunction(
      () => document.querySelector('[data-article-category]')?.value === 'GMP Practice Guides',
      null,
      { timeout: 5000 }
    );
    assert.equal(await target.isVisible(), true, 'GMP Practice Guides filter hid the expected calibration guide at ' + width + 'px');
    const visibleCategories = await page.locator('[data-article-card]:visible').evaluateAll(cards =>
      cards.map(card => card.dataset.category)
    );
    assert.ok(visibleCategories.length > 0 && visibleCategories.every(category => category === 'GMP Practice Guides'),
      'Articles topic filter returned a different category at ' + width + 'px');
    await checkLayout(page, width);

    await page.locator('[data-article-search]').focus();
    assert.equal((await activeElementInfo(page)).articleSearch, true,
      'Articles search input could not regain focus at ' + width + 'px');
    await page.keyboard.press('Control+A');
    await page.keyboard.type('zzq-a7-no-match-2026');
    await page.waitForFunction(
      () => document.querySelector('[data-article-status]')?.textContent === '0 articles',
      null,
      { timeout: 10000 }
    );
    assert.equal(await page.locator('[data-article-card]:visible').count(), 0,
      'Articles no-match state retained cards at ' + width + 'px');
    await checkLayout(page, width);

    await page.keyboard.press('Control+A');
    await page.keyboard.type('calibration');
    await page.waitForFunction(
      () => document.querySelector('[data-article-status]')?.textContent !== '0 articles',
      null,
      { timeout: 10000 }
    );
    assert.equal(await target.isVisible(), true, 'Articles did not recover after editing the query at ' + width + 'px');
    await assertVisibleFocus(page, 'Articles search input after recovery at ' + width + 'px');
    assert.equal(new URL(await target.getAttribute('href'), origin).pathname, targetPath,
      'Articles target URL changed at ' + width + 'px');
    const navigation = page.waitForNavigation({ waitUntil: 'load', timeout: 15000 });
    await target.click();
    const destinationResponse = await navigation;
    assert.ok(destinationResponse?.ok(), 'Articles result destination HTTP status ' + destinationResponse?.status());
    assert.equal(new URL(page.url()).pathname, targetPath, 'Articles opened an unexpected destination');
    console.log('A7 Articles ' + width + 'px: layout, keyboard focus, topic filter, no-match recovery, and target navigation passed.');
  } finally {
    await page.close();
  }
}

async function checkChangeImpactPlanner(context, origin, width) {
  const page = await context.newPage();
  try {
    const response = await page.goto(origin + '/tools/ai-change-impact-planner.html', { waitUntil: 'load', timeout: 15000 });
    assert.ok(response?.ok(), 'Change Impact Planner HTTP status ' + response?.status());
    await checkLayout(page, width);
    const ref = page.getByRole('textbox', { name: 'Change reference and date', exact: true });
    const system = page.getByRole('textbox', { name: 'System, supplier, model or release, and configuration', exact: true });
    const flag = page.getByRole('checkbox', { name: 'Intended use, users, or workflow step may change', exact: true });
    const reset = page.getByRole('button', { name: 'Clear entries', exact: true });
    async function reach(control, label) {
      const reached = await tabUntil(page, () => control.evaluate(el => el === document.activeElement));
      assert.equal(reached, true, 'Tab did not reach ' + label + ' at ' + width + 'px');
      await assertVisibleFocus(page, label + ' at ' + width + 'px');
    }
    await reach(ref, 'Change reference');
    await page.keyboard.type('CHG-TEST-01');
    await reach(system, 'System and configuration');
    await page.keyboard.type('Fictional test configuration');
    await reach(flag, 'Change scope checkbox');
    await page.keyboard.press('Space');
    assert.equal(await ref.inputValue(), 'CHG-TEST-01');
    assert.equal(await system.inputValue(), 'Fictional test configuration');
    assert.equal(await flag.isChecked(), true);
    await reach(reset, 'Clear entries');
    await page.keyboard.press('Enter');
    assert.equal(await ref.inputValue(), '');
    assert.equal(await system.inputValue(), '');
    assert.equal(await flag.isChecked(), false);
    assert.equal(await page.getByText('Your entries stay in this page', { exact: false }).isVisible(), true);
    assert.equal(await page.getByText('or approve a regulated activity', { exact: false }).isVisible(), true);
    console.log('A17 Change Impact Planner ' + width + 'px: layout, keyboard entry, visible focus and clear passed.');
  } finally {
    await page.close();
  }
}

async function checkPlannerPrint(context, origin) {
  const page = await context.newPage();
  const folder = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'aiqa-print-'));
  const { execFileSync } = require('node:child_process');
  async function print(name) {
    const output = path.join(folder, name + '.pdf');
    await page.pdf({ path: output, format: 'A4', printBackground: true });
    const opts = { encoding: 'utf8', timeout: 10000 };
    const info = execFileSync('pdfinfo', [output], opts);
    const pages = Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
    assert.ok(pages >= 1 && pages <= 4, name + ': unexpected page count ' + pages);
    const text = execFileSync('pdftotext', ['-layout', output, '-'], opts).replace(/\s+/g, ' ');
    for (const label of ['Change reference and date', 'Impacted processes, records, and decisions',
      'Risks, uncertainties, and evidence needed', 'Disposition under the approved change process']) {
      assert.ok(text.includes(label), name + ': PDF lost the label ' + label);
    }
    assert.ok(!text.includes('Print or save as PDF') && !text.includes('Clear entries'), name + ': PDF included action buttons');
    const labels = ['Change reference and date', 'System, supplier, model or release, and configuration',
      'Change source: supplier notice, incident, monitoring, user request, or other', 'Current approved intended use',
      'Impacted processes, records, and decisions', 'Risks, uncertainties, and evidence needed',
      'Testing, review, monitoring, or rollback needed before use', 'Owner, approvers, due dates, and evidence references',
      'Disposition under the approved change process', 'Post-implementation check and trigger to suspend or escalate'];
    const perPage = [];
    for (let i = 1; i <= pages; i += 1) {
      const subset = ['-f', String(i), '-l', String(i)];
      const pageText = execFileSync('pdftotext', ['-layout', ...subset, output, '-'], opts).replace(/\s+/g, ' ');
      const bounds = execFileSync('pdftotext', ['-bbox-layout', ...subset, output, '-'], opts);
      const height = Number(bounds.match(/<page[^>]*height="([\d.]+)"/)?.[1]);
      const bottom = Math.max(0, ...Array.from(bounds.matchAll(/<word[^>]*yMax="([\d.]+)"/g), match => Number(match[1])));
      perPage.push(pageText);
      const fields = labels.map((label, index) => pageText.includes(label) ? index + 1 : null).filter(Boolean);
      const ids = [...pageText.matchAll(/FIXTURE-IMPACT-01|F0[1-9]/g)].map(match => match[0]);
      console.log('Planner PDF ' + name + ' page ' + i + '/' + pages + ': fields ' + fields.join(',') +
        '; fixtures ' + ids.join(',') + '; last text ' + Math.round(bottom) + '/' + Math.round(height) + 'pt');
    }
    for (const [index, label] of labels.entries()) {
      assert.ok(text.includes(label), name + ': missing label ' + label);
      if (name === 'filled') {
        const token = index === 0 ? 'FIXTURE-IMPACT-01' : 'F0' + index;
        assert.ok(perPage.some(part => part.includes(label) && part.includes(token)),
          name + ': field ' + (index + 1) + ' label and value are on different pages');
      }
    }
    for (const phrase of ['AI Change Impact Planner', 'Your entries stay in this page',
      'or approve a regulated activity', 'Assess a supplier model update',
      'Guiding Principles of Good AI Practice in Drug Development', 'Quality Risk Management']) {
      assert.ok(text.includes(phrase), name + ': missing explanatory, safety or reference text: ' + phrase);
    }
    return { text, pages };
  }
  try {
    const response = await page.goto(origin + '/tools/ai-change-impact-planner.html', { waitUntil: 'load', timeout: 15000 });
    assert.ok(response?.ok(), 'Planner print page failed to load');
    const blank = await print('blank');
    assert.ok(!blank.text.includes('FIXTURE-IMPACT-01'), 'Blank PDF unexpectedly contained fixture text');
    await page.locator('.worksheet input[type="text"]').fill('FIXTURE-IMPACT-01');
    const areas = page.locator('.worksheet textarea');
    assert.equal(await areas.count(), 9);
    for (let i = 0; i < 9; i += 1) {
      await areas.nth(i).fill('Fictional field F0' + (i + 1) + ' retained.');
    }
    const filled = await print('filled');
    assert.ok(filled.text.includes('FIXTURE-IMPACT-01'), 'Filled PDF lost the reference');
    for (let i = 1; i <= 9; i += 1) {
      assert.ok(filled.text.includes('Fictional field F0' + i + ' retained.'), 'Filled PDF lost field ' + i);
    }
    console.log('Planner print text passed: blank ' + blank.pages + ' pages, filled ' + filled.pages + ' pages, 10 fictional values retained.');
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
    await page.close();
  }
}

async function checkTestMatrixPrint(context, origin) {
  const page = await context.newPage();
  const folder = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'aiqa-matrix-'));
  const { execFileSync } = require('node:child_process');
  const labels = ["System, version, and configuration","Intended task and workflow boundary","Test objective and locally approved acceptance criteria","Reviewer or test owner","Case ID and input reference (do not paste confidential records)","Case type","Expected behavior and basis","Observed output reference and result","Error type, severity, and reviewer finding","Disposition, correction, or retest reference","Data set, environment, and date","Patterns, limitations, unresolved failures, and conclusions","Required approvals and next steps"];
  const selected = 'Conflicting evidence';
  const fixture = index => labels[index] === 'Case type' ? selected : 'MATRIX-F' + String(index + 1).padStart(2, '0');
  async function print(name) {
    const file = path.join(folder, name + '.pdf');
    await page.pdf({ path: file, format: 'A4', printBackground: true });
    const opts = { encoding: 'utf8', timeout: 10000 };
    const info = execFileSync('pdfinfo', [file], opts);
    const pages = Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
    assert.ok(pages >= 1 && pages <= 6, name + ': unexpected matrix page count ' + pages);
    const parts = Array.from({ length: pages }, (_, i) => execFileSync('pdftotext',
      ['-layout', '-f', String(i + 1), '-l', String(i + 1), file, '-'], opts).replace(/\s+/g, ' '));
    const all = parts.join(' ');
    for (const phrase of ['AI Evaluation Test Case Matrix', 'Your entries stay in this page',
      'or approve a regulated activity', 'Test whether the draft preserves uncertainty', 'Quality Risk Management']) {
      assert.ok(all.includes(phrase), name + ': PDF lost ' + phrase);
    }
    assert.ok(!all.includes('Print or save as PDF') && !all.includes('Clear entries'), name + ': PDF printed action buttons');
    for (const [i, label] of labels.entries()) {
      assert.ok(parts.some(part => part.includes(label)), name + ': PDF lost the label ' + label);
      if (name === 'filled') assert.ok(parts.some(part => part.includes(label) && part.includes(fixture(i))),
        name + ': PDF did not retain value with label ' + label);
    }
    return pages;
  }
  try {
    const response = await page.goto(origin + '/tools/ai-test-case-matrix.html', { waitUntil: 'load', timeout: 15000 });
    assert.ok(response?.ok(), 'Matrix print page failed to load');
    const blank = await print('blank');
    const controls = page.locator('.worksheet input[type="text"], .worksheet textarea, .worksheet select');
    assert.equal(await controls.count(), labels.length);
    for (const [i, label] of labels.entries()) {
      const control = controls.nth(i);
      assert.equal(await control.evaluate(el => el.closest('label').firstChild.textContent.trim()), label);
      if (label === 'Case type') await control.selectOption({ label: selected });
      else await control.fill(fixture(i));
    }
    const filled = await print('filled');
    console.log('Matrix PDF passed: blank ' + blank + ' pages; filled ' + filled + ' pages; 13 labels and values retained.');
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
    await page.close();
  }
}

async function checkDeviationImpactHandoff(context, origin, width) {
  const page = await context.newPage();
  const target = '/articles/gmp-impact-assessment-workflow.html';
  try {
    const response = await page.goto(origin + '/articles/gmp-deviation-investigation-workflow.html',
      { waitUntil: 'load', timeout: 15000 });
    assert.ok(response?.ok(), 'Deviation guide failed to load');
    const links = page.getByRole('link', { name: 'GMP impact assessment workflow', exact: true });
    assert.equal(await links.count(), 1, 'Expected one named impact handoff');
    assert.match(await links.evaluate(el => el.closest('li')?.textContent || ''), /Set the scope and assess impact/);
    assert.equal(await links.evaluate(el => new URL(el.href).pathname), target);
    // Existing evidence tables scroll within their own region. Check page width and the new inline link.
    const fits = await links.evaluate(el => ({
      page: document.documentElement.scrollWidth <= innerWidth + 1,
      link: Array.from(el.getClientRects()).every(rect => rect.left >= -1 && rect.right <= innerWidth + 1),
    }));
    assert.deepEqual(fits, { page: true, link: true }, 'Impact handoff does not fit at ' + width + 'px');
    assert.equal(await tabUntil(page, info => info.href === 'gmp-impact-assessment-workflow.html', 60), true,
      'Tab could not reach the Step 5 impact handoff');
    await assertVisibleFocus(page, 'Step 5 impact handoff');
    await Promise.all([
      page.waitForURL(origin + target, { waitUntil: 'load', timeout: 15000 }),
      page.keyboard.press('Enter'),
    ]);
    assert.equal(await page.getByRole('heading', { level: 1 }).textContent(),
      'How to Write a GMP Impact Assessment: A Practical Workflow');
    console.log('Deviation-to-impact keyboard handoff passed at ' + width + 'px.');
  } finally {
    await page.close();
  }
}

async function checkArchiveRetrievalDrill(context, origin, width) {
  const page = await context.newPage();
  try {
    const response = await page.goto(
      origin + '/articles/gmp-audit-readiness-record-review.html#archive-retrieval-drill',
      { waitUntil: 'load', timeout: 15000 }
    );
    assert.ok(response?.ok(), 'Audit-readiness guide HTTP status ' + response?.status());
    await checkLayout(page, width);

    const drill = page.locator('#archive-retrieval-drill');
    assert.equal(await drill.count(), 1, 'Archive retrieval drill fragment is missing or duplicated');
    assert.equal(await drill.textContent(), 'Try a fictional archive retrieval drill');
    const heading = page.getByRole('heading', { level: 2, name: 'Try a fictional archive retrieval drill', exact: true });
    assert.equal(await heading.count(), 1, 'Archive drill heading is not exposed as one level-two heading');
    assert.equal(new URL(page.url()).hash, '#archive-retrieval-drill');

    const log = page.locator('#archive-retrieval-drill + p + p + dl');
    assert.equal(await log.count(), 1, 'Archive drill retrieval log is missing');
    const entries = await log.evaluate(dl => {
      const children = Array.from(dl.children);
      return {
        sequence: children.map(child => child.tagName.toLowerCase()),
        items: children.filter(child => child.tagName.toLowerCase() === 'dt').map(term => ({
          label: term.textContent.trim(),
          detail: term.nextElementSibling?.textContent.trim() || '',
        })),
      };
    });
    assert.deepEqual(entries.sequence, ['dt', 'dd', 'dt', 'dd', 'dt', 'dd', 'dt', 'dd', 'dt', 'dd'],
      'Archive drill definitions do not alternate terms and definitions');
    assert.deepEqual(entries.items.map(entry => entry.label),
      ['Requested', 'Retrieved', 'Unresolved', 'Follow-up', 'Retest'],
      'Archive drill terms are not in the expected reading order');
    assert.match(entries.items[1].detail, /approved archive/);
    assert.match(entries.items[2].detail, /unverified/);
    assert.match(entries.items[4].detail, /second reviewer/);

    const sources = [
      ['21 CFR 211.180(c)–(d)', 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-C/part-211/subpart-J/section-211.180'],
      ['21 CFR 211.188(b)(5)', 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-C/part-211/subpart-J/section-211.188'],
    ];
    for (const [label, href] of sources) {
      const link = page.getByRole('link', { name: label, exact: true });
      assert.equal(await link.count(), 1, 'Expected one primary-source link: ' + label);
      assert.equal(await link.getAttribute('href'), href, 'Primary-source target changed: ' + label);
      const reached = await tabUntil(page, info => info.href === href, 60);
      assert.equal(reached, true, 'Tab could not reach primary-source link: ' + label + ' at ' + width + 'px');
      await assertVisibleFocus(page, label + ' at ' + width + 'px');
    }
    console.log('A7 archive retrieval drill ' + width + 'px: fragment, heading, definition-list order, and keyboard source links passed.');
  } finally {
    await page.close();
  }
}

async function checkLegacyRoutes(context, origin) {
  const cases = [
    ['/best-of.html', '/articles.html'],
    ['/post.html?p=gmp-deviation-investigation-workflow', '/articles/gmp-deviation-investigation-workflow.html'],
    ['/post.html', '/articles.html'],
  ];
  for (const [entry, destination] of cases) {
    const page = await context.newPage();
    try {
      await page.goto(origin + entry, { waitUntil: 'commit', timeout: 12000 });
      await page.waitForURL(origin + destination, { waitUntil: 'domcontentloaded', timeout: 12000 });
      assert.equal(await page.locator('main h1').count(), 1, entry + ' did not reach a content page');
      assert.equal(await page.locator('head link[rel="canonical"]').getAttribute('href'),
        'https://www.aiforqa.org' + destination, entry + ' final canonical did not match');
      console.log('Legacy route ' + entry + ' reached ' + destination);
    } finally {
      await page.close();
    }
  }
  const page = await context.newPage();
  try {
    await page.goto(origin + '/resources.html', { waitUntil: 'commit', timeout: 12000 });
    // Observe this route without treating either conflicting documented destination as correct.
    await page.waitForURL(url => url.origin === origin && url.pathname !== '/resources.html',
      { waitUntil: 'domcontentloaded', timeout: 4000 }).catch(error => {
      if (error.name !== 'TimeoutError') throw error;
    });
    console.log('Legacy route /resources.html observed destination: ' + new URL(page.url()).pathname);
  } finally {
    await page.close();
  }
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

      await checkSearchPage(context, origin, width);
      await checkArticlesPage(context, origin, width);
      if (width === 320 || width === 1440) await checkArchiveRetrievalDrill(context, origin, width);
      if (width === 1440) await checkLegacyRoutes(context, origin);
      if (width === 320 || width === 1440) await checkDeviationImpactHandoff(context, origin, width);
      if (width === 320 || width === 1440) await checkChangeImpactPlanner(context, origin, width);
      if (!testLive && width === 1440) {
        await checkPlannerPrint(context, origin);
        await checkTestMatrixPrint(context, origin);
      }
      assert.deepEqual(externalRequests, [], 'A7 browser suite attempted an external request');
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
