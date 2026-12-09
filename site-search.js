(() => {
  const input=document.getElementById('siteSearch');
  const filter=document.getElementById('typeFilter');
  const status=document.getElementById('searchStatus');
  const results=document.getElementById('searchResults');
  if(!input||!filter||!status||!results)return;
  const clean=value=>(value||'').toLocaleLowerCase().normalize('NFD');
  let items=[];
  let incomplete=false;
  function render(item){
    const card=document.createElement('article');card.className='card';
    const meta=document.createElement('div');meta.className='cardMeta';
    const badge=document.createElement('span');badge.className='badge2';badge.textContent={article:'Article',tool:'Free tool',news:'News'}[item.type];meta.appendChild(badge);
    if(item.category){const category=document.createElement('span');category.textContent=item.category;meta.appendChild(category)}
    const heading=document.createElement('h2');heading.className='cardTitle2';
    const titleLink=document.createElement('a');titleLink.href=item.url;titleLink.textContent=item.title;heading.appendChild(titleLink);card.append(meta,heading);
    if(item.summary){const p=document.createElement('p');p.textContent=item.summary;card.appendChild(p)}
    const action=document.createElement('a');action.className='link';action.href=item.url;action.textContent={article:'Read article →',tool:'Open tool →',news:'Read update →'}[item.type];card.appendChild(action);
    results.appendChild(card);
  }
  function update(){
    const query=clean(input.value.trim()),kind=filter.value;results.replaceChildren();
    if(!query){
      status.textContent=items.length?'Search is ready. Type a word or phrase to find matching articles, tools, and news.':'No searchable resources were found.';
      if(incomplete)status.textContent+=' Some resource listings could not load.';
      return;
    }
    const terms=query.split(/\s+/);
    const matches=items.map(item=>{const text=clean([item.title,item.summary,item.category,...(item.tags||[])].join(' '));const title=clean(item.title);const score=terms.reduce((n,term)=>n+(text.includes(term)?(title.includes(term)?3:1):0),0);return{item,score}})
      .filter(x=>x.score&&(kind==='all'||x.item.type===kind)).sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title));
    matches.forEach(x=>render(x.item));
    status.textContent=matches.length?matches.length+(matches.length===1?' result':' results'):'No matches. Try a shorter or different search term.';
    if(incomplete)status.textContent+=' Some resource listings could not load.';
  }
  input.value=new URLSearchParams(location.search).get('q')||'';
  input.addEventListener('input',update);filter.addEventListener('change',update);
  Promise.allSettled([
    fetch('/data/posts.json').then(response=>{if(!response.ok)throw Error('Article list unavailable');return response.json()}),
    fetch('/tools/index.html').then(response=>{if(!response.ok)throw Error('Tool list unavailable');return response.text()}),
    fetch('/news.html').then(response=>{if(!response.ok)throw Error('News list unavailable');return response.text()})
  ]).then(lists=>{
    if(lists.every(list=>list.status==='rejected'))throw Error('All listings unavailable');
    incomplete=lists.some(list=>list.status==='rejected');
    const [posts,toolsHtml,newsHtml]=lists.map(list=>list.status==='fulfilled'?list.value:null);
    items=(posts||[]).filter(post=>post.published).map(post=>({type:'article',title:post.title,summary:post.summary||'',category:post.category||'Article',tags:post.tags||[],url:'/articles/'+encodeURIComponent(post.slug)+'.html'}));
    const doc=new DOMParser().parseFromString(toolsHtml||'','text/html');
    doc.querySelectorAll('.cards .card').forEach(card=>{
      const anchor=card.matches('a[href]')?card:card.querySelector('a[href]');if(!anchor)return;
      items.push({type:'tool',title:card.querySelector('.cardTitle2,h2,h3')?.textContent.trim()||anchor.textContent.trim(),summary:card.querySelector('p')?.textContent.trim()||'',category:card.querySelector('.badge2,.badge')?.textContent.trim()||'Tool',tags:[],url:new URL(anchor.getAttribute('href'),location.origin+'/tools/').pathname});
    });
    const news = new DOMParser().parseFromString(newsHtml||'', 'text/html');
    for (const section of news.querySelectorAll('main .articleContent section[aria-labelledby]')) {
      const heading = section.querySelector('h3[id]');
      if (!heading) continue;
      const paragraphs = section.querySelectorAll('p');
      items.push({
        type: 'news',
        title: heading.textContent.trim(),
        summary: paragraphs[1]?.textContent.trim() || '',
        category: 'Regulatory updates',
        url: '/news.html#' + encodeURIComponent(heading.id),
      });
    }
    update();
  }).catch(()=>{
    status.textContent='The resource list could not load.';
    const p=document.createElement('p');p.textContent='Browse the full lists instead: ';
    [['articles.html','articles'],['tools/','tools'],['news.html','news']].forEach(([href,label],i)=>{if(i)p.append(i===2?' or ':', ');const link=document.createElement('a');link.href=href;link.textContent=label;p.appendChild(link)});
    results.appendChild(p);
  });
})();