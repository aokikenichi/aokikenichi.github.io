export const PALETTE = {A: '#2466c6', B: '#7045a6', C: '#087568'};
export const SYMBOLS = {A: '●', B: '◆', C: '■'};
const LIGHTS = {A: '#edf4ff', B: '#f4eefc', C: '#e9f6f2'};
const DARK = {A: '#7db6fc', B: '#bea9ed', C: '#70d5c5'};
const TYPES = {originates:'#3f6b99', extends:'#335e88', improves:'#734c9d', adapts:'#008373',
  combines:'#7d5791', evaluates:'#537383', criticizes:'#9b5a35'};
const NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, text) {
  const result = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) result.setAttribute(name, value);
  if (text) result.textContent = text;
  return result;
}

function shape(kind, x, y, r, fill, className = '') {
  if (kind === 'A') return el('circle', {cx:x, cy:y, r, fill, class:className});
  if (kind === 'B') return el('path', {d:`M${x} ${y-r}L${x+r} ${y}L${x} ${y+r}L${x-r} ${y}Z`, fill, class:className});
  return el('rect', {x:x-r*.77,y:y-r*.77,width:r*1.54,height:r*1.54,rx:r*.15,fill,class:className});
}

function interactive(group, label, handler) {
  group.setAttribute('role','button');
  group.setAttribute('tabindex','0');
  group.setAttribute('aria-label', label);
  group.addEventListener('click',handler);
  group.addEventListener('keydown',event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handler(); }
  });
}

