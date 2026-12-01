// Minimal site-wide helpers
const toastEl = document.getElementById('toast');

function toast(msg){
  if(!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  setTimeout(()=>toastEl.classList.remove('show'), 1800);
}
window.toast = toast;

// Mobile navigation toggle
const menuBtn = document.getElementById('menuBtn');
const mainNav = document.getElementById('mainNav');

if(menuBtn && mainNav){
  menuBtn.addEventListener('click', ()=>{
    const open = mainNav.classList.toggle('navOpen');
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });

  // Close on outside click
  document.addEventListener('click', (e)=>{
    if(!menuBtn.contains(e.target) && !mainNav.contains(e.target)){
      mainNav.classList.remove('navOpen');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.setAttribute('aria-label', 'Open menu');
    }
  });

  // Close on Escape key
  document.addEventListener('keydown', (e)=>{
    if(e.key === 'Escape' && mainNav.classList.contains('navOpen')){
      mainNav.classList.remove('navOpen');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.setAttribute('aria-label', 'Open menu');
      menuBtn.focus();
    }
  });
}

const articleSearch=document.querySelector('[data-article-search]'),articleCategory=document.querySelector('[data-article-category]'),articleCards=[...document.querySelectorAll('[data-article-card]')],articleStatus=document.querySelector('[data-article-status]');function filterArticles(){if(!articleCards.length)return;const q=(articleSearch?.value||'').trim().toLowerCase(),cat=articleCategory?.value||'';let n=0;articleCards.forEach(c=>{const show=(!q||c.textContent.toLowerCase().includes(q))&&(!cat||c.dataset.category===cat);c.hidden=!show;if(show)n++});if(articleStatus)articleStatus.textContent=n+(n===1?' article':' articles')}articleSearch?.addEventListener('input',filterArticles);articleCategory?.addEventListener('change',filterArticles);filterArticles();

// Sitewide discovery links: available on all pages that load the shared script.
if (mainNav) {
  const discoveryLinks = [['/practice-guides.html', 'QA Guides'], ['/search.html', 'Search'], ['/learn.html', 'Explore']];
  discoveryLinks.forEach(([href, label]) => {
    if (!mainNav.querySelector('a[href="' + href + '"]')) {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      mainNav.appendChild(link);
    }
  });
}

// Contextual navigation: connect each article to practical tools, and each tool to
// relevant reading. Suggestions are ranked by shared, topic-specific tags.
(function(){
  var pathname = window.location.pathname.replace(/\/+$/, '');
  var isArticle = /^\/articles\/[^/]+\.html$/.test(pathname);
  var isTool = /^\/tools\/[^/]+\.html$/.test(pathname) && pathname !== '/tools/index.html';
  if (!isArticle && !isTool) return;
  var pageSlug = pathname.split('/').pop().replace(/\.html$/, '');
  var generalTags = ['gmp','compliance','risk assessment','validation','quality management system','gxp'];
  function norm(value){ return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(); }
  function tagWeight(tag){ return generalTags.indexOf(norm(tag)) >= 0 ? 0.35 : 1; }
  function score(tags, candidateTags){
    var left = (tags || []).map(norm);
    var right = (candidateTags || []).map(norm);
    var shared = left.filter(function(tag){ return tag && right.indexOf(tag) >= 0; });
    return shared.reduce(function(sum, tag){ return sum + tagWeight(tag); }, 0);
  }
  function esc(value){ return String(value || '').replace(/[&<>\"']/g,function(ch){ return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[ch]; }); }
  function makeCard(item, href, kind){
    return '<a class="card" href="'+esc(href)+'"><div class="cardMeta"><span class="badge2">'+esc(kind)+'</span></div><div class="cardTitle2">'+esc(item.title)+'</div><p>'+esc(item.summary)+'</p><div class="cardMeta"><span class="link">Open</span></div></a>';
  }
  Promise.all([fetch('/data/posts.json').then(function(r){ if(!r.ok) throw Error('posts'); return r.json(); }),fetch('/data/related-tools.json').then(function(r){ if(!r.ok) throw Error('tools'); return r.json(); })]).then(function(data){
    var posts = data[0].filter(function(item){ return item.published; });
    var tools = data[1];
    var current = isArticle ? posts.find(function(item){ return item.slug === pageSlug; }) : tools.find(function(item){ return item.slug === pageSlug; });
    if(!current) return;
    var candidates = isArticle ? tools : posts;
    var links = candidates.map(function(item){ return {item:item,score:score(current.tags,item.tags)}; }).filter(function(entry){ return entry.score >= 0.7; });
    links.sort(function(a,b){ return b.score-a.score || a.item.title.localeCompare(b.item.title); });
    links = links.slice(0,isArticle ? 2 : 3);
    if(!links.length) return;
    var section = document.createElement('section');
    section.className = 'section tight contextualLinks';
    section.id = 'contextualLinks';
    var heading = isArticle ? 'Put this into practice' : 'Continue reading';
    var intro = isArticle ? 'Free tools that connect to this topic and help structure the next step.' : 'Related AIforQA articles and practical workflows for this topic.';
    var kind = isArticle ? 'Free tool' : 'Related reading';
    section.innerHTML = '<div class="sectionHead"><h2>'+heading+'</h2><p>'+intro+'</p></div><div class="cards three">'+links.map(function(entry){var href=isArticle?'/tools/'+entry.item.slug+'.html':'/articles/'+entry.item.slug+'.html';return makeCard(entry.item,href,kind);}).join('')+'</div>';
    var anchor = isArticle ? document.querySelector('#related') : document.querySelector('main article');
    if(anchor) anchor.insertAdjacentElement('afterend',section);
  }).catch(function(){ /* Keep the page readable if recommendation data is unavailable. */ });
})();