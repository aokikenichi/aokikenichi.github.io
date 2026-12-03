import {PALETTE,timeline} from './graphs.js?v=52b819a800';

function options(c,values,active){
  return values.map(([value,label])=>`<option value="${c.esc(value)}"${String(active??'')===String(value)?' selected':''}>${c.esc(label)}</option>`).join('');
}
export function select(c,key,label,values,defaultValue=''){
  return `<label>${c.esc(label)}<select id="filter-${key}" name="${key}">${options(c,values,c.params.get(key)??defaultValue)}</select></label>`;
}
export function tagChoices(c,kind){
  return [['',c.t('すべて','All')],...Object.entries(c.site.taxonomy[kind]??{}).map(([key,value])=>[key,c.tr(value)])];
}
export function classChoices(c){
  return [['',c.t('全分類','All classes')],...['A','B','C'].map(key=>[key,c.groupText(key)])];
}
export function yearChoices(c){
  return [['',c.t('全年','All years')],...['2022','2023','2024','2025','2026'].map(y=>[y,y])];
}
export function assoc(c,item){
  return `<div class="pills">${item.map(id=>c.article(id,'pill')).join('')}</div>`;
}
function filters(c,form,changes){
  form.addEventListener('submit',event=>event.preventDefault());
  for(const field of form.querySelectorAll('select, input[type=checkbox]')){
    field.onchange=()=>c.set({[field.name]:field.type==='checkbox'?(field.checked?'1':null):field.value||null,...changes});
  }
}
function statusLabel(c,status){
  return status==='verified'?c.t('verified · 確認済み','verified'):c.t('probable · 未確定','probable · provisional');
}
export function external(c,url,label,cls=''){
  if(!/^https?:\/\//i.test(url??''))return '';
  return `<a${cls?` class="${c.esc(cls)}"`:''} href="${c.esc(url)}" target="_blank" rel="noopener noreferrer">${c.esc(label)}</a>`;
}
function keyFields(c,rows){
  return `<dl class="facts">${rows.filter(([,value])=>value).map(([label,value])=>
    `<dt>${c.esc(label)}</dt><dd>${value}</dd>`).join('')}</dl>`;
}
function renderVision(c,vision){
  const {t,esc,tr}=c;
  const labels=[
    ['知覚と抽象状態','Perception and abstract state'],['自己教師あり表現学習','Self-supervised representation learning'],
    ['潜在空間予測','Latent-space prediction'],['世界モデル','World modeling'],
    ['複数可能未来・不確実性','Multiple futures and uncertainty'],['階層・時間スケール','Hierarchy and timescales'],
    ['行動条件付き予測','Action-conditioned prediction'],['計画・制御','Planning and control'],
    ['目的・コスト・意思決定','Objectives, costs and decisions'],['記憶','Memory'],['自律機械知能の統合','Autonomous machine intelligence integration'],
  ];
  return `<section class="section"><h2>${t('LeCunの構想と到達点','LeCun’s vision and progress')}</h2>
    <p class="section-lead">${t('主要論文にもとづく定性的評価です。各軸の研究根拠と残る問題を個別に確認できます。',
    'These qualitative judgments are based on the surveyed work. Each axis has its own evidence and open issues.')}</p>
    <p class="fine-print">${t('1 構想 · 2 限定実験 · 3 複数研究・条件で検証 · 4 実用的条件で検証',
      '1 Concept · 2 Limited experiments · 3 Multiple studies or settings · 4 Practical conditions')}</p>
    ${vision.axes.map((axis,index)=>`<div class="maturity"><strong>${esc(t(...labels[index]))}</strong>
      <div class="steps" aria-label="${t('段階','Stage')} ${axis.maturity_level} / 4">${[1,2,3,4].map(n=>`<span class="${n===axis.maturity_level?'selected':''}" aria-hidden="true">${n}</span>`).join('')}</div>
      <details><summary>${esc(tr(axis.current_progress))}</summary><p class="fine-print">${esc(tr(axis.original_vision))}</p>
      <p class="fine-print"><strong>${t('未解決','Open issues')}</strong> ${esc(tr(axis.unresolved_issues))}</p>
      <div class="pills">${axis.related_paper_ids.map(id=>c.paper(id,id,'pill')).join('')}</div></details></div>`).join('')}
    ${assoc(c,['R01','expert-vision'])}</section>`;
}
export async function researchMap(c,valid){
  const [data,relations,streams,periods,vision,core,events]=await Promise.all(
    ['lineage_map','technical_relations','research_streams','research_periods','vision_vs_progress','core','bibliographic_events'].map(c.get));
  if(!valid())return;
  const {t,esc,tr,params,heading,link,article}=c;
  const lookup=new Map(data.nodes.map(node=>[node.paper_id,node]));
  const records=new Map(relations.map(row=>[row.edge_id,row]));
  const selected=params.get('node');
  const edgeSelected=params.get('edge');
  const includeProbable=params.get('probable')==='1';
  const all=params.get('view')==='all';
  const sets=new Set(data.views[all?'detail':'entry'].node_ids);
  if(selected&&lookup.has(selected))sets.add(selected);
  const selectedEdge=records.get(edgeSelected);
  if(selectedEdge){sets.add(selectedEdge.source_paper_id);sets.add(selectedEdge.target_paper_id);}
  const selectedClasses=new Set((params.get('classes')??'ABC').split(''));
  const activeNodes=data.nodes.filter(node=>sets.has(node.paper_id)
    &&selectedClasses.has(node.primary_class)
    &&(!params.get('year')||node.date.startsWith(params.get('year')))
    &&(!params.get('tech')||node.technical_topics.includes(params.get('tech')))
    &&(!params.get('stream')||node.research_streams.includes(params.get('stream'))));
  const visible=new Set(activeNodes.map(node=>node.paper_id));
  const grouped=new Map();
  for(const row of relations){
    if(row.verification_status!=='verified'&& !includeProbable)continue;
    if(!visible.has(row.source_paper_id)||!visible.has(row.target_paper_id))continue;
    const key=[row.source_paper_id,row.target_paper_id,row.verification_status].join('|');
    if(!grouped.has(key))grouped.set(key,{...row,edge_ids:[],relation_types:[]});
    const group=grouped.get(key);group.edge_ids.push(row.edge_id);group.relation_types.push(row.relation_type);
  }
  const pairs=[...grouped.values()];
  const buttons=`<div class="segment" role="group" aria-label="${t('表示範囲','View scope')}">
    <button type="button" class="button" data-mode="entry" aria-pressed="${!all}">${t('主要マイルストーン','Milestones')}</button>
    <button type="button" class="button" data-mode="all" aria-pressed="${all}">${t('全46論文','All 46 studies')}</button></div>`;
  c.main.innerHTML=`<div class="shell">${heading('Research Evolution',t('初出日と研究の位置づけから、JEPAの本線・方法論・応用の発展をたどる。',
    'Trace core work, methodological extensions and applications by first-publication date.'))}
    ${buttons}
    <form class="filters" id="map-filters">
    ${select(c,'year',t('年代','Year'),yearChoices(c))}
    ${select(c,'stream',t('研究系列','Research stream'),[['',t('すべて','All')],...streams.streams.map(s=>[s.stream_id,tr(s.name)])])}
    ${select(c,'tech',t('技術課題','Technical topic'),tagChoices(c,'technical_tags'))}
    <fieldset><legend>${t('主分類','Primary class')}</legend>${['A','B','C'].map(key=>`<label class="check"><input type="checkbox" data-class="${key}"${selectedClasses.has(key)?' checked':''}>${c.group(key,false)}</label>`).join('')}</fieldset>
    <label class="check"><input type="checkbox" name="probable"${includeProbable?' checked':''}>${t('probableも表示','Show probable relations')}</label>
    <button type="button" id="map-clear" class="button">${t('表示条件をリセット','Reset filters')}</button></form>
    <div class="legend">${['A','B','C'].map(key=>c.group(key)).join('')} <span>— verified</span><span>┄ probable</span></div>
    <p class="fine-print">${t('技術関係は先行研究から後続研究へ。線を選ぶと関係の種別と根拠を確認できます。',
      'Technical links point from earlier research to later research. Select a link to inspect its type and evidence.')}
      ${t('表示','Showing')} ${activeNodes.length} ${t('論文','papers')} / ${pairs.length} ${t('ペア','pairs')}。</p>
    <details class="relation-legend"><summary>${t('技術関係の種類','Technical relation types')}</summary><p class="fine-print">
    ${['originates','extends','improves','adapts','combines','evaluates','criticizes'].join(' · ')}</p></details>
    <div class="graph-layout"><div id="map-plot" class="graph-wrap"></div><aside id="map-detail" class="inspector" aria-live="polite"></aside></div>
    ${activeNodes.length?`<details class="content-box"><summary>${t('表示中の論文と技術関係を一覧で選ぶ','Select visible papers and links from lists')}</summary>
      <div class="pills">${activeNodes.map(node=>link('map',node.display_name,{class:'pill',params:{...Object.fromEntries(params),node:node.paper_id,edge:null}})).join('')}</div>
      <ul>${pairs.map(pair=>`<li>${link('map',lookup.get(pair.source_paper_id).display_name+' → '+lookup.get(pair.target_paper_id).display_name+' · '+pair.relation_types.join(' / '),
       {params:{...Object.fromEntries(params),node:null,edge:pair.edge_ids[0]}})}</li>`).join('')}</ul></details>`:
      `<p class="notice">${t('該当する論文がありません。表示条件を変えてください。','No papers match. Adjust the filters.')}</p>`}
    <section class="section"><h2>${t('研究進展の4期','Four periods in the research')}</h2>
    <ol class="period-list">${periods.periods.map(row=>`<li><span class="level">${esc(row.start_date.slice(0,4))}${row.start_date.slice(0,4)===row.end_date.slice(0,4)?'':'–'+esc(row.end_date.slice(0,4))}</span>
       <strong>${esc(tr(row.name))}</strong><p>${esc(tr(row.turning_point))}</p><details><summary>${t('中心課題と主要論文','Questions and key papers')}</summary>
       <p>${esc(tr(row.central_question))}</p><p>${esc(tr(row.relation_to_next_period??''))}</p>${row.major_paper_ids.map(id=>c.paper(id,id,'pill')).join(' ')}</details></li>`).join('')}</ol>
    <p class="fine-print">${t('各期は研究動向を理解するための編集上の区分です。','The periods are an editorial framework for reading the research.')}</p></section>
    ${renderVision(c,vision)}</div>`;
  const paintNode=id=>c.set({node:id,edge:null},{replace:true});
  const paintEdge=id=>c.set({node:null,edge:id},{replace:true});
  timeline(document.getElementById('map-plot'),{nodes:activeNodes,pairs,chosenNode:selected,chosenEdge:edgeSelected,
    text:{...c.graphText,graph:t('初出日とA/B/C分類による技術関係マップ','Technical lineage by first publication and primary class')},
    selectNode:paintNode,selectEdge:paintEdge});
  const inspect=document.getElementById('map-detail');
  const pair=pairs.find(pair=>pair.edge_ids.includes(edgeSelected));
  const node=lookup.get(selected);
  if(pair){
    inspect.innerHTML=`<h3>${esc(lookup.get(pair.source_paper_id).display_name)} → ${esc(lookup.get(pair.target_paper_id).display_name)}</h3>
      ${pair.edge_ids.map(id=>records.get(id)).map(row=>
        `<div><span class="status ${row.verification_status==='verified'?'':'probable'}">${statusLabel(c,row.verification_status)}</span>
        <h4>${esc(row.relation_type)}</h4><p>${esc(tr(row.relation_summary))}</p>
        ${keyFields(c,[[t('継承','Inherited'),esc(tr(row.inherited_component))],[t('変更','Changed'),esc(tr(row.changed_component))],
          [t('根拠箇所','Evidence location'),esc(row.evidence_location)],[t('確信度','Confidence'),esc(row.confidence)]])}
        <div class="pills">${row.evidence_urls.map((url,i)=>external(c,url,t('原典','Primary source')+' '+(i+1),'pill')).join('')}</div>
        <p class="fine-print">${t('判定：Deep Research','Assessment: Deep Research')}</p></div>`).join('')}`;
  } else if(node) {
    const analysis=core.find(row=>row.paper_id===selected);
    const edges=pairs.filter(pair=>[pair.source_paper_id,pair.target_paper_id].includes(selected));
    inspect.innerHTML=`${c.group(node.primary_class,true)}<h3>${esc(node.display_name)}</h3><p>${esc(node.date)}</p>
      <p>${esc(tr(node.short_description))}</p><p class="fine-print">${node.research_streams.map(id=>esc(tr(streams.streams.find(row=>row.stream_id===id).name))).join(' · ')}</p>
      ${analysis?.evidence_location?`<p class="fine-print">${t('確認範囲','Evidence scope')} · ${esc(analysis.evidence_location)}</p>`:''}
      <div class="pills">${c.paper(selected,t('論文詳細','Paper details'),'pill')} ${external(c,node.paper_url,t('原論文','Original paper'),'pill')}</div>
      ${events.events.filter(e=>e.paper_id===selected).map(e=>`<p class="fine-print">${external(c,e.url,e.event_type)} · ${esc(e.date)}</p>`).join('')}
      ${edges.length?`<ul>${edges.map(e=>`<li><button class="button" type="button" data-edge-button="${esc(e.edge_ids[0])}">${esc(e.relation_types.join(' / '))}</button></li>`).join('')}</ul>`:
      `<p>${t('表示条件内の技術関係はありません。','No technical relations match the current view.')}</p>`}`;
    inspect.querySelectorAll('[data-edge-button]').forEach(button=>button.onclick=()=>paintEdge(button.dataset.edgeButton));
  } else {
    inspect.innerHTML=`<h3>${t('論文・関係の詳細','Paper and relation details')}</h3><p>${t('点または線を選ぶと、論文や関係の詳細が表示されます。',
      'Select a node or line to see its paper or relationship details.')}</p>
      ${selected?`<p>${t('この論文は主要46件の範囲外です。','This paper is outside the 46 key studies.')} ${c.paper(selected,t('論文詳細','Paper details'))}</p>`:''}`;
  }
  filters(c,document.getElementById('map-filters'),{});
  document.querySelectorAll('[data-class]').forEach(input=>input.onchange=()=>{
    c.set({classes:[...document.querySelectorAll('[data-class]:checked')].map(one=>one.dataset.class).join('')||'-'});
  });
  document.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>c.set({view:button.dataset.mode==='all'?'all':null,node:null,edge:null}));
  document.getElementById('map-clear').onclick=()=>c.set({view:null,year:null,classes:null,tech:null,stream:null,probable:null,node:null,edge:null});
}
export async function applications(c,valid){
  const {t,heading,site,esc,link,localized,fmt,tr}=c;
  const papers=await c.get('papers');
  if(!valid())return;
  const active=c.params.get('domain')||'A01';
  const matches=site.domains[active]??site.domains.A01;
  const entry=site.articles[site.domains[active]?active:'A01'];
  const top=field=>{
    const counts=new Map();
    for(const paper of papers.filter(row=>Object.entries(matches.tags).some(([key,tags])=>tags.some(tag=>row[key].includes(tag))))){
      for(const key of paper[field])counts.set(key,(counts.get(key)??0)+1);
    }
    return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5);
  };
  const largest=Math.max(...Object.values(site.domains).map(v=>v.count));
  c.main.innerHTML=`<div class="shell">${heading('Application Landscape',
    t('既存の応用・モダリティタグで、JEPAが使われた領域を探索できます。','Explore areas where JEPA has been applied using the original application and modality tags.'))}
    <div class="graph-layout"><section class="content-box"><h2>${t('領域別の採用論文','Papers by domain')}</h2>
    <p class="fine-print">${t('領域内は重複を除いて集計。複数領域に該当する論文は領域ごとに数えるため、合計は全件数と一致しません。',
       'Each paper counts once within a domain. Overlapping domains are counted separately, so the domain totals need not add up to the corpus size.')}</p>
    <div class="barlist">${Object.entries(site.domains).map(([id,row])=>
      `<div class="barrow"><button type="button" class="button" data-domain="${id}" aria-pressed="${id===entry.id}">${esc(localized(site.articles[id].title))}</button>
      <span class="bartrack" aria-hidden="true"><i style="width:${100*row.count/largest}%"></i></span><span>${fmt(row.count)}</span></div>`).join('')}</div></section>
    <aside class="content-box"><h2>${esc(localized(entry.title))}</h2>
      <p>${esc(localized(entry.summary))}</p>
      ${matches.progress? `<p class="fine-print">${esc(tr(matches.progress))}</p>`:''}
      <h3>${t('代表研究','Representative research')}</h3><div class="pills">${matches.examples.map(id=>c.paper(id,id,'pill')).join('')}</div>
      <h3>${t('技術課題・モダリティ','Topics and modalities')}</h3>
      <p class="fine-print">${top('technical_tags').map(([id,n])=>esc(tr(site.taxonomy.technical_tags[id]))+` (${n})`).join(' · ')}</p>
      <p class="fine-print">${top('modality_tags').map(([id,n])=>esc(tr(site.taxonomy.modalities[id]))+` (${n})`).join(' · ')}</p>
      <p class="fine-print">${t('表示領域と既存タグの対応','Tags used for this domain')} · ${Object.entries(matches.tags).flatMap(([facet,tags])=>tags.map(tag=>esc(tr(site.taxonomy[facet==='modality_tags'?'modalities':'applications'][tag])))).join(' · ')}</p>
      <div class="actions">${c.article(entry.id,'button',t('領域別解説','Read the domain guide'))}
       ${link('papers',t('該当する論文','Find matching papers'),{class:'button',params:{domain:entry.id}})}</div></aside></div>
    <p class="fine-print">${t('無線通信・センシングなど、解説の対象外のタグも論文探索で利用できます。','Tags outside the nine guides, including wireless communications and sensing, are available in Paper Explorer.')}
       ${link('papers',t('無線通信・センシングの論文','Wireless communications and sensing papers'),{params:{app:'communications'}})}</p></div>`;
  document.querySelectorAll('[data-domain]').forEach(button=>button.onclick=()=>c.set({domain:button.dataset.domain},{replace:true}));
}
function svgChart(c,id,title,rows,{lines=false,stacked=false}={}){
  const width=620,height=226,left=46,right=604,top=22,bottom=184;
  const maximum=Math.max(1,...rows.map(([,amount])=>Array.isArray(amount)?amount.reduce((a,b)=>a+b,0):amount));
  const max=Math.ceil(maximum/(maximum>100?100:20))*(maximum>100?100:20);
  const yy=(value)=>bottom-(bottom-top)*value/max;
  const step=(right-left)/rows.length;
  const color='#386da9';
  let content='';
  for(const n of [0,.5,1]){
    const value=n*max;
    content+=`<text x="36" y="${yy(value)+4}" text-anchor="end" fill="#4b6078" font-size="12">${value}</text>
    <line x1="${left}" x2="${right}" y1="${yy(value)}" y2="${yy(value)}" stroke="#d9e4ed"/>`;
  }
  const coords=[];
  for(const [index,[label,value]] of rows.entries()){
    const x=left+step*(index+.5);
    if(lines){
      coords.push([x,yy(value)]);
      content+=`<circle cx="${x}" cy="${yy(value)}" r="3.5" fill="${color}"><title>${c.esc(label)}: ${value}</title></circle>`;
    }else{
      const segments=Array.isArray(value)?value:[value];
      let amount=0;
      for(let i=0;i<segments.length;i++){
        if(!segments[i])continue;
        const fill=stacked?PALETTE['ABC'[i]]:color;
        const next=amount+segments[i],w=Math.min(step*.57,52);
        content+=`<rect x="${x-w/2}" width="${w}" y="${yy(next)}" height="${yy(amount)-yy(next)}" fill="${fill}">
          <title>${c.esc(label)}${stacked?' · '+'ABC'[i]:''}: ${segments[i]}</title></rect>`;
        amount=next;
      }
    }
    if(!lines||index%12===0||index===rows.length-1){
      content+=`<text x="${x}" y="${bottom+19}" text-anchor="middle" fill="#4b6078" font-size="12">${c.esc(label)}</text>`;
    }
    if(!lines)content+=`<text x="${x}" y="${yy(Array.isArray(value)?value.reduce((a,b)=>a+b,0):value)-5}" text-anchor="middle" fill="#3d5572" font-size="13">
    ${Array.isArray(value)?value.reduce((a,b)=>a+b,0):value}</text>`;
  }
  if(lines)content+=`<polyline points="${coords.map(a=>a.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2.3"/>`;
  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="${id}-title"><title id="${id}-title">${c.esc(title)}</title>${content}</svg>`;
}
function table(c,headers,rows){
  return `<div class="table-wrap" tabindex="0"><table><thead><tr>${headers.map(key=>`<th scope="col">${c.esc(key)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(row=>`<tr>${row.map(value=>`<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export async function trends(c,valid){
  const [data,comm]=await Promise.all([c.get('trends'),c.get('communities')]);
  if(!valid())return;
  const {t,tr,esc,fmt,heading,params,link}=c;
  const annual=Object.entries(data.by_year);
  const month=Object.entries(data.by_month);
  const desc=t('2026年は11月28日まで。採用集合の記述統計です。','2026 ends on November 28. Counts describe the included corpus.');
  const counts=annual.map(([y,row])=>[y,row.paper_count]);
  const split=annual.map(([y,row])=>[y,['A','B','C'].map(key=>row.primary_class[key])]);
  const matched=data.comparisons.matched_window;
  const compare=Object.entries(matched.class_contribution_to_net_increase);
  const tagKinds={technical_tags:[t('技術課題','Technical topics'),'technical_tags','tech'],
    modality_tags:[t('モダリティ','Modalities'),'modalities','mod'],
    application_tags:[t('応用領域','Application domains'),'applications','app']};
  const active=tagKinds[params.get('metric')]?params.get('metric'):'technical_tags';
  const period=data.by_year[params.get('period')]?params.get('period'):'';
  const [label,tax,facet]=tagKinds[active];
  const tags=period?data.by_year[period][active]:data.totals[active];
  const denominator=period?data.by_year[period].paper_count:data.paper_count;
  const tagBars=Object.entries(tags).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  const fronts=Object.values(c.site.articles).filter(row=>row.id.startsWith('frontier-'));
  const chart=(title,node,extra='')=>`<section class="content-box"><h2>${esc(title)}</h2>${node}${extra}</section>`;
  c.main.innerHTML=`<div class="shell">${heading('Research Trends & Frontiers',
    t('件数の変化と、研究を進めるうえで残っている問いを同じ場所で確認できます。','See how the corpus has changed and browse open questions for further research.'))}
    <p class="notice">${desc}</p>
    <div class="charts">
    ${chart(t('年別採用論文数','Annual corpus counts'),svgChart(c,'annual',t('年別採用論文数','Annual corpus counts'),counts))}
    ${chart(t('A/B/C 学術区分の年別推移','Annual A/B/C breakdown'),svgChart(c,'breakdown',t('年別の主分類','Primary classes by year'),split,{stacked:true}),
       '<div class="legend">'+['A','B','C'].map(key=>c.group(key)).join('')+'</div>'+
      `<details><summary>${t('年・分類別の数値','Year-by-class values')}</summary>${table(c,[t('年','Year'),'A','B','C'],split.map(([y,values])=>[y,...values]))}</details>`)}
    ${chart(t('月別採用論文数','Monthly corpus counts'),svgChart(c,'monthly',t('月別採用論文数','Monthly corpus counts'),month,{lines:true}),
      `<details><summary>${t('月別の数値','Monthly values')}</summary>${table(c,[t('月','Month'),t('数','Count')],month.map(([key,n])=>[esc(key),fmt(n)]))}</details>`)}
    ${chart(t('2025年と2026年の同期間比較','Same-window comparison: 2025 and 2026'),
     table(c,[t('年','Year'),t('1月1日〜11月28日の採用論文','Included papers, Jan 1–Nov 28')],Object.entries(matched.paper_denominators).map(([y,n])=>[y,fmt(n)])))}
    </div>
    <section class="content-box"><h2>${t('純増への主分類別寄与','Class contributions to the net increase')}</h2>
      <p class="fine-print">${t('同期間の差分をA/B/Cに分解。イベントとの因果関係はこの集計からは識別できません。',
        'This decomposes the same-window increase by primary class. The counts cannot identify causal effects of events.')}</p>
      ${table(c,[t('分類','Class'),t('純増','Net increase'),t('増加に占める割合','Share of increase')],compare.map(([key,row])=>
       [c.group(key),fmt(row.count_delta),(100*row.share_of_net_increase).toFixed(1)+'%']))}</section>
    <section class="content-box"><h2>${t('技術課題・モダリティ・応用','Topics, modalities and applications')}</h2>
    <form class="filters" id="trend-filters">${select(c,'metric',t('タグの種類','Tag category'),Object.entries(tagKinds).map(([key,value])=>[key,value[0]]),'technical_tags')}${select(c,'period',t('年','Year'),yearChoices(c))}</form>
    <p class="fine-print">${esc(label)} · ${t('分母','Denominator')}${fmt(denominator)} ${t('件。1論文をタグごとに1回数えます。タグ間は重複します。',
      ' papers. Each paper counts once per tag. Tags can overlap.')}</p>
      <div class="barlist">${tagBars.map(([key,n])=>`<div class="barrow">${link('papers',tr(c.site.taxonomy[tax][key]),{class:'barlink',params:{[facet]:key,from:period,to:period}})}
      <span class="bartrack" aria-hidden="true"><i style="width:${100*n/denominator}%"></i></span><span>${fmt(n)}</span></div>`).join('')}</div></section>
    <section class="content-box"><h2>${t('引用ネットワークのコミュニティ','Citation communities')}</h2>
    <p class="fine-print">${t('観測された書誌引用から算出した集団です。A/B/Cの構成を示します。観測上の孤立は別集計です。',
      'These algorithmic groups use observed citations. Bars show the A/B/C split. Observed isolates are counted separately.')}</p>
    <div class="legend">${['A','B','C'].map(key=>c.group(key)).join('')}</div>
    ${table(c,[t('群','Community'),t('論文数','Papers'),t('主分類の構成','Primary-class breakdown')],comm.communities.map(row=>
      [link('network',row.community_id+' · '+tr(row.name),{params:{mode:'communities',community:row.community_id}}),fmt(row.paper_count),
       `<span class="legend">${Object.entries(row.primary_class).map(([key,n])=>c.group(key,false)+' '+fmt(n)).join(' ')}</span>`]))}
    ${link('network',t('書誌引用ネットワーク','Open citation network'),{class:'button'})}</section>
    <section class="content-box"><h2>${t('arXivタイトル検索','arXiv title search')}</h2>
    <p class="fine-print">${t('参考値。Phase 2のタイトル検索 ti:JEPA の結果です。採用基準で選定したコーパス件数と集計方法が異なります。',
      'Reference series from the Phase 2 title query ti:JEPA. Its counting method differs from that of the curated corpus.')}</p>
    ${table(c,[t('年','Year'),t('arXivタイトル検索件数','arXiv title-query count')],Object.entries(c.site.arxivTitle.by_year).map(([key,n])=>[key,fmt(n)]))}</section>
    <section class="section"><h2>Research Frontiers</h2><p class="fine-print">${esc(c.localized(c.site.evidenceScopeNote))}</p>
      <ul class="article-list">${fronts.map(row=>`<li><span class="level">Expert</span><div><h3>${c.article(row.id)}</h3>
      <div class="pills">${row.frontier_tags.map(key=>link('papers',tr(c.site.taxonomy.technical_tags[key]),{class:'pill',params:{tech:key}})).join('')}</div></div></li>`).join('')}</ul></section></div>`;
  filters(c,document.getElementById('trend-filters'),{});
}
