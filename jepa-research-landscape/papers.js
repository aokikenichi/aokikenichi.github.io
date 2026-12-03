import {citationGraph} from './graphs.js?v=52b819a800';
import {select,tagChoices,classChoices,yearChoices,external} from './research.js?v=52b819a800';

const PAGE_SIZE=24;
const searchable={
  all:['title','alternate_titles','authors','institutions','model_names','paper_id','summary_ja','summary_en'],
  title:['title','alternate_titles'],author:['authors'],model:['model_names'],institution:['institutions']
};
const DATA_FACETS={tech:['technical_tags','technical_tags'],mod:['modality_tags','modalities'],app:['application_tags','applications']};
const STATES={
  indexed_references_retrieved:['参考文献を索引から取得','Indexed reference list retrieved'],
  index_returned_no_refs:['索引が参考文献0件を返した','Index returned zero references'],
  reference_list_unavailable:['参考文献リストを取得できず','Reference list unavailable'],
  edges_observed:['採用集合内への出辺を観測','Outgoing corpus citations observed'],
  no_in_corpus_match_in_retrieved_references:['取得リストに採用集合内の一致なし','No corpus match in the retrieved reference list'],
  unknown:['未確認','Unverified'],
};
function status(c,value){return value in STATES?c.t(...STATES[value]):value??c.t('未確認','Unverified');}
function words(text){return String(text??'').normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);}
function searchMatch(row,term,mode){
  if(!term.length)return true;
  const field=(searchable[mode]??searchable.all).map(key=>Array.isArray(row[key])?row[key].join(' '):row[key]??'')
    .join(' ').normalize('NFKC').toLocaleLowerCase();
  return term.every(token=>field.includes(token));
}
function dateMatch(p,from,to){
  const year=p.first_published_date?.slice(0,4)??'';
  return (!from||year>=from)&&(!to||year<=to);
}
function facet(c,row){
  return Object.entries(DATA_FACETS).flatMap(([key,[field,taxonomy]])=>
    row[field].slice(0,4).map(tag=>c.link('papers',c.tr(c.site.taxonomy[taxonomy][tag]),{class:'pill',
      params:{...Object.fromEntries(new URLSearchParams(location.hash.split('?')[1])),[key]:tag,paper:null,page:null}}))).join('');
}
function patternOf(domain,paper) {
  return !domain || Object.entries(domain.tags).some(([field,values])=>values.some(v=>paper[field]?.includes(v)));
}
function documentLinks(c,p){
  const official=p.official_code_status==='verified_public'&&p.official_code_url?
    external(c,p.official_code_url,c.t('確認済み公式実装','Verified official code'),'pill'):'';
  return `<div class="pills">${external(c,p.original_url,c.t('原論文','Original paper'),'pill')}${official}</div>`;
}
function coverageBlock(c,one){
  const {t,esc,fmt}=c;
  if(!one)return '';
  return `<p class="fine-print">${esc(status(c,one.reference_list_status))} · ${esc(status(c,one.corpus_outgoing_status))}</p>
  <p class="fine-print">${t('観測入次数','Observed indegree')} ${fmt(one.in_degree)} · ${t('観測出次数','Observed outdegree')} ${fmt(one.out_degree)}
    ${one.isolated_in_observed_graph?' · '+t('観測上の孤立','Observed isolate'):''}</p>`;
}
function listOfCitations(c,papers,ids){
  if(!ids.length)return `<p class="fine-print">${c.t('採用集合内で該当する観測記録がありません。','No matching citation was observed within the corpus.')}</p>`;
  const row=id=>`<li>${c.link('papers',papers.get(id)?.title??id,{params:{...Object.fromEntries(c.params),paper:id,page:null}})}</li>`;
  return `<ul>${ids.slice(0,15).map(row).join('')}</ul>`+(ids.length<=15?'':`<details><summary>${c.t('残りを表示','Show remaining')} (${ids.length-15})</summary>
    <ul>${ids.slice(15).map(row).join('')}</ul></details>`);
}
function details(c,p,record,network,all){
  const {t,esc,tr,link,heading,params,site,fmt}=c;
  const back=link('papers',t('検索結果に戻る','Back to search results'),{params:{...Object.fromEntries(params),paper:null}});
  const node=network.nodes.find(one=>one.paper_id===p.paper_id);
  const incoming=network.edges.filter(e=>e.cited_paper_id===p.paper_id).map(e=>e.citing_paper_id);
  const outgoing=network.edges.filter(e=>e.citing_paper_id===p.paper_id).map(e=>e.cited_paper_id);
  const seen=Object.values(site.articles).filter(row=>row.papers.includes(p.paper_id)&&/^[EMAC]\d{2}$/.test(row.id));
  const evidence=p.classification_evidence;
  const facts=[
    [t('論文ID','Paper ID'),`<code>${esc(p.paper_id)}</code>`],
    [t('初出','First release'),esc(p.first_published_date)+(p.first_published_date_precision==='month'?' · '+t('月精度','month precision'):'')],
    ['DOI',p.doi?external(c,'https://doi.org/'+encodeURI(p.doi),p.doi):esc(t('未確認','Unverified'))],
    [t('正式公開','Formal publication'),esc(p.formal_publication_date??t('未確認','Unverified'))],
    [t('研究の性質','Research type'),esc(tr(site.taxonomy.research_nature[p.research_nature]))],
    [t('モデル','Models'),esc(p.model_names?.join(' · ')||t('記録なし','No recorded model name'))],
    [t('所属','Institutions'),esc(p.institutions?.join(' · ')||t('未確認','Unverified'))],
    [t('会議・誌名','Venue'),esc(p.venue||t('未確認','Unverified'))],
    [t('書誌の確認状態','Bibliographic verification'),esc(p.bibliographic_verification)],
    [t('公式コード','Official code'),esc(c.codeState(p.official_code_status))],
  ];
  const recordFields=[
    ['research_problem',t('研究課題','Research question')],['proposed_method',t('提案手法','Method')],
    ['architecture',t('アーキテクチャ','Architecture')],['learning_objective',t('学習目的','Objective')],
    ['evaluation',t('評価','Evaluation')],['main_results',t('主な結果','Results')],
    ['limitations',t('限界','Limitations')],['historical_significance',t('研究史上の位置づけ','Historical significance')],
  ];
  return `${heading(p.title,p.authors.join(' · '),'Paper Explorer')}<div class="paper-grid">
  <section class="detail"><div class="actions">${back} ${c.group(p.primary_class)} ${record?`<span class="status">${t('主要論文','Key study')}</span>`:''}</div>
  ${documentLinks(c,p)}
  <h2>${t('概要と貢献','Summary and contribution')}</h2>
  <p lang="${c.lang}">${esc(c.lang==='ja'?p.summary_ja:p.summary_en)}</p>
  ${p.technical_contribution&&p.technical_contribution!==(c.lang==='ja'?p.summary_ja:p.summary_en)?`<p class="fine-print" lang="en">${esc(p.technical_contribution)}</p>`:''}
  <div class="pills">${facet(c,p)}</div>
  <h2>${t('書誌・分類と根拠','Bibliography and classification')}</h2>
  <dl>${facts.map(([label,value])=>`<dt>${esc(label)}</dt><dd>${value}</dd>`).join('')}</dl>
  <p>${esc(tr(p.classification_reason))}</p>${evidence?.url?`<p class="fine-print">${external(c,evidence.url,t('分類根拠の原典','Classification source'))} · ${esc(evidence.section??'')}</p>`:''}
  ${record?`<h2>${t('主要論文の詳細分析','Key study analysis')}</h2>
    <p class="fine-print">${esc(record.verification_status)} · ${esc(record.evidence_location)} · Deep Research</p>
    <dl>${recordFields.filter(([key])=>record[key]).map(([key,label])=>`<dt>${esc(label)}</dt><dd>${esc(tr(record[key]))}</dd>`).join('')}</dl>
    ${record.editorial_note?`<p class="notice">${esc(tr(record.editorial_note))}</p>`:''}
    <div class="actions">${link('map',t('研究進展マップで見る','Show in research map'),{class:'button',params:{view:'all',node:p.paper_id}})}
    ${external(c,record.paper_url,t('分析対象の原典','Source for this analysis'),'pill')}</div>`:''}
  <h2>${t('コーパス内の書誌引用','Bibliographic citations inside the corpus')}</h2>
  ${coverageBlock(c,node)}
  <p class="fine-print">${t('引用側から被引用側へ。取得状況や収録範囲によって未観測の引用があります。',
    'Arrows run from citing paper to cited paper. Coverage and inclusion criteria leave some citations unobserved.')}</p>
  <h3>${t('この論文を引用','Cites this paper')} (${fmt(incoming.length)})</h3>${listOfCitations(c,all,incoming)}
  <h3>${t('この論文から引用','Cited by this paper')} (${fmt(outgoing.length)})</h3>${listOfCitations(c,all,outgoing)}
  ${link('network',t('引用ネットワークの近傍を表示','Show citation neighbors'),{class:'button',params:{mode:'neighbors',paper:p.paper_id}})}
  </section><aside><div class="inspector"><h3>${t('関連記事','Related articles')}</h3>
  ${seen.length?`<ul>${seen.map(row=>`<li>${c.article(row.id)}</li>`).join('')}</ul>`:
    `<p>${t('関連する公開記事の登録はありません。','No article currently links to this paper.')}</p>`}
  ${record?`<h3>${t('関連する主要論文','Related key studies')}</h3>
    <ul>${record.related_paper_ids.map(id=>`<li>${c.paper(id,all.get(id)?.title??id)}</li>`).join('')}</ul>`:''}
  </div></aside></div>`;
}
export async function explorer(c,valid){
  const [papers,core]=await Promise.all(['papers','core'].map(c.get));
  if(!valid())return;
  const {t,heading,esc,fmt,site,params,link}=c;
  const byId=new Map(papers.map(p=>[p.paper_id,p]));
  const keyPapers=new Map(core.map(p=>[p.paper_id,p]));
  const selected=params.get('paper');
  if(selected&&byId.has(selected)){
    const network=await c.get('network');
    if(!valid())return;
    const p=byId.get(selected);
    document.title=p.title+' | Paper Explorer';
    c.main.innerHTML=`<div class="shell">${details(c,p,keyPapers.get(selected),network,byId)}</div>`;
    return;
  }
  const domain=site.domains[params.get('domain')];
  const codeChoices=[['',t('すべて','All')],...['verified_public','author_link','unknown','not_applicable'].map(key=>[key,c.codeState(key)])];
  c.main.innerHTML=`<div class="shell">${heading('Paper Explorer',t('採用コーパスを検索し、書誌情報、調査根拠、観測された引用から原論文に進めます。',
  'Search the included corpus, inspect bibliographic evidence and observed citations, and open the original papers.'))}
  ${selected?`<p class="notice">${t('該当する論文IDがありません。','That paper ID is outside this corpus.')}</p>`:''}
  ${domain?`<p class="notice">${t('応用領域で絞り込み中','Filtered by domain')} · ${c.article(params.get('domain'))}
    <button type="button" id="clear-domain" class="button">${t('領域指定を解除','Clear domain')}</button></p>`:''}
  <form id="paper-filters" class="filters">
    <label class="search">${t('キーワード','Keywords')}<input type="search" name="q" id="paper-query" value="${esc(params.get('q'))}"
      placeholder="${t('タイトル、著者、モデル、所属、日英概要…','Title, author, model, institution or summary…')}"></label>
    ${select(c,'field',t('検索対象','Search field'),[
      ['all',t('すべて','All fields')],['title',t('タイトル','Title')],['author',t('著者','Author')],['model',t('モデル','Model')],
      ['institution',t('所属','Institution')]],'all')}
    ${select(c,'from',t('開始年','From'),yearChoices(c))}
    ${select(c,'to',t('終了年','Through'),yearChoices(c))}
    ${select(c,'class',t('主分類','Class'),classChoices(c))}
    ${select(c,'tech',t('技術課題','Technical topic'),tagChoices(c,'technical_tags'))}
    ${select(c,'mod',t('モダリティ','Modality'),tagChoices(c,'modalities'))}
    ${select(c,'app',t('応用','Application'),tagChoices(c,'applications'))}
    ${select(c,'nature',t('研究の性質','Research type'),tagChoices(c,'research_nature'))}
    ${select(c,'code',t('実装の確認状態','Code status'),codeChoices)}
    <label class="check"><input type="checkbox" name="core"${params.get('core')==='1'?' checked':''}>${t('主要46件のみ','Key studies only')}</label>
    <button class="button" type="reset">${t('条件を解除','Clear filters')}</button>
  </form>
  <div class="list-stats"><p id="paper-count" aria-live="polite" class="fine-print"></p>
    <div class="actions"><label class="field">${t('並び順','Sort order')}
    <select id="paper-sort"><option value="new">${t('新着順','Newest first')}</option><option value="old">${t('年代順','Oldest first')}</option>
      <option value="title">${t('タイトル順','Title A–Z')}</option></select></label>
      ${link('network',t('書誌引用ネットワーク','Citation network'),{class:'button'})}
      <a class="button" href="./data/papers.csv" download>${t('収録論文CSV','Download corpus CSV')}</a>
      ${link('about',t('データの範囲','Data coverage'))}</div></div>
    <div id="paper-results"></div></div>`;
  const form=document.getElementById('paper-filters');
  const input=document.getElementById('paper-query');
  const sort=document.getElementById('paper-sort');
  const results=document.getElementById('paper-results');
  sort.value=['new','old','title'].includes(params.get('sort'))?params.get('sort'):'new';
  let page=Math.max(1,Math.floor(Number(params.get('page')))||1);
  function paint({save=true}={}){
    const field=Object.fromEntries(new FormData(form).entries());
    const term=words(field.q);
    const pool=papers.filter(row=>searchMatch(row,term,field.field)
      &&dateMatch(row,field.from,field.to)
      &&(!field.class||row.primary_class===field.class)
      &&Object.entries(DATA_FACETS).every(([key,[tag]])=>!field[key]||row[tag].includes(field[key]))
      &&(!field.nature||row.research_nature===field.nature)
      &&(!field.code||row.official_code_status===field.code)
      &&(!field.core||keyPapers.has(row.paper_id))&&patternOf(domain,row));
    pool.sort((a,b)=>{
      if(sort.value==='title')return a.title.localeCompare(b.title)||a.paper_id.localeCompare(b.paper_id);
      return (sort.value==='old'?1:-1)*a.first_published_date.localeCompare(b.first_published_date)||a.title.localeCompare(b.title);
    });
    const total=pool.length,maxPage=Math.max(1,Math.ceil(total/PAGE_SIZE));
    page=Math.min(page,maxPage);
    const slice=pool.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
    const updates={...field,core:field.core?'1':null,sort:sort.value==='new'?null:sort.value,page:page===1?null:page,paper:null};
    if(save)c.set(updates,{replace:true,rerender:false});
    document.getElementById('paper-count').textContent=t(`${fmt(total)}件 / ${fmt(papers.length)}件`,`${fmt(total)} of ${fmt(papers.length)} papers`);
    results.innerHTML=total?`<ul class="paper-list">${slice.map(row=>{
      const overview=c.lang==='ja'?row.summary_ja:row.summary_en;
      return `<li class="paper-row">${c.group(row.primary_class)} ${keyPapers.has(row.paper_id)?`<span class="status">${t('主要論文','Key study')}</span>`:''}
      <h3>${link('papers',row.title,{params:{...Object.fromEntries(params),...updates,paper:row.paper_id}})}</h3>
      <small>${esc(row.first_published_date.slice(0,4))} · ${esc(row.authors.slice(0,5).join(' · '))}${row.authors.length>5?' et al.':''}
      ${row.model_names.length?' · '+esc(row.model_names.join(' / ')):''}</small><p lang="${c.lang}">${esc(overview)}</p>
      <details><summary>${t('英語の概要','Japanese summary')}</summary><p lang="${c.lang==='ja'?'en':'ja'}">${esc(c.lang==='ja'?row.summary_en:row.summary_ja)}</p></details>
      <div class="pills">${facet(c,row)}${external(c,row.original_url,t('原論文','Original paper'),'pill')}</div></li>`;
    }).join('')}</ul><div class="actions"><button type="button" class="button" data-page="-1"${page===1?' disabled':''}>${t('前へ','Previous')}</button>
    <span>${page} / ${maxPage}</span><button type="button" class="button" data-page="1"${page===maxPage?' disabled':''}>${t('次へ','Next')}</button></div>
    <p class="fine-print">${t('並び順は書誌情報に基づきます。','Sorting uses bibliographic information.')}</p>`:
      `<p class="notice">${t('条件に合う論文がありません。','No papers match these filters.')}</p>`;
    results.querySelectorAll('[data-page]').forEach(button=>button.onclick=()=>{page+=Number(button.dataset.page);paint();results.scrollIntoView({block:'start'});});
  }
  form.onsubmit=event=>event.preventDefault();
  form.onreset=event=>{
    event.preventDefault();
    c.set({q:null,field:null,class:null,from:null,to:null,tech:null,mod:null,app:null,nature:null,code:null,core:null,sort:null,page:null,domain:null,paper:null});
  };
  document.getElementById('clear-domain')?.addEventListener('click',()=>c.set({domain:null,page:null}));
  form.onchange=()=>{page=1;paint();};
  sort.onchange=()=>{page=1;paint();};
  input.oninput=()=>{page=1;paint();};
  paint({save:false});
}

