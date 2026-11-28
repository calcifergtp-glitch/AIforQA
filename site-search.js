(() => {
  const input=document.getElementById('siteSearch');
  const filter=document.getElementById('typeFilter');
  const status=document.getElementById('searchStatus');
  const results=document.getElementById('searchResults');
  if(!input||!filter||!status||!results)return;
  const clean=value=>(value||'').toLocaleLowerCase().normalize('NFD');
  let items=[];
  function render(item){
    const card=document.createElement('article');card.className='card';
    const meta=document.createElement('div');meta.className='cardMeta';
    const badge=document.createElement('span');badge.className='badge2';badge.textContent=item.type==='article'?'Article':'Free tool';meta.appendChild(badge);
    if(item.category){const category=document.createElement('span');category.textContent=item.category;meta.appendChild(category)}
    const heading=document.createElement('h2');heading.className='cardTitle2';
    const titleLink=document.createElement('a');titleLink.href=item.url;titleLink.textContent=item.title;heading.appendChild(titleLink);card.append(meta,heading);
    if(item.summary){const p=document.createElement('p');p.textContent=item.summary;card.appendChild(p)}
    const action=document.createElement('a');action.className='link';action.href=item.url;action.textContent=item.type==='article'?'Read article →':'Open tool →';card.appendChild(action);
    results.appendChild(card);
  }
  function update(){
    const query=clean(input.value.trim()),kind=filter.value;results.replaceChildren();
    if(!query){status.textContent=items.length?'Search is ready. Type a word or phrase to find matching articles and tools.':'No searchable resources were found.';return}
    const terms=query.split(' ').filter(Boolean);
    const matches=items.map(item=>{const text=clean([item.title,item.summary,item.category,...(item.tags||[])].join(' '));const title=clean(item.title);const score=terms.reduce((n,term)=>n+(text.includes(term)?(title.includes(term)?3:1):0),0);return{item,score}})
      .filter(x=>x.score&&(kind==='all'||x.item.type===kind)).sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title));
    matches.forEach(x=>render(x.item));
    status.textContent=matches.length?matches.length+(matches.length===1?' result':' results'):'No matches. Try a shorter or different search term.';
  }
  input.value=new URLSearchParams(location.search).get('q')||'';
  input.addEventListener('input',update);filter.addEventListener('change',update);
  Promise.all([
    fetch('/data/posts.json').then(response=>{if(!response.ok)throw Error('Article list unavailable');return response.json()}),
    fetch('/tools/index.html').then(response=>{if(!response.ok)throw Error('Tool list unavailable');return response.text()})
  ]).then(([posts,toolsHtml])=>{
    items=posts.filter(post=>post.published).map(post=>({type:'article',title:post.title,summary:post.summary||'',category:post.category||'Article',tags:post.tags||[],url:'/articles/'+encodeURIComponent(post.slug)+'.html'}));
    const doc=new DOMParser().parseFromString(toolsHtml,'text/html');
    doc.querySelectorAll('.cards .card').forEach(card=>{
      const anchor=card.matches('a[href]')?card:card.querySelector('a[href]');if(!anchor)return;
      items.push({type:'tool',title:card.querySelector('.cardTitle2,h2,h3')?.textContent.trim()||anchor.textContent.trim(),summary:card.querySelector('p')?.textContent.trim()||'',category:card.querySelector('.badge2,.badge')?.textContent.trim()||'Tool',tags:[],url:new URL(anchor.getAttribute('href'),location.origin+'/tools/').pathname});
    });
    status.textContent='Ready to search '+items.filter(item=>item.type==='article').length+' articles and '+items.filter(item=>item.type==='tool').length+' tools.';update();
  }).catch(()=>{
    status.textContent='The resource list could not load.';
    const p=document.createElement('p');p.textContent='Browse the full lists instead: ';
    [['articles.html','articles'],['tools/index.html','tools']].forEach(([href,label],i)=>{if(i)p.append(' or ');const link=document.createElement('a');link.href=href;link.textContent=label;p.appendChild(link)});
    results.appendChild(p);
  });
})();