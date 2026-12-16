// Run after python3 scripts/build_site.py OUTPUT: node scripts/test_search.cjs OUTPUT
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const output = process.argv[2];
if (!output) throw Error('Pass the built public directory');
const js = fs.readFileSync(path.join(output,'site-search.js'),'utf8');
const index = JSON.parse(fs.readFileSync(path.join(output,'data/search-index.json'),'utf8'));
const node = () => ({
  children: [], events: {}, textContent: '', value: '', dataset: {},
  append(...children) { this.children.push(...children); },
  appendChild(child) { this.append(child); },
  replaceChildren() { this.children = []; },
  addEventListener(event, handler) { this.events[event] = handler; },
});
async function setup(payload=index, search='', ok=true) {
  const ui = Object.fromEntries(
    ['siteSearch','typeFilter','searchStatus','searchResults'].map(id => [id,node()])
  );
  ui.typeFilter.value='all';
  const urls=[];
  vm.runInNewContext(js,{
    URLSearchParams, location:{search}, document:{getElementById:id=>ui[id],createElement:node},
    fetch:async url => { urls.push(url); return {ok,json:async()=>payload}; },
  });
  await new Promise(setImmediate);
  return {
    ui, urls,
    hint:()=>ui.searchStatus.textContent,
    results:()=>ui.searchResults.children.map(card=>({
      id:card.dataset.resultId,url:card.children[1]?.children?.[0]?.href,
    })),
    search(query,kind='all') {
      ui.siteSearch.value=query; ui.typeFilter.value=kind; ui.siteSearch.events.input();
      return this.results();
    },
  };
}

const tests=[["Potential individual safety complaint vs trend threshold","Articles","ai-in-pharmaceutical-complaint-trending-and-signal-detection.html"],["Duplicate complaint narratives and trend review","All","ai-in-pharmaceutical-complaint-trending-and-signal-detection.html"],["Controlled test does not reproduce packaging defect","All","gmp-packaging-deviation-evidence-exercise.html"],["Reconcile audit-trail entries and signature coverage","Articles","ai-and-audit-trail-review-data-integrity.html"],["Assess provider contract, support logs, and deletion evidence","Articles","ai-service-provider-assessment-gmp.html"],["Write a CAPA plan","Articles","gmp-capa-plan-writing.html"],["Change control before implementation","Articles","gmp-change-control-before-implementation.html"],["Plan an out-of-spec lab investigation","Tools","oos-oot-investigation-planner.html"],["GMP deviation investigation timeline and missing evidence","Articles","gmp-deviation-investigation-workflow.html"],["AI validation readiness before execution","Tools","ai-validation-readiness-assessment.html"],["Expected and observed AI test cases","Tools","ai-test-case-matrix.html"],["AI output review source and reviewer","Tools","ai-output-review-record.html"],["Monitor model version changes and rollback","Articles","ai-model-change-monitoring-gmp.html"],["Postmarketing serious, unexpected adverse experience reporting","Articles","ai-in-pharmaceutical-complaint-trending-and-signal-detection.html"],["Late change: define affected period and batches","Articles","gmp-impact-assessment-workflow.html"],["Equipment calibration out-of-tolerance investigation","Articles","equipment-calibration-out-of-tolerance-investigation.html"],["AI-generated GMP document review and approval","Articles","ai-gmp-document-review-and-approval-workflows.html"],["EMA Annex 22 roadmap update","Articles","ema-annex-22-2026-roadmap.html"],["Reviewer disagreement about an AI summary","Articles","qa-reviewer-disagreement-ai-output.html"],["Review and approval of AI prompts","Tools","ai-prompt-review-and-approval-form.html"],["Batch review exception worksheet","Tools","batch-review-exception-worksheet.html"]];

(async()=>{
  const page=await setup();
  assert.match(page.hint(), /Search is ready/);
  assert.equal(new Set(index.items.map(item=>item.id)).size,index.items.length);
  assert.equal(new Set(index.items.map(item=>item.url)).size,index.items.length);
  for(const [query, filter, target] of tests) {
    const kind={Articles:'article',All:'all',Tools:'tool'}[filter];
    const matches=page.search(query,kind);
    assert(matches.slice(0,3).some(x=>x.url.endsWith('/'+target)),query);
    if(kind!=='all') assert(matches.every(x=>x.id.startsWith(kind+':')),query);
  }
  const news=page.search('EMA Annex 22','news');
  assert(news.length && news.every(x=>x.url.startsWith('/news.html#')));
  assert.equal(page.search('zzyy-no-result-term').length,0);
  assert.match(page.hint(), /No matches/);
  assert.deepEqual(page.urls,['/data/search-index.json']); // No query requests.
  const deepLink=await setup(index,'?q=controlled+test');
  assert.equal(deepLink.ui.siteSearch.value,'controlled test');
  assert(deepLink.results().length);
  const partial=await setup({...index,items:index.items.filter(x=>x.type!=='news')});
  assert.match(partial.hint(), /Some resource listings could not load/);
  assert(partial.search('controlled test').length);
  const malformed=await setup({...index,items:[...index.items,{...index.items[0],id:'article:bad',url:'//bad.example/x'}]});
  assert.match(malformed.hint(), /Some resource listings could not load/);
  for(const broken of [await setup(null,'',false), await setup({version:2,items:[]})]) {
    assert.match(broken.hint(), /could not load/);
    const links=broken.ui.searchResults.children[0].children.filter(x=>x.href);
    assert.deepEqual(links.map(x=>x.href),['articles.html','tools/','news.html']);
    broken.search('text');
    assert.match(broken.hint(), /could not load/);
  }
  console.log('Search passed 20/20 top-three queries plus filters, no-match, deep link, partial and failure checks.');
})().catch(error=>{ console.error(error); process.exitCode=1; });
