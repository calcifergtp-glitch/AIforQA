#!/usr/bin/env node
'use strict';

// Isolated A12 rehearsal: serve two pinned public builds locally and switch
// old -> new -> old -> new without touching GitHub Pages or external services.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const [oldRootArg, newRootArg] = process.argv.slice(2);
assert.ok(oldRootArg && newRootArg, 'Usage: node test_a12_rollback.cjs OLD_PUBLIC_DIR NEW_PUBLIC_DIR');

const roots = {
  old: path.resolve(oldRootArg),
  new: path.resolve(newRootArg),
};
for (const [label, root] of Object.entries(roots)) {
  assert.ok(fs.existsSync(path.join(root, 'index.html')), label + ' public build is missing index.html');
}
let activeRoot = roots.old;

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  const relative = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\\/+/, '');
  const file = path.resolve(activeRoot, relative);
  if (file !== activeRoot && !file.startsWith(activeRoot + path.sep)) {
    res.writeHead(400, {'cache-control': 'no-store'}).end('Bad path');
    return;
  }
  fs.readFile(file, (error, contents) => {
    if (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500, {'cache-control': 'no-store'}).end('Not found');
      return;
    }
    res.writeHead(200, {
      'content-type': file.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/html; charset=utf-8',
      'cache-control': 'no-store, max-age=0',
    }).end(contents);
  });
});

function getMeta(html) {
  const tags = html.match(/<link\\b[^>]*>/gi) || [];
  const canonicalTags = tags.filter(tag => /\\brel=["']canonical["']/i.test(tag));
  const canonical = canonicalTags.length === 1
    ? canonicalTags[0].match(/\\bhref=["']([^"']+)["']/i)?.[1]
    : null;
  const title = html.match(/<title>([\\s\\S]*?)<\\/title>/i)?.[1]?.trim() || null;
  return {canonical, title};
}

async function get(pathname, phase) {
  const response = await fetch('http://127.0.0.1:' + server.address().port
    + pathname + (pathname.includes('?') ? '&' : '?') + 'a12_phase=' + phase,
    {cache: 'no-store'});
  return {response, body: await response.text()};
}

const baselineRoutes = [
  '/',
  '/articles.html',
  '/search.html',
  '/tools/index.html',
  '/references.html',
  '/articles/gmp-deviation-investigation-workflow.html',
];
const targetPath = '/articles/gmp-audit-readiness-record-review.html';
const expectedCanonical = 'https://www.aiforqa.org' + targetPath;
let baseline = null;

async function checkPhase(label, release, expectDrill) {
  activeRoot = roots[release];
  const snapshot = {};
  for (const route of baselineRoutes) {
    const {response, body} = await get(route, label);
    assert.equal(response.status, 200, label + ' ' + route + ' status');
    snapshot[route] = {canonical: getMeta(body).canonical, title: getMeta(body).title};
    assert.ok(snapshot[route].canonical, label + ' ' + route + ' must have exactly one canonical');
    assert.ok(snapshot[route].title, label + ' ' + route + ' must have a title');
  }
  if (baseline === null) baseline = snapshot;
  else assert.deepEqual(snapshot, baseline, label + ' baseline routes changed across rollback/redeploy');

  const {response, body} = await get(targetPath, label);
  assert.equal(response.status, 200, label + ' audit-readiness route status');
  assert.equal(getMeta(body).canonical, expectedCanonical, label + ' audit-readiness canonical changed');
  assert.equal(getMeta(body).title,
    'GMP Audit Readiness: A Practical Routine for Records and Follow-Up • AI for Pharmaceutical QA',
    label + ' audit-readiness title changed');
  const anchors = body.match(/\\bid=["']archive-retrieval-drill["']/gi) || [];
  assert.equal(anchors.length, expectDrill ? 1 : 0, label + ' archive-drill anchor state');
  if (expectDrill) {
    assert.match(body, /<h2\\b[^>]*id=["']archive-retrieval-drill["'][^>]*>Try a fictional archive retrieval drill<\\/h2>/i,
      label + ' anchor does not identify the expected drill heading');
  }

  const sitemap = await get('/sitemap.xml', label + '-sitemap');
  assert.equal(sitemap.response.status, 200, label + ' sitemap status');
  assert.ok(sitemap.body.includes(expectedCanonical), label + ' sitemap lost the stable article URL');
  const search = await get('/data/search-index.json', label + '-search');
  assert.equal(search.response.status, 200, label + ' Search index status');
  assert.ok(search.body.includes('gmp-audit-readiness-record-review.html'),
    label + ' Search index lost the stable article URL');
  console.log(label + ': ' + release + ' build served; archive drill '
    + (expectDrill ? 'present' : 'absent') + '; baseline routes, canonical, sitemap, and Search target stable.');
}

server.listen(0, '127.0.0.1', async () => {
  try {
    await checkPhase('old-1', 'old', false);
    await checkPhase('new-1', 'new', true);
    await checkPhase('old-2', 'old', false);
    await checkPhase('new-2', 'new', true);
    console.log('A12 isolated rollback rehearsal passed: old -> new -> old -> new.');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
