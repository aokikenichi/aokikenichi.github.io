import { heroGraph, SYMBOLS } from './graphs.js?v=52b819a800';
import { svgDiagram } from './figures.js?v=52b819a800';
import { applications, external, researchMap, trends } from './research.js?v=52b819a800';
import { explorer, citationView } from './papers.js?v=52b819a800';

const main = document.querySelector('main');
const masthead = document.getElementById('masthead');
const footer = document.getElementById('footer');
const siteTitle='JEPA Research Landscape';
const subtitle='From First Encounters to Research Frontiers';
const alphaNotice=['AIが制作したアルファ版です。人間の専門家による内容の検証は未実施です。',
  'This alpha was produced with AI. The content has not been reviewed by human subject-matter experts.'];
const cache=new Map();
const revision=new URL(import.meta.url).search;
const loadedScripts=new Map();
let generation=0, figureNumber=0;
let site, translations;
const paths=[
  ['discover','Discover JEPA','入門','五つの導入記事から、予測・表現・行動のつながりを知る。','Five introductory articles connect prediction, representations and action.'],
  ['map','Research Evolution','研究進展','主要論文の系譜、四つの時代、LeCunの構想と到達点。','Explore the research lineage, four periods and progress on LeCun’s vision.'],
  ['architecture','Architecture Guide','技術解説','主要モデルの仕組み、学習目的、比較表、技術図解。','Study key architectures, objectives, comparison tables and diagrams.'],
  ['applications','Application Landscape','応用領域','ロボティクスから科学データまで、九つの領域を探索。','Explore nine domains, from robotics to scientific data.'],
  ['deep-dives','Technical Deep Dives','専門コラム','専門コラム、数式、手法の比較、原典の読書ガイド。','Read technical columns, equations, comparisons and primary-source guides.'],
  ['trends','Research Trends & Frontiers','動向と課題','採用コーパスの定量分析と九つの未解決課題。','Quantitative corpus analysis and nine open research problems.'],
  ['papers','Paper Explorer','論文探索','論文・原典・公式実装と、観測された書誌引用を検索。','Find papers, primary sources, verified implementations and observed citations.'],
];
const columnsByKind={E:'discover',M:'architecture',D:'architecture',T:'architecture',A:'applications',
  C:'deep-dives',XD:'deep-dives',XT:'deep-dives',G:'glossary',R:'map',L:'home'};
const groups={A:['本線','Core Research Lineage'],B:['改善提案','Methodological Extensions'],C:['応用への広がり','Domain Expansion']};
const statuses={verified_public:['公式公開確認','Official public code verified'],author_link:['著者リンク','Author link'],
  unknown:['未確認','Unverified'],not_applicable:['対象外','Not applicable']};

