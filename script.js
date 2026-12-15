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
  menuBtn.addEventListener('click', (event)=>{
    const open = mainNav.classList.toggle('navOpen');
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');

    // When keyboard activation opens the disclosure, continue focus into its links.
    if(open && event.detail === 0){
      const firstLink = mainNav.querySelector('a[href]');
      if(firstLink) firstLink.focus();
    }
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
  function makeCard(item, href, kind){
    var link = document.createElement('a');
    link.className = 'card';
    link.href = href;
    var meta = document.createElement('div');
    meta.className = 'cardMeta';
    var badge = document.createElement('span');
    badge.className = 'badge2';
    badge.textContent = kind;
    meta.appendChild(badge);
    var title = document.createElement('div');
    title.className = 'cardTitle2';
    title.textContent = item.title || '';
    var summary = document.createElement('p');
    summary.textContent = item.summary || '';
    var action = document.createElement('div');
    action.className = 'cardMeta';
    var actionText = document.createElement('span');
    actionText.className = 'link';
    actionText.textContent = 'Open';
    action.appendChild(actionText);
    link.append(meta,title,summary,action);
    return link;
  }
  Promise.all([
    fetch('/data/posts.json').then(function(r){ if(!r.ok) throw Error('posts'); return r.json(); }),
    fetch('/data/related-tools.json').then(function(r){ if(!r.ok) throw Error('tools'); return r.json(); })
  ]).then(function(data){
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
    var header = document.createElement('div');
    header.className = 'sectionHead';
    var heading = document.createElement('h2');
    heading.textContent = isArticle ? 'Put this into practice' : 'Continue reading';
    var intro = document.createElement('p');
    intro.textContent = isArticle ? 'Free tools connected to this topic can help structure a next step.' : 'Related AIforQA articles and workflows for this topic.';
    header.append(heading,intro);
    var cards = document.createElement('div');
    cards.className = 'cards three';
    var kind = isArticle ? 'Free tool' : 'Related reading';
    links.forEach(function(entry){
      var href = isArticle ? '/tools/'+entry.item.slug+'.html' : '/articles/'+entry.item.slug+'.html';
      cards.appendChild(makeCard(entry.item,href,kind));
    });
    section.append(header,cards);
    var articleAnchor = document.querySelector('#related');
    if(isArticle && !articleAnchor){
      articleAnchor = document.querySelector('main article') || document.querySelector('main');
    }
    var anchor = isArticle ? articleAnchor : document.querySelector('main article');
    if(anchor) anchor.insertAdjacentElement('afterend',section);
  }).catch(function(){ /* Keep the page readable if recommendation data is unavailable. */ });
})();
/* Optional reader feedback and privacy-safe engagement events. */
(function(){
  var pathname=window.location.pathname;
  var isArticle=/^\/articles\/[^/]+\.html$/.test(pathname);
  var isTool=/^\/tools\/[^/]+\.html$/.test(pathname)&&pathname!=='/tools/index.html';
  if(!isArticle&&!isTool)return;
  var main=document.querySelector('main');
  if(!main||document.getElementById('readerFeedback'))return;
  var kind=isArticle?'article':'tool';
  var style=document.createElement('style');
  style.textContent='.readerFeedback{margin:2rem auto}.readerFeedbackCard{padding:1.25rem;border:1px solid rgba(181,139,56,.35);border-radius:1rem;background:rgba(255,255,255,.94)}.readerFeedbackCard h2{margin:.1rem 0 .5rem}.readerFeedbackIntro{margin:.4rem 0 1rem;color:rgba(11,16,32,.72)}.feedbackFieldset{border:0;padding:0;margin:1rem 0}.feedbackFieldset legend{font-weight:700;margin-bottom:.45rem}.feedbackChoices{display:flex;flex-wrap:wrap;gap:.6rem}.feedbackChoice{display:inline-flex;align-items:center;gap:.4rem;padding:.55rem .8rem;border:1px solid rgba(11,16,32,.16);border-radius:.8rem;background:#fff;cursor:pointer}.feedbackChoice:focus-within{outline:3px solid rgba(181,139,56,.35)}.feedbackTopic{min-height:2.8rem;max-width:100%;padding:.55rem .7rem;border:1px solid rgba(11,16,32,.2);border-radius:.65rem;background:#fff;color:#19283d;font:inherit}.feedbackDisclosure{font-size:.88rem;color:rgba(11,16,32,.7)}.feedbackStatus{min-height:1.4em;font-weight:650;color:#24446d}';
  document.head.appendChild(style);
  var section=document.createElement('section');
  section.className='section tight readerFeedback';
  section.id='readerFeedback';
  section.setAttribute('aria-labelledby','readerFeedbackTitle');
  var card=document.createElement('div');card.className='readerFeedbackCard';
  var heading=document.createElement('h2');heading.id='readerFeedbackTitle';heading.textContent='Help us improve this resource';
  var intro=document.createElement('p');intro.className='readerFeedbackIntro';intro.textContent='Two quick optional choices help us prioritize useful content and tools.';
  var form=document.createElement('form');form.id='readerFeedbackForm';
  var ratingSet=document.createElement('fieldset');ratingSet.className='feedbackFieldset';
  var legend=document.createElement('legend');legend.textContent='Was this resource useful?';ratingSet.appendChild(legend);
  [['helpful','Yes'],['partly_helpful','Somewhat'],['not_helpful','No']].forEach(function(option){
    var label=document.createElement('label');label.className='feedbackChoice';
    var input=document.createElement('input');input.type='radio';input.name='resource_rating';input.value=option[0];input.required=true;
    var text=document.createElement('span');text.textContent=option[1];label.append(input,text);ratingSet.appendChild(label);
  });
  var topicLabel=document.createElement('label');topicLabel.className='feedbackFieldset';topicLabel.appendChild(document.createTextNode('What should we cover next? '));
  var select=document.createElement('select');select.name='topic';select.className='feedbackTopic';
  [['','Optional'],['ai_governance','AI governance'],['validation','Validation and CSV'],['data_integrity','Data integrity'],['gmp_workflows','Practical GMP workflows'],['other','Other topic']].forEach(function(item){var option=document.createElement('option');option.value=item[0];option.textContent=item[1];select.appendChild(option)});
  topicLabel.appendChild(select);
  var disclosure=document.createElement('p');disclosure.className='feedbackDisclosure';
  var privacyLink=document.createElement('a');privacyLink.href='/privacy-policy.html';privacyLink.textContent='Privacy details';
  disclosure.append(document.createTextNode('Optional. If you allow analytics, your rating and selected topic are sent to Google Analytics with this page’s URL. No name, email, or written comment is requested. Do not include patient, company, proprietary, or quality-record information. '),privacyLink,document.createTextNode('.'));
  var submit=document.createElement('button');submit.type='submit';submit.className='btn';submit.textContent='Send optional feedback';
  var status=document.createElement('p');status.className='feedbackStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  form.append(ratingSet,topicLabel,disclosure,submit,status);card.append(heading,intro,form);section.appendChild(card);main.appendChild(section);
  form.addEventListener('submit',function(event){
    event.preventDefault();
    var selected=form.querySelector('input[name="resource_rating"]:checked');
    if(!selected)return;
    if(typeof window.gtag!=='function'){
      status.replaceChildren('Analytics is off. To send feedback, change your ');
      var settings=document.createElement('a');
      settings.href='/cookie-policy.html#analytics-preferences';
      settings.textContent='analytics preferences';
      status.append(settings,'.');
      return;
    }
    var feedback={resource_type:kind,rating:selected.value};
    if(select.value)feedback.topic=select.value;
    window.gtag('event','resource_feedback',feedback);
    form.querySelectorAll('input,select,button').forEach(function(control){control.disabled=true});
    status.textContent='Thank you for sharing your feedback.';
  });
  main.addEventListener('click',function(event){
    var link=event.target.closest('a[href]');
    if(link&&link.origin===window.location.origin&&link.pathname!==pathname&&typeof window.gtag==='function'){
      var download=link.hasAttribute('download')||/\.(pdf|docx|csv)$/i.test(link.pathname);
      var tool=/^\/tools\/(?!index\.html$)[^/]+\.html$/.test(link.pathname);
      if(download)window.gtag('event','worksheet_download_click',{resource_path:link.pathname});
      else if(isArticle&&tool)window.gtag('event','guide_to_tool_click',{tool_path:link.pathname});
    }
    var button=event.target.closest('button');
    if(isTool&&button&&/print|save as pdf/i.test(button.textContent||'')&&typeof window.gtag==='function'){
      window.gtag('event','tool_print_requested');
    }
  },true);
})();
