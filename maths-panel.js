// Maths panel diagram: the whole panel dimmed, and only the parts the patch uses are lit, each with a short label.
// <div class="mp" data-set="a1:50 a2:100" data-cable="out1 f4cv"><p data-at="a2 in2">text</p>…</div>
//   data-at     parts to light (names in P below); the arrow points at the first one
//   data-on     more parts to light, without a label
//   data-set    knob positions, 0 to 100 (50 = 12:00)
//   data-cable  cables between two Maths jacks, separated by ;
// Positions were measured on img/maths_full.jpg (506 × 593).
(()=>{
const J='jack',K='blue',W='white',B='button';
const P={in1:[J,40,75,'IN 1'],trig1:[J,96,75,'TRIG'],in2:[J,179,75,'IN 2'],in3:[J,327,75,'IN 3'],trig4:[J,411,75,'TRIG'],in4:[J,468,75,'IN 4'],
cyc1:[B,52,157,'CYCLE'],cyc4:[B,454,157,'CYCLE'],
r1cv:[J,40,243,'RISE CV'],b1cv:[J,47,304,'BOTH CV'],f1cv:[J,40,365,'FALL CV'],c1in:[J,53,430,'CYCLE IN'],
r4cv:[J,466,243,'RISE CV'],b4cv:[J,459,304,'BOTH CV'],f4cv:[J,466,365,'FALL CV'],c4in:[J,453,430,'CYCLE IN'],
r1:[K,151,165,'RISE'],f1:[K,151,277,'FALL'],s1:[K,151,392,'LOG / EXP'],r4:[K,356,165,'RISE'],f4:[K,356,277,'FALL'],s4:[K,356,392,'LOG / EXP'],
a1:[W,253,112,'1'],a2:[W,253,210,'2'],a3:[W,253,308,'3'],a4:[W,253,406,'4'],
out1:[J,166,492,'1'],out2:[J,223,492,'2'],out3:[J,281,492,'3'],out4:[J,339,492,'4'],
eor:[J,40,555,'EOR'],u1:[J,101,555,'UNITY'],or:[J,194,555,'OR'],sum:[J,252,555,'SUM'],inv:[J,310,555,'INV'],u4:[J,403,555,'UNITY'],eoc:[J,467,555,'EOC']};
const R={jack:16,blue:30,white:25,button:23};
const css=document.createElement('style');
css.textContent=`.mp{position:relative;direction:ltr;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,300px) minmax(0,1fr);gap:0 26px;margin:4px 0 6px}
.mp .mp-face{grid-column:2;grid-row:1;width:100%;height:auto;display:block}
.mp .mp-col{display:flex;flex-direction:column;justify-content:space-around;gap:10px;grid-row:1}
.mp .mp-col.l{grid-column:1}.mp .mp-col.r{grid-column:3}
.mp p{margin:0;direction:rtl;text-align:right;font-size:14px;line-height:1.45;background:var(--bg);border-radius:8px;padding:6px 9px}
.mp p .mp-n{display:none}
.mp .mp-lines{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.mp .mp-lines path{fill:none;stroke:var(--env);stroke-width:1.8;stroke-dasharray:6 4}.mp .mp-lines circle{fill:var(--env)}
.mp .mp-face text{font-family:inherit;fill:var(--ink)}
.mp .mp-off{opacity:.24}.mp .mp-b{display:none}
.mp.nar{display:block}.mp.nar .mp-face{max-width:340px;margin:0 auto 10px}.mp.nar .mp-col{display:contents}.mp.nar .mp-lines{display:none}
.mp.nar p{margin-bottom:6px;display:flex;gap:8px;align-items:baseline}.mp.nar .mp-b{display:inline}
.mp.nar p .mp-n{display:inline-block;flex:none;width:21px;height:21px;border-radius:50%;background:var(--env);color:#fff;font-size:13px;font-weight:700;text-align:center;line-height:21px}`;
document.head.appendChild(css);
const list=(s,sep=/\s+/)=>(s||'').trim().split(sep).filter(Boolean);
function part(id,on,set,num,side){
  const[t,x,y,name]=P[id],r=R[t],c=on?'var(--env)':'var(--ink)',sw=on?4:2;let h=`<g class="${on?'mp-on':'mp-off'}">`;
  if(t===J)h+=`<circle cx="${x}" cy="${y}" r="${r}" fill="var(--bg)" stroke="${c}" stroke-width="${sw}"/><circle cx="${x}" cy="${y}" r="7" fill="${on?'var(--env)':'var(--ink)'}"/>`;
  else if(t===B)h+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${on?'var(--env)':'#333'}" stroke="var(--ink)" stroke-width="2"/>`;
  else{h+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${t===K?'#2f63c8':'#fff'}" stroke="${on?c:'#222'}" stroke-width="${on?5:2}"/>`;
    if(set[id]!=null){const a=(set[id]/100*300-150)*Math.PI/180,s=Math.sin(a),k=-Math.cos(a);
      h+=`<line x1="${x+s*6}" y1="${y+k*6}" x2="${x+s*(r-6)}" y2="${y+k*(r-6)}" stroke="${t===K?'#fff':'#222'}" stroke-width="5" stroke-linecap="round"/>`}}
  const w=t===W;
  h+=`<text x="${w?x+(side==='r'?-r-8:r+8):x}" y="${w?y+6:y+r+15}" text-anchor="${w?(side==='r'?'end':'start'):'middle'}" font-size="${w?18:13}" font-weight="${on?700:500}">${name}</text>`;
  if(num){const bx=x+r*.8,by=y-r*.8;h+=`<g class="mp-b"><circle cx="${bx}" cy="${by}" r="13" fill="var(--env)" stroke="var(--panel)" stroke-width="2"/><text x="${bx}" y="${by+6}" text-anchor="middle" font-size="17" font-weight="700" style="fill:#fff">${num}</text></g>`}
  return h+'</g>';
}
function build(el){
  const ps=[...el.querySelectorAll('p[data-at]')].map(p=>({p,at:list(p.dataset.at)}));
  const yOf=o=>P[o.at[0]][0]===B?200:P[o.at[0]][2];                // CYCLE goes below RISE, so that the arrow to RISE misses the button
  ps.sort((a,b)=>yOf(a)-yOf(b)||P[a.at[0]][1]-P[b.at[0]][1]);
  const on=new Set([...list(el.dataset.on),...ps.flatMap(o=>o.at)]),set={},num={};
  for(const s of list(el.dataset.set)){const[k,v]=s.split(':');set[k]=+v}
  ps.forEach((o,i)=>{num[o.at[0]]=i+1;const n=document.createElement('b');n.className='mp-n';n.textContent=i+1;const t=document.createElement('span');t.append(...o.p.childNodes);o.p.append(n,t)});
  // side: by position on the panel; the middle column goes to the emptier side
  const mid=o=>P[o.at[0]][0]===W||o.at[0]==='sum',L=[],Rr=[];
  for(const o of ps)if(!mid(o))(P[o.at[0]][1]<253?L:Rr).push(o);
  for(const o of ps)if(mid(o))(L.length<Rr.length?L:Rr).push(o);
  const side={};for(const o of Rr)side[o.at[0]]='r';              // a knob's number stands on the side without the arrow
  const ids=Object.keys(P).sort((a,b)=>on.has(a)-on.has(b));
  let h=`<svg class="mp-face" viewBox="0 0 506 593" role="img" aria-label="הפאנל של Maths. החלקים שמשתתפים בפאץ' מודגשים ומוסברים בתוויות"><rect x="2" y="2" width="502" height="589" rx="14" fill="var(--panel)" stroke="var(--mute)" stroke-width="3"/><text x="253" y="42" text-anchor="middle" font-size="26" font-weight="700" letter-spacing="5">MATHS</text>`;
  h+=ids.map(i=>part(i,on.has(i),set,num[i],side[i])).join('');
  for(const c of list(el.dataset.cable,/;/)){const[a,b]=list(c).map(i=>P[i]),my=Math.max(a[2],b[2])+(Math.abs(a[2]-b[2])<30?55:10);
    h+=`<path d="M${a[1]} ${a[2]}C${a[1]} ${my} ${b[1]} ${my} ${b[1]} ${b[2]}" fill="none" stroke="var(--vol,#169a78)" stroke-width="6" stroke-linecap="round" opacity=".85"/>`}
  el.innerHTML='';
  for(const[c,a]of[['l',L],['r',Rr]]){a.sort((m,n)=>yOf(m)-yOf(n)||(P[m.at[0]][1]-P[n.at[0]][1])*((c==='l')===(P[m.at[0]][2]<300)?1:-1));const d=document.createElement('div');d.className='mp-col '+c;for(const o of a){o.side=c;d.append(o.p)}el.append(d)}
  el.insertAdjacentHTML('beforeend',h+'</svg><svg class="mp-lines" aria-hidden="true"></svg>');
  const face=el.querySelector('.mp-face'),lines=el.querySelector('.mp-lines');
  const lay=()=>{const w=el.clientWidth;if(!w)return;const nar=w<600;el.classList.toggle('nar',nar);
    if(nar){for(const o of ps)el.append(o.p);return}
    for(const o of[...L,...Rr])el.querySelector('.mp-col.'+o.side).append(o.p);
    const e=el.getBoundingClientRect(),f=face.getBoundingClientRect(),k=f.width/506,q=[];
    for(const o of ps){const b=o.p.getBoundingClientRect(),[t,x,y]=P[o.at[0]],l=o.side==='l';
      const x0=(l?b.right:b.left)-e.left,y0=b.top+b.height/2-e.top,cx=f.left-e.left+x*k,cy=f.top-e.top+y*k,d=Math.hypot(cx-x0,cy-y0),g=(R[t]+5)*k;
      const x1=cx-(cx-x0)/d*g,y1=cy-(cy-y0)/d*g;q.push(`<path d="M${x0} ${y0}L${x1} ${y1}"/><circle cx="${x1}" cy="${y1}" r="3.5"/>`)}
    lines.innerHTML=q.join('')};
  new ResizeObserver(lay).observe(el);
}
const go=()=>document.querySelectorAll('.mp').forEach(build);
document.readyState==='loading'?addEventListener('DOMContentLoaded',go):go();
})();
