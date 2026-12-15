(() => {
  const input=document.getElementById('siteSearch');
  const filter=document.getElementById('typeFilter');
  const status=document.getElementById('searchStatus');
  const results=document.getElementById('searchResults');
  if(!input||!filter||!status||!results)return;
  const clean=value=>(value||'').toLocaleLowerCase().normalize('NFD');
  let items=[];
  let incomplete=false;
  let ready=false;
  function render(item){
    const card=document.createElement('article');card.className='card';card.dataset.resultId=item.id;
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
    if(!ready)return;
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
  const kinds=['article','tool','news'];
  const safeItem=item=>{
    if(!item||!kinds.includes(item.type)||typeof item.id!=='string'||!item.id.startsWith(item.type+':')||
       typeof item.title!=='string'||!item.title.trim()||typeof item.summary!=='string'||
       typeof item.category!=='string'||!Array.isArray(item.tags)||!item.tags.every(tag=>typeof tag==='string')||
       typeof item.url!=='string')return false;
    return {article:/^\/articles\/[a-z0-9-]+\.html$/,tool:/^\/tools\/[a-z0-9-]+\.html$/,news:/^\/news\.html#[a-z0-9%_-]+$/i}[item.type].test(item.url);
  };
  fetch('/data/search-index.json',{cache:'no-cache'}).then(response=>{
    if(!response.ok)throw Error('Resource list unavailable');
    return response.json();
  }).then(index=>{
    if(!index||index.version!==1||!Array.isArray(index.items))throw Error('Invalid resource list');
    const seen=new Set();
    items=index.items.filter(item=>{
      if(!safeItem(item)||seen.has(item.id))return false;
      seen.add(item.id);return true;
    });
    if(!items.length)throw Error('Empty resource list');
    incomplete=items.length!==index.items.length||
      kinds.some(kind=>!index.counts?.[kind]||index.counts[kind]!==items.filter(item=>item.type===kind).length);
    ready=true;
    update();
  }).catch(()=>{
    status.textContent='The resource list could not load.';
    const p=document.createElement('p');p.textContent='Browse the full lists instead: ';
    [['articles.html','articles'],['tools/','tools'],['news.html','news']].forEach(([href,label],i)=>{if(i)p.append(i===2?' or ':', ');const link=document.createElement('a');link.href=href;link.textContent=label;p.appendChild(link)});
    results.appendChild(p);
  });
})();