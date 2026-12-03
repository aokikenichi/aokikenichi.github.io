const COLORS={observation:'#e6f0ff',latent:'#eee8fa',predictor:'#fff0d8',action:'#e2f4ea',neutral:'#edf3f7'};
const STROKES={observation:'#4778b6',latent:'#7650a8',predictor:'#a86726',action:'#39806c',neutral:'#648097'};
const es=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=(x,y,s,options='')=>`<text x="${x}" y="${y}" ${options}>${es(s)}</text>`;
const poly=(d,style='')=>`<path d="${d}" fill="none" stroke="#5a748d" stroke-width="2" ${style}/>`;
const shortLine=(a,b,c,d,opt='')=>poly(`M${a} ${b} L${c} ${d}`,opt);
function node(x,y,w,h,label,kind='neutral') {
  const lines=Array.isArray(label)?label:[label];
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${COLORS[kind]}" stroke="${STROKES[kind]}"/>${
    lines.map((s,i)=>text(x+w/2,y+h/2+5+(i-(lines.length-1)/2)*19,s,'text-anchor="middle" font-weight="650"')).join('')}</g>`;
}
function grid(x,y,w,n,cells) {
  const d=w/n;
  let result='';
  for (let r=0;r<n;r++) for (let c=0;c<n;c++) {
    const fill=cells(r,c);
    result+=`<rect x="${x+c*d}" y="${y+r*d}" width="${d}" height="${d}" fill="${fill}" stroke="#8b9bab" stroke-width=".8"/>`;
  }
  return result;
}
function circle(x,y,r,fill='#6747a5') {return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;}
function markers(uid) {
  return `<defs><marker id="${uid}-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" viewBox="0 0 8 8"><path d="M0 0 8 4 0 8z" fill="#5a748d"/></marker>
  <pattern id="${uid}-hatch" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#ffeed6"/><path d="M0 0l6 6" stroke="#a86726" stroke-width="1.4"/></pattern></defs>`;
}
function graphic(id,uid,lang) {
  const t=(ja,en)=>lang==='ja'?ja:en;
  const arrow=`marker-end="url(#${uid}-arrow)"`;
  const dashed=`${arrow} stroke-dasharray="5 5"`;
  const hatch=`url(#${uid}-hatch)`;
  const centered='text-anchor="middle"';
  if (id==='D04') {
    const label=(ja,en)=>t(ja,en);
    return [node(50,115,145,55,label('知覚','Perception'),'observation'),
      node(50,240,145,58,label('環境','Environment'),'observation'),node(310,115,170,55,label('状態表現','State representation'),'latent'),
      node(310,240,230,110,'','latent'),text(425,267,label('世界モデル','World model'),centered),
      node(325,285,94,43,label('短期予測','Short-term'),'predictor'),node(430,285,95,43,label('長期予測','Long-term'),'predictor'),
      node(670,180,184,55,label('目的・コスト','Objective / cost'),'neutral'),node(670,345,184,60,label('行動主体','Actor'),'action'),
      node(315,22,185,52,label('設定・調整機構','Configurator')),node(330,431,190,55,label('短期記憶','Short-term memory'),'latent'),
      poly('M124 240 V170',arrow),poly('M195 143 H310',arrow),poly('M394 170 V240',arrow),
      poly('M540 270 H603 V207 H670',arrow),poly('M762 235 V345',arrow),
      poly('M670 380 H548 V369 H423 V350',arrow),text(537,403,label('候補行動','Candidate actions'),centered),
      poly('M670 388 H635 V468 H124 V298',`${arrow} stroke-width="3"`),
      poly('M409 74 V115',dashed),poly('M420 430 V350',dashed),
      text(480,522,label('構想図。未統合の機能を含む。','Conceptual design. Some functions remain unintegrated.'),centered)].join('');
  }
  if (id==='D05') {
    const mask=(r,c)=>((r<2&&c>3)||(r>=4&&c>0&&c<3))?hatch:((r+c)%3!==0?'#b1d1f8':'#fff');
    return [text(91,38,t('可視文脈パッチ','Visible context patches'),centered), grid(25,55,128,6,mask),
      text(88,260,t('全画像','Full image'),centered), grid(25,275,128,6,(r,c)=>mask(r,c)===hatch?'#ffdfb3':'#dceaff'),
      node(200,92,168,60,t('文脈エンコーダ','Context encoder'),'observation'),
      node(200,313,168,60,t('対象エンコーダ','Target encoder'),'latent'),
      node(430,92,160,60,t('予測器','Predictor'),'predictor'),text(510,65,t('対象位置','Target positions'),centered),
      node(430,313,160,60,t('対象特徴を選択','Select target features'),'latent'),
      node(630,92,150,60,t('予測ブロック','Predicted blocks'),'latent'),
      node(630,313,150,60,t('対象ブロック','Target blocks'),'latent'),
      node(837,198,101,63,t('損失','Loss'),'neutral'),
      ...[122,343].map(y=>[shortLine(153,y,200,y,arrow),shortLine(368,y,430,y,arrow),shortLine(590,y,630,y,arrow)].join('')),
      poly('M780 122 H800 V217 H837',arrow),poly('M780 343 H800 V242 H837',arrow),
      poly('M282 152 V313',dashed),text(296,237,'EMA'),text(624,398,t('勾配停止','Stop-gradient')),
      text(480,497,t('マスクは教育用の概念例','Mask pattern shown for illustration'),centered)].join('');
  }
  if (id==='D06') {
    const frames=[310,460,610,760];
    const mask=(r,c)=>r>=2&&r<5&&c>=2&&c<5?hatch:(r+c)%4===0?'#e0e5e9':'#bbd8fb';
    return [text(143,88,t('I-JEPA · 空間マスク','I-JEPA · spatial mask'),centered),
      grid(45,120,192,7,mask),text(588,88,t('V-JEPA · 時空間マスク','V-JEPA · spatiotemporal mask'),centered),
      ...frames.map((x,index)=>grid(x,162,112,7,mask)+text(x+56,311,'t'+index,centered)),
      ...[0,1,2].map(i=>shortLine(frames[i]+72,305,frames[i+1]+38,305,arrow)),
      text(480,385,t('同じ空間領域を複数フレームで覆う','The same spatial block is covered across frames'),centered),
      text(480,430,t('時空間マスクの概念例。個数・割合・寸法は実験条件を示さない。','Schematic masks. Counts, coverage and sizes are illustrative.'),centered)].join('');
  }
  if (id==='D09') {
    const labels=[t('一点に崩壊','Point collapse'),t('低ランク','Low rank'),t('非退化','Nondegenerate'),
      t('ガウス風','Gaussian-like'),t('球面','Spherical')];
    const panels=labels.map((name,i)=>{
      const x=20+185*i, y=70;
      let out=text(x+85,45,name,centered)+'<rect x="'+x+'" y="'+y+'" width="175" height="218" rx="8" fill="#f9fbfe" stroke="#a2b5c8"/>';
      out+=shortLine(x+18,174,x+158,174)+shortLine(x+86,90,x+86,255)+text(x+142,196,'z₁')+text(x+93,104,'z₂');
      for(let j=0;j<20;j++) {
        const phi=j*2.399963, r=i===0?0:i===4?53:i===3?49*Math.pow(j/20,1.6):56*Math.sqrt(j/20);
        const dx=i===1?(j-9.5)*5.7:Math.cos(phi)*r;
        const dy=i===1?dx*.61:Math.sin(phi)*r;
        out+=circle(x+86+dx,174-dy,3.3);
      }
      return out;
    });
    return [...panels,node(25,335,278,67,[t('EMA / 勾配停止','EMA / stop-gradient'),t('更新経路','Update pathway')]),
      node(341,335,278,67,[t('補助タスク','Auxiliary tasks'),t('必要状態の区別','Preserve required distinctions')]),
      node(657,335,278,67,[t('カーネル','Kernel'),t('分布の不一致','Distribution discrepancy')]),
      text(480,478,t('模式的な分布。P44は大域的不変性の保証に限界を示す。','Illustrative distributions. P44 shows limits on guarantees of global invariance.'),centered)].join('');
  }
  if (id==='D10') {
    const labels=[t('単一予測','Point prediction'),t('分岐予測','Branch prediction'),t('確率的軌道','Stochastic trajectories')];
    return [...labels.map((name,i)=>{
      const x=15+i*315;
      let plot=`<rect x="${x}" y="70" width="300" height="280" rx="8" fill="#f9fbfe" stroke="#a2b5c8"/>`+
        text(x+150,47,name,centered)+shortLine(x+32,307,x+280,307,arrow)+shortLine(x+32,307,x+32,90,arrow)+
        text(x+234,335,t('時刻','Time'))+circle(x+54,212,5);
      const ys=i===0?[160]:[113,174,260];
      ys.forEach((y,j)=>{
        const path=i===2?`M${x+54} 212 C${x+95} ${y+55} ${x+163} ${y-33} ${x+242} ${y}`:
          `M${x+54} 212 L${x+242} ${y}`;
        plot+=poly(path,`style="stroke:#7555ab"${i===0?' stroke-dasharray="5 4"':''}`)+circle(x+242,y,5);
        if(i===1) plot+=text(x+252,y+5,['0.2','0.5','0.3'][j]);
      });
      return plot;
    }),text(30,395,t('偶然的不確実性：同じ条件から生じ得る未来の違い','Aleatoric: different futures are possible under the same conditions')),
       text(30,428,t('認識的不確実性：データ・モデルの知識不足。別の推定と校正が必要。','Epistemic: limited knowledge from data or the model. Estimate and calibrate separately.')),
       text(30,481,t('軌跡と重みは説明用の模式例。','Schematic trajectories and illustrative weights.'))].join('');
  }
  const svg=[];
  svg.push(text(200,52,t('学習','Training'),centered),text(695,52,t('推論','Inference'),centered));
  for(let i=0;i<3;i++){
    const cy=123+i*112, stride=[4,2,1][i];
    for(let j=0;j<=8;j+=stride){
      const cx=55+j*47;
      if(j) svg.push(shortLine(cx-stride*47+6,cy,cx-7,cy,arrow));
      svg.push(circle(cx,cy,5,'#6f51a0'));
      if(i<2) svg.push(shortLine(cx,cy+6,cx,cy+106,'stroke-dasharray="3 4"'));
    }
    svg.push(text(55,cy+27,[t('上位 · 長期','High · long horizon'),t('中位','Intermediate'),t('下位 · 短期','Low · short horizon')][i]));
  }
  svg.push(node(758,80,165,47,t('上位目標','High-level goal'),'latent'),node(552,80,156,47,t('上位計画','High-level plan'),'predictor'),
    node(562,184,151,47,t('中位の副目標','Intermediate subgoal'),'latent'),node(572,275,141,47,t('下位の副目標','Local subgoal'),'latent'),
    node(572,365,141,47,t('実行行動','Executed action'),'action'),
    poly('M758 103 H708',arrow),poly('M632 127 V184',arrow),poly('M637 231 V275',arrow),poly('M642 322 V365',arrow),
    text(57,457,t('時間比は説明用','Timescale ratios are illustrative')),text(310,91,t('横矢印：予測','Horizontal: prediction')),
    text(307,422,t('縦点線：抽象化','Vertical dots: abstraction')));
  return svg.join('');
}

export function svgDiagram(id,uid,lang,title,alt) {
  return `<svg viewBox="0 0 960 540" role="img" aria-labelledby="${uid}-title ${uid}-desc" xmlns="http://www.w3.org/2000/svg">
  <title id="${uid}-title">${es(title)}</title><desc id="${uid}-desc">${es(alt)}</desc>${markers(uid)}
  <g fill="#163553" font-family="system-ui,sans-serif" font-size="15">${graphic(id,uid,lang)}</g></svg>`;
}