function arrowDefs(svg, id, color) {
  const defs = el('defs');
  const marker = el('marker', {id,markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto',viewBox:'0 0 7 7'});
  marker.append(el('path',{d:'M0 0 7 3.5 0 7Z',fill:color}));
  defs.append(marker);
  svg.append(defs);
}

function curve(a,b,endOffset=10) {
  const x1 = a[0] + 9, y1 = a[1], x2 = b[0] - endOffset, y2 = b[1];
  const d = Math.max(18, (x2-x1)*.43);
  return `M${x1},${y1} C${x1+d},${y1} ${x2-d},${y2} ${x2},${y2}`;
}

function camera(svg, board, width, height, resetText, zoomIn, zoomOut) {
  const bar = document.createElement('div');
  bar.className = 'graph-toolbar';
  const base = {x:0,y:0,k:1};
  let state = {...base}, previous;
  function paint() { board.setAttribute('transform', `translate(${state.x} ${state.y}) scale(${state.k})`); }
  function zoom(ratio) {
    const next = Math.min(4,Math.max(.7,state.k*ratio));
    const delta = next/state.k;
    state = {x:width/2-(width/2-state.x)*delta,y:height/2-(height/2-state.y)*delta,k:next};
    paint();
  }
  function control(text, label, action) {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = text;
    button.setAttribute('aria-label',label);
    button.addEventListener('click',action);
    bar.append(button);
  }
  control('−',zoomOut,()=>zoom(.8));
  control('+',zoomIn,()=>zoom(1.25));
  control(resetText,resetText,()=>{ state = {...base}; paint(); svg.parentElement.scrollLeft = 0; });
  svg.addEventListener('pointerdown',event=>{
    if (event.target.closest('[role=button], [data-citation-node]') || (event.pointerType === 'mouse' && event.button !== 0)) return;
    previous = {id:event.pointerId,x:event.clientX,y:event.clientY,initial:{...state}};
    svg.setPointerCapture(event.pointerId);
    svg.classList.add('dragging');
  });
  svg.addEventListener('pointermove',event=>{
    if (previous?.id!==event.pointerId) return;
    const factor = width/svg.getBoundingClientRect().width;
    state.x = previous.initial.x + (event.clientX-previous.x)*factor;
    state.y = previous.initial.y + (event.clientY-previous.y)*factor;
    paint();
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>svg.addEventListener(type,()=>{
    previous = null;
    svg.classList.remove('dragging');
  }));
  svg.addEventListener('wheel',event=>{
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoom(event.deltaY < 0 ? 1.14 : .88);
  },{passive:false});
  return bar;
}

export function heroGraph(lineage, ariaLabel) {
  const width=680,height=419;
  const svg=el('svg',{viewBox:`0 0 ${width} ${height}`,role:'img','aria-label':ariaLabel});
  const groups={A:105,B:207,C:305};
  const yearX={'2022':72,'2023':184,'2024':296,'2025':408,'2026':520};
  Object.entries(groups).forEach(([key,y])=>{
    svg.append(el('line',{x1:53,y1:y,x2:637,y2:y,stroke:'#7cafd72b','stroke-dasharray':'3 6'}));
    svg.append(el('text',{x:23,y:y+5,fill:DARK[key],'font-size':14,'font-family':'monospace'},key));
  });
  for (const [year,x] of Object.entries(yearX)) {
    svg.append(el('line',{x1:x,y1:45,x2:x,y2:355,stroke:'#6f9dc62b'}));
    svg.append(el('text',{x:x-2,y:387,fill:'#c3d5e8','font-size':15,'font-family':'monospace'},year));
  }
  const marks=new Set(lineage.views.entry.node_ids);
  const nodes=lineage.nodes.filter(node=>marks.has(node.paper_id));
  const counts={},coords=new Map();
  nodes.forEach(node=>{
    const year=node.date.slice(0,4),cat=node.primary_class,key=year+cat;
    const i=counts[key]??0; counts[key]=i+1;
    const x=yearX[year]+(Number(node.date.slice(5,7))-1)*8.4;
    const y=groups[cat]+[0,37,-36,56,-54][i%5];
    coords.set(node.paper_id,[x,y]);
  });
  for (const edge of lineage.views.entry.edge_pairs) {
    const a=coords.get(edge.source_paper_id),b=coords.get(edge.target_paper_id);
    svg.append(el('path',{d:curve(a,b,7),fill:'none',stroke:'#89b3e0',opacity:.73,'stroke-width':1.55}));
  }
  const heroLabels={
    'or:BZ5a1r-kVsf':['2022 Vision',-14,24],'arxiv:2301.08243':['I-JEPA',-20,-18],
    'arxiv:2404.08471':['V-JEPA',10,21],'arxiv:2506.09985':['V-JEPA 2',-12,-18],
    'arxiv:2511.08544':['LeJEPA',-44,10],'arxiv:2603.19312':['LeWorldModel',-20,22],
    'arxiv:2610.06805':['H-JEPA',11,-22],
  };
  for (const node of nodes) {
    const [x,y]=coords.get(node.paper_id), color=DARK[node.primary_class];
    svg.append(el('circle',{cx:x,cy:y,r:11,fill:color,opacity:.10}));
    const mark=shape(node.primary_class,x,y,5.8,color);
    mark.append(el('title',{},node.display_name));
    svg.append(mark);
    if (heroLabels[node.paper_id]) {
      const [text,dx,dy]=heroLabels[node.paper_id];
      svg.append(el('text',{x:x+dx,y:y+dy,fill:'#edf6ff','font-size':13,
        'font-family':'system-ui','font-weight':620},text));
    }
  }
  return svg;
}

export function timeline(target,{nodes, pairs, chosenNode, chosenEdge, text, selectNode, selectEdge}) {
  const width=1330, xMin=120, xMax=1203;
  const start=Date.parse('2022-01-01'), end=Date.parse('2026-12-31');
  const at=date=>xMin+(Date.parse(date)-start)/(end-start)*(xMax-xMin);
  let y=58;
  const coords=new Map(), bands=[];
  for (const cat of ['A','B','C']) {
    const rows=[];
    for (const node of nodes.filter(row=>row.primary_class===cat)) {
      const x=at(node.date);
      const label=node.display_name.length > 31 ? node.display_name.slice(0,28)+'…' : node.display_name;
      const space=Math.min(170, label.length*6.5 + 24);
      let lane=rows.findIndex(last=>last<x-12);
      if (lane<0) lane=rows.length;
      rows[lane]=x+space;
      coords.set(node.paper_id,{x,y:y+28+lane*31,label,node});
    }
    const h=Math.max(80,52+rows.length*31);
    bands.push({cat,top:y,h}); y+=h+5;
  }
  const height=y+9;
  const svg=el('svg',{viewBox:`0 0 ${width} ${height}`,'aria-label':text.graph,'role':'group'});
  const board=el('g');
  arrowDefs(svg,'map-arrow','#55748e'); arrowDefs(svg,'map-pending','#a17928');
  for (const {cat,top,h} of bands) {
    board.append(el('rect',{x:6,y:top,width:1316,height:h,rx:9,fill:LIGHTS[cat]}));
    board.append(el('text',{x:24,y:top+23,fill:PALETTE[cat],'font-size':14,'font-weight':750},cat));
  }
  for (const year of [2022,2023,2024,2025,2026]) {
    const x=at(year+'-01-01');
    board.append(el('text',{x,y:34,fill:'#435c76','font-size':16,'font-family':'monospace'},String(year)));
    board.append(el('line',{x1:x,y1:42,x2:x,y2:y-3,stroke:'#a6b8c7','stroke-dasharray':'2 4'}));
  }
  const neighbor=new Set();
  for (const pair of pairs) {
    const a=coords.get(pair.source_paper_id), b=coords.get(pair.target_paper_id);
    if (!a || !b) continue;
    const selected=pair.edge_ids.includes(chosenEdge);
    const incident=selected || [pair.source_paper_id,pair.target_paper_id].includes(chosenNode);
    if (incident) {
      neighbor.add(pair.source_paper_id); neighbor.add(pair.target_paper_id);
    }
    const probable=pair.verification_status!=='verified';
    const d=curve([a.x,a.y],[b.x,b.y]);
    const group=el('g',{class:'technical-edge', 'data-edge':pair.edge_ids[0]});
    group.append(el('path',{d,fill:'none',stroke:probable?'#a17928':TYPES[pair.relation_types[0]],opacity:chosenNode&&!incident?.23:.82,
      'stroke-width':incident?2.65:1.55,'stroke-dasharray':probable?'5 5':'none',
      'marker-end':probable?'url(#map-pending)':'url(#map-arrow)'}));
    group.append(el('path',{d,fill:'none',stroke:'transparent','stroke-width':11,'pointer-events':'stroke'}));
    const label=`${a.node.display_name} → ${b.node.display_name}: ${pair.relation_types.join(' / ')} (${pair.verification_status})`;
    group.append(el('title',{},label));
    interactive(group,label,()=>selectEdge(pair.edge_ids[0]));
    board.append(group);
  }
  for (const [id,{x,y:cy,label,node}] of coords) {
    const chosen=chosenNode===id;
    const active=chosen || neighbor.has(id);
    const group=el('g',{'data-node':id,opacity:(chosenNode||chosenEdge)&&!active?.56:1});
    group.append(el('rect',{x:x-11,y:cy-12,width:Math.min(182,label.length*7+26),height:24,fill:'transparent'}));
    if (active) group.append(el('circle',{cx:x,cy,r:12,fill:'#ffffff',stroke:'#597b9a','stroke-width':1.35}));
    group.append(shape(node.primary_class,x,cy,chosen?8.6:7.1,PALETTE[node.primary_class],'node-shape'));
    group.append(el('text',{x:x+12,y:cy+4.6,fill:'#152e4c','font-size':12.5,'font-weight':active?800:640,
      'paint-order':'stroke',stroke:LIGHTS[node.primary_class],'stroke-width':3,'stroke-linejoin':'round'},label));
    group.append(el('title',{},`${node.display_name} · ${node.date}`));
    interactive(group,`${node.display_name} · ${node.date} · ${node.primary_class}`,()=>selectNode(id));
    board.append(group);
  }
  svg.append(board);
  const scroll=document.createElement('div'); scroll.className='graph-scroll map'; scroll.append(svg);
  target.replaceChildren(camera(svg,board,width,height,text.reset,text.plus,text.minus),scroll);
}

export function citationGraph(target,{nodes,edges,selected,mode,text,selectNode,selectCommunity}) {
  const width=1100,height=792;
  const svg=el('svg',{viewBox:`0 0 ${width} ${height}`,'aria-label':text.graph,role:'group'});
  arrowDefs(svg,'citation-arrow','#3a678f');
  const board=el('g'), byId=new Map(nodes.map(node=>[node.paper_id,node]));
  const nearby=new Set(edges.flatMap(e=>[e.citing_paper_id,e.cited_paper_id]));
  const cluster=new Map();
  for (const node of nodes) {
    if (!node.community_id) continue;
    const list=cluster.get(node.community_id)??[];
    list.push(node.position); cluster.set(node.community_id,list);
  }
  if (mode==='communities') for (const [id,members] of cluster) {
    const cx=members.reduce((sum,p)=>sum+p[0],0)/members.length;
    const cy=members.reduce((sum,p)=>sum+p[1],0)/members.length;
    const rx=28+Math.max(...members.map(p=>Math.abs(p[0]-cx)));
    const ry=28+Math.max(...members.map(p=>Math.abs(p[1]-cy)));
    const button=el('g');
    button.append(el('ellipse',{cx,cy,rx,ry,fill:'#edf4fd',stroke:'#91aed4','stroke-dasharray':'5 4'}));
    button.append(el('text',{x:cx-rx+13,y:cy-ry+25,'font-size':19,fill:'#274963','font-weight':750},`${id} · ${members.length}`));
    interactive(button,`${id} · ${members.length}`,()=>selectCommunity(id)); board.append(button);
  }
  for (const edge of edges) {
    const from=byId.get(edge.citing_paper_id),to=byId.get(edge.cited_paper_id);
    if (!from||!to) continue;
    const [a,b]=from.position, [c,d]=to.position;
    const active=[from.paper_id,to.paper_id].includes(selected);
    const norm=Math.hypot(c-a,d-b)||1;
    const offset=active?Math.min(10,norm*.16):0;
    board.append(el('line',{x1:a,y1:b,x2:c-(c-a)*offset/norm,y2:d-(d-b)*offset/norm,
      stroke:active?'#3a678f':'#54789b',opacity:active?.85:mode==='communities'?.04:selected?.073:.14,
      'stroke-width':active?1.6:.65,'marker-end':active?'url(#citation-arrow)':'none'}));
  }
  for (const node of nodes) {
    const [x,y]=node.position, chosen=selected===node.paper_id;
    const sizing=chosen?9:Math.min(7,2.8+Math.sqrt(node.in_degree)*.32);
    const group=el('g',{'data-citation-node':node.paper_id});
    if (chosen) group.append(el('circle',{cx:x,cy:y,r:13,fill:'#f1f8ff',stroke:'#527ba5','stroke-width':2}));
    const point=shape(node.primary_class,x,y,sizing,PALETTE[node.primary_class],'node-shape');
    point.setAttribute('opacity',selected&&!nearby.has(node.paper_id)&&!chosen?.40:mode==='communities'?.62:.86);
    group.append(point,el('title',{},node.title));
    if (chosen || node.is_core || mode==='neighbors') interactive(group,node.title,()=>selectNode(node.paper_id));
    else group.addEventListener('click',()=>selectNode(node.paper_id));
    board.append(group);
  }
  svg.append(board);
  const scroll=document.createElement('div'); scroll.className='graph-scroll network'; scroll.append(svg);
  target.replaceChildren(camera(svg,board,width,height,text.reset,text.plus,text.minus),scroll);
}