export async function citationView(c,valid) {
  const [net,comm]=await Promise.all([c.get('network'),c.get('communities')]);
  if(!valid())return;
  const {t,fmt,esc,tr,params,heading,link}=c;
  const selected=params.get('paper');
  const mode=params.get('mode')||'communities';
  const group=params.get('community');
  const byId=new Map(net.nodes.map(node=>[node.paper_id,node]));
  const chosen=byId.get(selected);
  const pool=net.nodes.filter(row=>dateMatch(row,params.get('from'),params.get('to'))
      &&(!params.get('class')||row.primary_class===params.get('class'))
      &&(!group||row.community_id===group));
  const edgesOf=net.edges.filter(edge=>[edge.citing_paper_id,edge.cited_paper_id].includes(selected));
  const neighbor=new Set(edgesOf.flatMap(e=>[e.citing_paper_id,e.cited_paper_id]));
  const nodes=mode==='neighbors'?pool.filter(row=>row.paper_id===selected||neighbor.has(row.paper_id)):pool;
  const ids=new Set(nodes.map(row=>row.paper_id));
  const edges=(mode==='neighbors'?edgesOf:net.edges).filter(e=>ids.has(e.citing_paper_id)&&ids.has(e.cited_paper_id));
  const census=net.census;
  const choices=comm.communities.map(row=>[row.community_id,row.community_id+' · '+tr(row.name)]);
  const hint=t('引用する論文から引用される論文へ。選択中の論文の引用方向を矢印で示します。',
    'Citations point from the citing paper to the cited paper. Arrows show the selected paper’s citation directions.');
  c.main.innerHTML=`<div class="shell">${heading(t('書誌引用ネットワーク','Bibliographic Citation Network'),hint,'Paper Explorer')}
  <div class="actions">${link('papers',t('論文探索','Paper Explorer'),{class:'button'})}
    ${chosen?c.paper(selected,t('選択論文の詳細','Selected paper details'),'button'):''}</div>
  <div class="section">
  <p class="fine-print">${t(`${fmt(census.node_count)}論文・${fmt(census.edge_count)}辺。観測上の孤立${census.isolated_node_count}件。索引の取得状況を各論文で確認できます。`,
  `${fmt(census.node_count)} papers and ${fmt(census.edge_count)} observed citations. ${census.isolated_node_count} observed isolates. Check index coverage for each paper.`)}</p>
  <div class="segment" role="group" aria-label="${t('表示方法','Network view')}">
  ${[['communities',t('コミュニティ','Communities')],['all',t('全体','Full graph')],['neighbors',t('選択論文の近傍','Selected paper’s neighbors')]].map(([value,label])=>
    `<button type="button" class="button" data-netmode="${value}" aria-pressed="${mode===value}">${label}</button>`).join('')}</div>
  <form id="net-filters" class="filters">
  ${select(c,'community',t('コミュニティ','Community'),[['',t('すべて','All')],...choices])}
  ${select(c,'from',t('開始年','From'),yearChoices(c))}${select(c,'to',t('終了年','Through'),yearChoices(c))}
  ${select(c,'class',t('主分類','Class'),classChoices(c))}
  ${select(c,'paper',t('選択論文','Select a paper'),[['',t('論文を選ぶ','Choose a paper')],...net.nodes.map(row=>[row.paper_id,row.title.slice(0,70)])])}
  <button class="button" type="reset">${t('フィルターを戻す','Reset filters')}</button></form>
  <div class="legend">${['A','B','C'].map(key=>c.group(key)).join('')}</div>
  <p class="fine-print">${t('表示','Showing')} ${fmt(nodes.length)} ${t('論文','papers')} / ${fmt(edges.length)} ${t('書誌引用','citations')}</p>
  <div class="graph-layout"><div id="network-plot" class="graph-wrap"></div><aside class="inspector" id="network-detail"></aside></div>
  <p class="fine-print">${t('配置は事前計算された固定配置です。コミュニティは観測引用に基づきモジュラリティを最適化した結果で、確立した研究分野の分類とは異なります。',
  'Positions are precomputed. Communities come from optimizing modularity in the observed graph and do not establish disciplinary categories.')}</p>
  </div></div>`;
  const choose=id=>c.set({paper:id},{replace:true});
  citationGraph(document.getElementById('network-plot'),{nodes,edges,selected,mode,
    text:{...c.graphText,graph:t('コーパス内の書誌引用グラフ','Within-corpus bibliographic citation graph')},
    selectNode:choose,selectCommunity:id=>c.set({community:id},{replace:true})});
  const inspect=document.getElementById('network-detail');
  if(chosen){
    const into=edgesOf.filter(e=>e.cited_paper_id===selected).slice(0,9);
    const out=edgesOf.filter(e=>e.citing_paper_id===selected).slice(0,9);
    inspect.innerHTML=`${c.group(chosen.primary_class)}<h3>${esc(chosen.title)}</h3>${coverageBlock(c,chosen)}
    ${!ids.has(selected)?`<p class="notice">${t('選択論文は現在の条件では非表示です。','The selected paper is outside the current filters.')}</p>`:''}
    ${c.paper(selected,t('論文詳細','Paper details'),'button')}
    ${into.length?`<h4>${t('引用元','Citing papers')}</h4><ul>${into.map(e=>`<li>${link('network',byId.get(e.citing_paper_id).title,{params:{...Object.fromEntries(params),paper:e.citing_paper_id}})}</li>`).join('')}</ul>`:''}
    ${out.length?`<h4>${t('引用先','Cited papers')}</h4><ul>${out.map(e=>`<li>${link('network',byId.get(e.cited_paper_id).title,{params:{...Object.fromEntries(params),paper:e.cited_paper_id}})}</li>`).join('')}</ul>`:''}`;
  }else{
    inspect.innerHTML=`<h3>${t('引用の詳細','Citation details')}</h3><p>${t('点または一覧から論文を選ぶと、観測された引用と確認状態を表示します。',
      'Select a node or choose a paper from the list to see observed citations and coverage.')}</p>`;
  }
  const form=document.getElementById('net-filters');
  form.onsubmit=event=>event.preventDefault();
  form.onchange=event=>{
    const one=event.target;
    if(one.name)c.set({[one.name]:one.value||null});
  };
  form.onreset=event=>{
    event.preventDefault();
    c.set({community:null,from:null,to:null,class:null,paper:null,mode:null});
  };
  document.querySelectorAll('[data-netmode]').forEach(button=>button.onclick=()=>c.set({mode:button.dataset.netmode}));
}