function get(name){
  if (!cache.has(name)) cache.set(name,fetch(`./data/${name}.json${revision}`).then(response=>{
    if(!response.ok) throw new Error(`${name}: ${response.status}`);
    return response.json();
  }).catch(err=>{cache.delete(name);throw err;}));
  return cache.get(name);
}
function script(name, path){
  if (!loadedScripts.has(name)) loadedScripts.set(name,new Promise((resolve,reject)=>{
    const el=document.createElement('script'); el.src=path; el.onload=resolve; el.onerror=reject; document.head.append(el);
  }));
  return loadedScripts.get(name);
}
export function esc(value) {
  return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function readLocation(){
  const [path,search]=location.hash.slice(1).split('?');
  const [route,id]=(!path||path==='main-content'?'home':path).split('/');
  return {route,id,params:new URLSearchParams(search)};
}

function context(route,id,params){
  const lang=params.get('lang')==='en'?'en':'ja';
  const t=(ja,en)=>lang==='ja'?ja:en;
  const tr=text=>lang==='en'?(translations[text]??text):text;
  const localized=(value)=>value?.[lang]||value?.ja||'';
  const fmt=value=>new Intl.NumberFormat(lang).format(value);
  const url=(path,values={})=>{
    const q=new URLSearchParams();
    for (const [key,value] of Object.entries(values)) if(value!==''&&value!==null&&value!==undefined) q.set(key,value);
    if(lang==='en') q.set('lang','en');
    const query=q.toString();
    return '#'+path+(query?'?'+query:'');
  };
  const set=(updates,{replace=false,rerender=true}={})=>{
    const current=readLocation();
    const next=new URLSearchParams(current.route===route&&current.id===id?current.params:params);
    for (const [key,value] of Object.entries(updates)) {
      if(value===null||value===undefined||value==='') next.delete(key); else next.set(key,value);
    }
    const newHash='#'+route+(id?'/'+id:'')+(next.size?'?'+next.toString():'');
    if(location.hash===newHash) return;
    if(replace || !rerender) {
      history.replaceState(null,'',newHash);
      if (rerender) render({keepScroll:true});
    } else {
      const before=location.hash;
      if(before.split('?')[0]===newHash.split('?')[0]) {
        history.pushState(null,'',newHash);
        render({keepScroll:true});
      } else location.hash=newHash;
    }
  };
  const link=(path,label,attrs={})=>`<a href="${esc(url(path,attrs.params))}"${attrs.class?` class="${esc(attrs.class)}"`:''}>${esc(label)}</a>`;
  const article=(id,style='',label='')=>site.articles[id]?link('article/'+id,label||localized(site.articles[id].title),{class:style}):esc(id);
  const paper=(id,label=id,style='')=>link('papers',label,{params:{paper:id},class:style});
  const heading=(title,lead='',eye='')=>`<div class="page-head">${eye?`<p class="eyebrow">${esc(eye)}</p>`:''}
    <h1${/^[A-Za-z]/.test(title)?' class="english"':''}>${esc(title)}</h1>${lead?`<p>${esc(lead)}</p>`:''}</div>`;
  const group=(key,full=true)=>`<span class="class-tag class-${esc(key)}"><span class="symbol" aria-hidden="true">${SYMBOLS[key]??''}</span>${esc(key)}${full?' '+esc(t(...(groups[key]??['','']))):''}</span>`;
  const codeState=(value)=>t(...(statuses[value]??statuses.unknown));
  const groupText=key=>`${key} ${t(...(groups[key]??['','']))}`;
  const mark=document.querySelector('#main-content');
  return {lang,t,tr,localized,fmt,url,set,link,paper,article,heading,group,groupText,codeState,route,id,params,site,get,main:mark,esc,
    graphText:{reset:t('位置を戻す','Reset view'),plus:t('拡大','Zoom in'),minus:t('縮小','Zoom out')}};
}
function seriesLinks(t){
  const base='https://aokikenichi.github.io/';
  return `<a href="${base}">${t('個人サイトへ戻る','Back to personal site')}</a><span class="series-label">${t('研究シリーズ','Research Landscape')}</span><a href="${base}jepa-research-landscape/" aria-current="true">JEPA</a><a href="${base}successor-representation-landscape/">SR</a><a href="${base}active-inference-research-landscape/">${t('能動推論','Active Inference')}</a>`;
}
function shell(c){
  const {t,url,route,lang,link}=c;
  document.documentElement.lang=lang;
  masthead.innerHTML=`<div class="shell top"><a class="brand" href="${esc(url('home'))}"><img alt="" src="./mark.svg"><span>JEPA Research<br>Landscape</span></a>
    <nav id="nav" class="nav" aria-label="${t('主なページ','Main navigation')}">${paths.map(([id,name,ja])=>
      `<a href="${esc(url(id))}"${(route===id||(route==='article'&&columnsByKind[c.id?.replace(/\d+$/,'')]===id))?' aria-current="page"':''}>${lang==='ja'?ja:name.replace('Research Trends & Frontiers','Trends & Frontiers').replace('Technical Deep Dives','Deep Dives').replace('Application Landscape','Applications').replace('Architecture Guide','Architecture')}</a>`).join('')}</nav>
    <div class="toolbar-right"><button class="button menu-button" type="button" id="menu" aria-expanded="false" aria-controls="nav">${t('メニュー','Menu')}</button>
    <div class="lang" role="group" aria-label="${t('表示言語','Display language')}">
    <button type="button" data-lang="ja" lang="ja" aria-pressed="${lang==='ja'}">日本語</button>
    <button type="button" data-lang="en" lang="en" aria-pressed="${lang==='en'}">EN</button></div></div></div><nav class="shell series-nav" aria-label="${t('研究シリーズと個人サイト','Research series and personal site')}">${seriesLinks(t)}</nav>`;
  masthead.querySelector('#menu').onclick=event=>{
    const open=event.currentTarget.getAttribute('aria-expanded')!=='true';
    event.currentTarget.setAttribute('aria-expanded',String(open));
    masthead.querySelector('.nav').dataset.open=String(open);
  };
  masthead.querySelectorAll('[data-lang]').forEach(button=>button.onclick=()=>c.set({lang:button.dataset.lang==='en'?'en':null},{replace:true}));
  footer.innerHTML=`<div class="shell footer"><div>JEPA Research Landscape <span class="muted">·</span> ${esc(site.version)} <span class="muted">·</span> ${esc(site.asOf)}</div>
    <nav class="footlinks" aria-label="${t('補足情報','Resources')}">${link('glossary',t('用語集','Glossary'))} ${link('about',t('調査方法・制約','About the data'))}
    <a href="./data/papers.csv" download>${t('論文CSV','Paper CSV')}</a>
    </nav></div><nav class="shell series-nav series-footer" aria-label="${t('研究シリーズと個人サイト','Research series and personal site')}">${seriesLinks(t)}</nav>`;
}
function withShell(html){main.innerHTML=`<div class="shell">${html}</div>`;}
function home(c){
  const {t,fmt,site,link,localized}=c;
  const count=site.counts;
  const levels=['Entry','Entry → Middle','Middle','Middle → Expert'];
  const labels=[['収録論文','Papers'],['主要論文','Key studies'],['書誌的引用','Observed citations'],['専門コラム','Expert columns']];
  withShell(`<div class="hero">
  <div class="hero-grid"><div>
  <p class="eyebrow">2022–2026 &nbsp; / &nbsp; ${t('JEPA研究ポータル','Research portal')}</p>
  <h1><span>JEPA Research</span><span>Landscape</span></h1>
  <p class="hero-sub">${subtitle}</p>
  <p class="hero-copy">${t('観測した世界を、内部表現として予測する。JEPAの構想から、画像・動画の学習、行動する世界モデルまで、原論文をたどって学ぶ研究ポータルです。',
    'Learn how JEPA predicts representations of the world, from its original proposal through image and video learning to world models that support action.')}</p>
  <div class="actions">${link('discover',t('JEPAを学ぶ','Discover JEPA'),{class:'button primary'})}${link('map',t('研究進展マップ','Explore the lineage'),{class:'button'})}</div></div>
  <div class="hero-graphic"><div class="plot-head"><span>${t('研究進展のランドスケープ','The research landscape')}</span><span>2022–2026</span></div><div id="hero-plot"></div>
  <div class="plot-foot"><span>${t('主要マイルストーン・確認済み技術関係','Milestones and verified technical relations')}</span>${link('map',t('マップを開く','Open map'))}</div></div></div>
  <div class="stats" aria-label="${t('収録状況','Corpus at a glance')}">
  ${[count.papers,count.major,count.citations,count.columns].map((value,i)=>`<div class="stat"><strong>${fmt(value)}</strong><span>${t(...labels[i])}</span></div>`).join('')}
  <div class="stat period"><strong><span class="date-label">${esc(site.start)}</span> – <span class="date-label">${esc(site.asOf)}</span></strong><span>${t('調査対象期間','Research window')}</span></div></div></div>
  <section class="notice" aria-labelledby="alpha-release-title">
  <h2 id="alpha-release-title"><span lang="en">About this Alpha Release</span>${c.lang==='ja'?' <span style="white-space:nowrap">— アルファ版について</span>':''}</h2>
  <p>${t('本サイトは、ChatGPT（GPT-6.2）を中心に、Deep Research・Codexを活用して制作したアルファ版です。',
    'This alpha release was created primarily with ChatGPT (GPT-6.2), with support from Deep Research and Codex.')}</p>
  <p>${t('研究内容・引用情報・翻訳については、現時点で人間による専門的な検証を経ていません。研究や実務に利用する際には、原論文をご確認ください。',
    'Human subject-matter experts have yet to review the research content, citation information, or translations. Please consult the original papers when using this site for research or professional work.')}</p>
  <p>${t('今後、内容の検証・訂正、新たな研究成果の追加を通じて、継続的にアップデートしていく予定です。誤りの指摘や改善提案も歓迎します。',
    'We plan to keep updating the site by reviewing and correcting its content and adding new research findings. We welcome reports of errors and suggestions for improvement.')}</p>
  <p class="fine-print">${esc(site.version)} · ${link('about',t('調査方法と制約','Methods and limitations'))}</p>
  </section>
  <section class="section"><h2>${t('関心から読む','Choose a reading route')}</h2><div class="routes">
  ${levels.map((level,i)=>{
    const id=`L0${i+1}`,entry=site.articles[id];
    const short=[
      t('表現予測、画像と動画、世界モデルの基本。','Start with representation prediction, video and world models.'),
      t('視覚から行動条件付き予測、実機での計画へ。','Follow vision, action-conditioned prediction and robot planning.'),
      t('主要モデルを比較し、研究進展をたどる。','Compare major architectures and follow their development.'),
      t('応用や評価に適した原論文と技術課題を探す。','Find research problems and papers for your own work.')];
    return `<a class="route" href="${esc(c.url('article/'+id))}"><span class="level">${level}</span><h3>${esc(localized(entry.title))}</h3><p>${short[i]}</p></a>`;
  }).join('')}</div></section>
  <section class="section"><h2>${t('研究ポータルを探索','Explore the portal')}</h2><div class="section-index">${paths.map(([path,en,ja,dja,den])=>
    `<a href="${esc(c.url(path))}">${esc(t(ja,en))}<span>${esc(t(dja,den))}</span></a>`).join('')}</div></section>`);
  get('lineage_map').then(data=>{
    document.querySelector('#hero-plot')?.replaceChildren(heroGraph(data,t('主要マイルストーンと確認済みの技術関係。時間軸は2022年から2026年。','Milestones and verified technical relations on a timeline from 2022 to 2026.')));
  });
}
function series(c,kind){
  const regex=new RegExp('^'+kind+'\\d{2}$');
  return Object.values(c.site.articles).filter(row=>regex.test(row.id));
}
function list(c,records,{limitSummary=170,descriptions=true}={}){
  return `<ul class="article-list">${records.map(entry=>{
    const summary=c.localized(entry.summary).replace(/\*\*|\x60/g,'');
    return `<li><a class="level" href="${esc(c.url('article/'+entry.id))}">${esc(/^frontier/.test(entry.id)?'':entry.id)}</a><div>
      <h3>${c.article(entry.id)}</h3>${descriptions&&summary?`<p>${esc(summary.length>limitSummary?summary.slice(0,limitSummary)+'…':summary)}</p>`:''}</div></li>`;
  }).join('')}</ul>`;
}
function library(c,kind){
  const {t,heading}=c;
  const config={
    discover:['Discover JEPA',t('読む順序はE01からE05。大まかな仕組みをつかんでから、図や主要研究に進めます。','Start with E01 and read through E05, then use the diagrams and key papers to go further.'),'Entry'],
    architecture:['Architecture Guide',t('主要モデルの設計、学習目的、実験結果を比較できます。','Compare the design, learning objectives and experimental evidence of major JEPA models.'),'Middle'],
    'deep-dives':['Technical Deep Dives',t('数理的な前提、実験の読み方、原論文への道筋を扱う専門技術コラム。','Technical columns examine mathematical assumptions, experimental evidence and the primary literature.'),'Expert'],
  }[kind];
  const sections={
    discover:[['E',t('導入解説','Introductory articles')],['L',t('推奨読書ルート','Reading routes')]],
    architecture:[['M',t('主要モデル','Key models')],['T',t('技術比較表','Comparison tables')],['D',t('技術図解','Diagrams')]],
    'deep-dives':[['C',t('専門技術コラム','Expert columns')],['XT',t('専門比較表','Expert tables')],['XD',t('専門図解','Expert diagrams')]],
  }[kind];
  const overview=kind==='architecture'?`<section class="section"><h2>${t('世界モデルの全体像','The world model landscape')}</h2>
    ${list(c,[c.site.articles.M13])}</section>`:'';
  withShell(heading(...config)+`<div class="detail">${overview}${kind==='deep-dives'?`<p class="notice">${esc(c.localized(c.site.evidenceScopeNote))}</p>`:''}${sections.map(([key,label])=>
    `<section class="section"><h2>${esc(label)}</h2>${list(c,series(c,key).filter(item=>item.id!=='M13'),{descriptions:['E','C','L','M'].includes(key)})}</section>`).join('')}</div>`);
}
function glossary(c){
  const {t,heading}=c;
  withShell(heading(t('JEPA用語集','JEPA Glossary'),t('日本語・英語・略語から探せます。','Search Japanese terms, English names and abbreviations.'))+
    `<div class="detail"><label class="field">${t('用語を検索','Find a term')}<input id="gloss-query" type="search" value="${esc(c.params.get('q')??'')}" placeholder="EMA, masking…"></label>
    <p id="gloss-total" class="fine-print" aria-live="polite"></p><div id="gloss-results"></div></div>`);
  const entries=series(c,'G');
  const input=document.getElementById('gloss-query');
  function update(){
    const q=input.value.trim().toLowerCase();
    const found=entries.filter(row=>[row.id,...Object.values(row.title),...Object.values(row.summary),row.glossaryTerm].join(' ').toLowerCase().includes(q));
    document.getElementById('gloss-results').innerHTML=list(c,found,{limitSummary:250});
    document.getElementById('gloss-total').textContent=`${found.length} ${t('件','terms')}`;
    c.set({q:input.value||null},{replace:true,rerender:false});
  }
  input.addEventListener('input',update);
  // Initial render also applies a shared search query.
  update();
}
function about(c){
  const {t,heading,site,link}=c;
  withShell(heading(t('調査方法とデータの制約','Methods and limitations'),t('このサイトで扱う検索・計数・確認範囲。','How this site counts, indexes and verifies research.'))+
  `<div class="article-body detail">
  <p class="notice">${esc(site.version)} · ${t(...alphaNotice)}</p>
  <h2>${t('収録コーパス','The research corpus')}</h2>
  <p>${t(`${site.start}から${site.asOf}までに初出が確認された採用論文を、Phase 3の凍結データから収録しました。2026年の集計は部分年です。検索結果は採用基準と書誌・索引の取得範囲に依存します。arXivのタイトル検索は別集計です。`,
    `The site uses the frozen Phase 3 corpus for works first released from ${site.start} through ${site.asOf}. The 2026 counts cover a partial year. Results reflect inclusion criteria and available index coverage. The arXiv title search is a separate count.`)}</p>
  <p>${t('A/B/Cは各論文の主分類です。技術課題・モダリティ・用途は多値タグで、集計では論文をタグごとに一度数えます。複数タグ・領域の合計は全採用件数を超える場合があります。公式コードの「未確認」は公開状況を確認できていない状態です。',
    'A/B/C is a primary classification. Technical topics, modalities and applications are multivalued. Each paper counts once per tag, and sums across tags or domains may exceed the corpus total. An unverified code status means public availability is unknown.')}</p>
  <p>${t('世界モデル比較で新たに参照した論文は、記事の参考文献として掲載しています。収録コーパスの件数と研究進展マップは従来の範囲です。',
    'Papers newly cited in the world model comparison appear in its references. The curated corpus and research map retain their original scope.')}</p>
  <h2>${t('関係の方向と根拠','Direction and evidence')}</h2>
  <p>${t('研究マップの矢印は先行研究から手法を発展・応用・検証した後続研究へ向きます。標準表示はDeep Researchでverifiedと分類された関係です。probableは破線で、明示的に表示できます。書誌引用の矢印は引用する論文から引用される論文へ向かいます。',
    'Technical arrows point from earlier studies to later studies that developed, applied or evaluated them. The default map shows relations classified as verified in Deep Research. Optional probable relations use dashed lines. Bibliographic arrows point from the citing paper to the cited paper.')}</p>
  <p>${t('引用網は採用集合内で観測された関係を使用します。取得不能、索引上の空、観測上の孤立を区別します。コミュニティは非孤立ノードを無向化してgreedy modularityで抽出したもので、確立した研究分野の分類とは異なります。中心性は研究の質を評価する指標には使用しません。',
    'The citation graph records observed links within the corpus. It distinguishes unavailable reference lists, empty index results and observed isolates. Communities come from greedy modularity on the undirected non-isolate projection. Centrality describes a position in the graph, not research quality.')}</p>
  <h2>${t('公開原稿と確認範囲','Manuscripts and verification scope')}</h2>
  <p>${t('日本語本文を正本としています。教育用図解・一般式には原論文の実験結果や式番号と区別できる注記を付けています。',
    'The Japanese text is the reference edition. Notes identify educational diagrams and generalized formulas and distinguish them from original experiments and numbered equations.')}</p>
  <p>${esc(c.localized(site.evidenceScopeNote))}</p>
  <p>${t('英語版は日本語本文の翻訳です。研究上の主張や根拠箇所の表現は、日本語版と原論文でも確認できます。',
    'The English edition is translated from Japanese. Use the language switch and primary-source links to check the wording of claims and evidence.')}</p>
  <p>${t('構想比較の11軸は対象文献に基づく定性的な4段階評価です。各軸の根拠と未解決点を個別に参照できます。',
    'The eleven axes in the vision assessment are qualitative, four-stage judgments based on the surveyed works. Each axis has its own evidence and open questions.')}</p>
  <div class="actions"><a class="button" href="./data/papers.csv" download>${t('収録論文CSV','Download paper CSV')}</a>${link('papers',t('論文探索','Paper Explorer'),{class:'button'})}${link('network',t('書誌引用ネットワーク','Citation network'),{class:'button'})}</div>
  </div>`);
}
function articleClass(id){
  if(id.startsWith('frontier-')||id==='expert-vision') return 'Expert';
  if(/^E\d/.test(id)) return 'Entry';
  return /^(C|X[DT])/.test(id)?'Expert':'Middle';
}
function refs(c,ids){
  return ids.length?`<div class="pills">${ids.map(id=>c.paper(id,id,'pill')).join('')}</div>`:'';
}
async function hydrateMath(root){
  const nodes=[...root.querySelectorAll('.math')];
  if(!nodes.length) return;
  await script('katex','./vendor/katex/katex.min.js');
  for(const node of nodes) window.katex.render(node.dataset.tex,node,{
    displayMode:node.dataset.display==='true',throwOnError:false,strict:'ignore',trust:false
  });
}
let mermaidQueue=Promise.resolve();
function setFigure(c,container,item,entry){
  const {t,localized}=c;
  const fig=item.diagram;
  if(!fig) return;
  const id=entry.id;
  const uid='diagram-'+id.toLowerCase()+'-'+(++figureNumber);
  const title=localized(entry.title),alt=localized(fig.alt)||title;
  const panels=fig.panels?.[c.lang];
  const slots=panels?
    '<div class="diagram-grid">'+panels.map(panel=>
      `<div class="diagram-panel"><p>${esc(panel.models)}</p><div class="diagram"></div></div>`).join('')+'</div>':
    `<div class="diagram" id="${uid}"></div>`;
  container.innerHTML=`<figure class="figurebox"${panels?` aria-label="${esc(alt)}"`:''}><h3>${esc(id)} · ${esc(title)}</h3>
    ${slots}<figcaption>${esc(localized(fig.caption)||alt)}
    <span class="muted"> · ${t('教育用模式図','Educational schematic')}</span></figcaption>
    ${refs(c,entry.papers)}</figure>`;
  const roots=[...container.querySelectorAll('.diagram')];
  const [root]=roots;
  if(fig.format==='svg'){
    root.innerHTML=svgDiagram(id,uid,c.lang,title,alt);
    return;
  }
  mermaidQueue=mermaidQueue.catch(()=>{}).then(async ()=>{
    if(!root.isConnected)return;
    await script('mermaid','./vendor/mermaid/mermaid.min.js');
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false,
      flowchart:{useMaxWidth:true,curve:'linear',padding:12},theme:'base',
      themeVariables:{fontFamily:'system-ui, sans-serif',fontSize:'15px',primaryColor:'#ecf3fe',primaryTextColor:'#142e4e',
        primaryBorderColor:'#7698bc',lineColor:'#517291',edgeLabelBackground:'#f6f9fe',clusterBkg:'#f6f7fc',clusterBorder:'#b7cee1'}});
    const diagrams=panels??[{source:c.lang==='en'?fig.source_en:fig.source,title,alt}];
    for(const [index,diagram] of diagrams.entries()){
      const {svg}=await window.mermaid.render(uid+'-rendered-'+index,styleMermaid(diagram.source));
      const target=roots[index];
      if(!target.isConnected)return;
      target.innerHTML=svg;
      const plot=target.querySelector('svg');
      plot.setAttribute('role','img');plot.setAttribute('aria-label',diagram.alt??`${diagram.title} · ${diagram.models}`);
      plot.insertAdjacentHTML('afterbegin',`<title>${esc(diagram.title)}</title>${diagram.alt?`<desc>${esc(diagram.alt)}</desc>`:''}`);
    }
  }).catch(error=>{
    console.error('Figure',id,error);
    root.textContent=t('図の描画に失敗しました。','The diagram could not be rendered.');
    root.dataset.renderError='true';
  });
}
function styleMermaid(source){
  const types={observations:['観測','image','画像','frame','video','pixels','パッチ','フレーム','入力','環境','environment'],
    embeddings:['latent','representation','特徴','表現','埋め込み'], predictions:['predictor','予測器','flow','planner','計画器'],
    actions:['action','行動','policy','方策']};
  const values={observations:'#dfedff',embeddings:'#eee6fb',predictions:'#ffeed4',actions:'#ddf3ed'};
  const rules={};
  for(const match of source.matchAll(/\b([A-Za-z][A-Za-z0-9_]*)[\[{]"?([^\]\}]+)["]?[\]\}]/g)){
    if(match[0].startsWith('subgraph'))continue;
    const [,id,label]=match;
    if(new RegExp(`subgraph +${id}\\[`).test(source)) continue;
    const type=Object.keys(types).reverse().find(key=>types[key].some(word=>label.toLowerCase().includes(word)));
    if(type) (rules[type]??=[]).push(id);
  }
  return source+'\n'+Object.entries(rules).map(([key,ids])=>
    `classDef ${key} fill:${values[key]},stroke:#607a96,color:#142c49;\nclass ${[...new Set(ids)].join(',')} ${key};`).join('\n');
}
async function readingArticle(c,valid){
  const entry=c.site.articles[c.id];
  if(!entry) return withShell(c.heading(c.t('記事が見つかりません','Article not found'))+c.link('home',c.t('ホーム','Home')));
  const data=await get('articles/'+entry.id);
  if(!valid()) return;
  const {t,localized,article,link}=c;
  const body=localized(data.html);
  const toc=localized(data.toc);
  const section=columnsByKind[entry.id.replace(/\d+$/,'')]??(entry.id==='expert-vision'?'map':'trends');
  const name=paths.find(p=>p[0]===section);
  const title=localized(entry.title);
  document.title=title+' | '+siteTitle;
  const related=entry.related.filter(id=>!/^G/.test(id));
  const glossaryIds=[...new Set([...entry.related,...entry.backlinks].filter(id=>/^G/.test(id)))];
  const embedded=entry.related.filter(id=>/^(?:X?[DT])\d{2}$/.test(id));
  const mainToc=toc?.length?`<div><strong>${t('目次','On this page')}</strong><ol>${toc.map(row=>
    `<li><a href="${esc(c.url('article/'+entry.id,{part:row.id}))}" data-scroll="${esc(row.id)}">${esc(row.title)}</a></li>`).join('')}</ol></div>`:'';
  const resources=`
    ${entry.papers.length?`<div><strong>${t('原論文と論文詳細','Sources and paper details')}</strong>${refs(c,entry.papers)}</div>`:''}
    ${glossaryIds.length?`<div><strong>${t('関連用語','Glossary')}</strong><div class="pills">${glossaryIds.map(id=>article(id,'pill')).join('')}</div></div>`:''}
    ${related.length?`<div><strong>${t('関連記事','Related reading')}</strong><ul>${related.slice(0,24).map(id=>`<li>${article(id)}</li>`).join('')}</ul></div>`:''}`;
  withShell(`<div class="article-grid"><div>
    <header class="article-head"><p class="eyebrow">${link(section,name?t(name[2],name[1]):t('研究ポータル','Research portal'))} &nbsp; / &nbsp; ${esc(entry.id.startsWith('frontier-')?articleClass(entry.id):entry.id+' · '+articleClass(entry.id))}</p>
    <h1>${esc(title)}</h1></header>
    <article class="article-body" data-article-id="${esc(entry.id)}">
    ${entry.phase===5?`<p class="notice">${esc(localized(c.site.evidenceScopeNote))}</p>`:''}
    ${entry.reading_intro?`<p class="notice">${t('関連解説','Related guide')} · ${article(entry.reading_intro)}</p>`:''}

    ${entry.frontier_tags?`<div class="pills">${entry.frontier_tags.map(key=>link('papers',c.tr(c.site.taxonomy.technical_tags[key]),{class:'pill',params:{tech:key}})).join('')}</div>`:''}
    ${data.diagram?'<div id="primary-figure"></div>':''}
    ${body}
    ${embedded.length?`<section class="section" id="reference-figures"><h2>${t('関連する図と比較表','Related figures and comparisons')}</h2>
       <div class="diagram-list">${embedded.map(id=>`<details data-embed="${esc(id)}"><summary>${esc(id+' · '+localized(c.site.articles[id].title))}</summary><div></div></details>`).join('')}</div></section>`:''}
    ${/^A\d/.test(entry.id)?`<p>${link('papers',t('この領域の論文を検索','Find papers in this domain'),{class:'button',params:{domain:entry.id}})}</p>`:''}
    ${c.site.comparisons[entry.id]?`<div class="pills">${c.site.comparisons[entry.id].map(id=>article(id,'pill')).join('')}</div>`:''}
    ${entry.papers.length?`<section class="section"><h2>${t('原論文と研究マップ','Papers and research map')}</h2>
       <ul>${entry.papers.map(id=>`<li>${c.paper(id,t('論文詳細','Paper details')+' · '+id)}
       ${entry.primarySources[id]?` · ${external(c,entry.primarySources[id],t('原論文','Original paper'))}`:''}
       · ${link('map',t('研究マップ','Research map'),{params:{node:id,view:'all'}})}</li>`).join('')}</ul></section>`:''}
    ${entry.backlinks.length?`<section class="section"><h2>${t('この項目を参照する記事','Referenced by')}</h2><div class="pills">${entry.backlinks.map(id=>article(id,'pill')).join('')}</div></section>`:''}
    </article></div><aside class="article-toc">${mainToc}${resources}</aside></div>`);
  if(data.diagram)setFigure(c,document.getElementById('primary-figure'),data,entry);
  for(const details of main.querySelectorAll('[data-embed]')){
    details.ontoggle=async()=>{
      if(!details.open||details.dataset.loaded)return;
      details.dataset.loaded='true';
      const item=await get('articles/'+details.dataset.embed);
      if(!details.isConnected)return;
      const box=details.querySelector(':scope > div');
      if(item.diagram)setFigure(c,box,item,c.site.articles[item.id]);
      else box.innerHTML=localized(item.html);
      hydrateMath(box).catch(console.error);
    };
  }
  hydrateMath(main).catch(console.error);
  const part=c.params.get('part');
  if(part)requestAnimationFrame(()=>document.getElementById(part)?.scrollIntoView({block:'start'}));
}
async function render({keepScroll=false}={}){
  if(!site)return;
  const ticket=++generation;
  const valid=()=>generation===ticket;
  const {route,id,params}=readLocation();
  const oldField=keepScroll?document.activeElement?.id:null;
  const position=oldField&&document.activeElement instanceof HTMLInputElement?document.activeElement.selectionStart:null;
  const c=context(route,id,params);
  shell(c);
  if(!keepScroll) window.scrollTo(0,0);
  document.title=siteTitle+' — '+subtitle;
  try{
    if(route==='home')home(c);
    else if(['discover','architecture','deep-dives'].includes(route))library(c,route);
    else if(route==='article')await readingArticle(c,valid);
    else if(route==='map')await researchMap(c,valid);
    else if(route==='applications')await applications(c,valid);
    else if(route==='trends')await trends(c,valid);
    else if(route==='papers')await explorer(c,valid);
    else if(route==='network')await citationView(c,valid);
    else if(route==='glossary')glossary(c);
    else if(route==='about')about(c);
    else withShell(c.heading(c.t('ページが見つかりません','Page not found'))+c.link('home',c.t('ホーム','Home')));
    if (valid()) {
      const pageTitle = main.querySelector('h1')?.textContent?.trim();
      if (route !== 'home' && pageTitle) document.title = pageTitle + ' | ' + siteTitle;
      const lead = main.querySelector('.page-head h1 + p')?.textContent?.trim();
      const articleName = route === 'article' && site.articles[id] ? c.localized(site.articles[id].title) : '';
      const description = lead || (articleName && (c.localized(site.articles[id].summary) ||
        c.t(`${articleName}の解説と根拠資料。`, `Read ${articleName} and explore its evidence.`))) ||
        c.t('2022年のJEPA構想から2026年11月28日まで。研究進展マップ、技術解説、原論文を結ぶ研究ポータル。',
            'Explore JEPA from its 2022 proposal through November 28, 2026 with research maps, explainers and primary sources.');
      document.querySelector('meta[name="description"]').content = description.replace(/\s+/g, ' ').trim().slice(0, 260);
    }
    if(oldField&&valid()){
      const next=document.getElementById(oldField);
      next?.focus({preventScroll:true});
      if(position!==null && next instanceof HTMLInputElement && ['search','text'].includes(next.type))next.setSelectionRange(position,position);
    }
  }catch(error){
    console.error(error);
    if(valid())withShell(c.heading(c.t('データを読み込めませんでした','Could not load this page'))+
      `<p>${c.t('HTTPで配信された同じフォルダにあるデータを読み込みます。','Serve the site and its data together over HTTP.')}</p>`);
  }
}
document.addEventListener('click',event=>{
  const anchor=event.target.closest('a');
  if(!anchor||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const href=anchor.getAttribute('href');
  if(!href?.startsWith('#'))return;
  if(anchor.classList.contains('skip')){
    event.preventDefault();main.focus();main.scrollIntoView({block:'start'});return;
  }
  if(anchor.dataset.scroll){
    event.preventDefault();
    const node=document.getElementById(anchor.dataset.scroll);
    if(node){
      const {route,id,params}=readLocation();
      context(route,id,params).set({part:node.id},{replace:true,rerender:false});
      node.scrollIntoView({block:'start'});
      node.tabIndex=-1;node.focus({preventScroll:true});
    }
    return;
  }
  if(document.documentElement.lang==='en'&&!href.includes('lang=')){
    event.preventDefault();
    location.hash=href+(href.includes('?')?'&':'?')+'lang=en';
  }
});
addEventListener('hashchange',()=>render());
addEventListener('popstate',()=>{if(location.hash)render({keepScroll:true});});
Promise.all([get('site'),get('translations')]).then(data=>{
  [site,translations]=data;
  render();
}).catch(error=>{
  main.textContent='データの読み込みに失敗しました。 / The site data could not be loaded.';
  console.error(error);
});
