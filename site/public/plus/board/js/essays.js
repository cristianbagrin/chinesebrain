/* ---------- Essays view: the diary, newest day first, in Mon–Sun weeks counted from DAY 1. Owner: essays agent ----------
   essays/dNNN: {day, date, text, created, edited, tz}, written here. reviews/dNNN: {day, review, marks}, written by
   the weekly review; marks in reading order: {t: fix|better|good|word, mine, nat, note}. A mark is found by its
   words (`mine`) from where the last one ended; one whose words he has since changed drops.
   Each day is a sheet of paper (paper.css, B's); a day the weekly review has read carries the red stamp. Reading is the default: the
   essay reads as the corrected text, only the changed characters marked with one light, slightly messy highlighter
   (every kind of correction alike; well done is plain text). The tip opens when the pointer is on highlighted words
   (one hit test, ES_hit) and stays while the pointer travels to it (Chinese Brain's way, src/content/popup.ts); a click,
   a tap or Enter opens it too. His other words are left to the Chinese Brain extension. Pinyin and meanings show only
   for new words in a fix (KNOWN). Editing is a double-click on the text (or Enter on it) and happens on the
   page itself, with the same type: his own words come back with the corrected spots faintly marked; Esc, Cmd+Enter or a click
   away ends it, and the whole edit is one Cmd+Z step. ---------- */
document.getElementById('view-essays').innerHTML=`<div class="es">
  <div class="es-main">
    <div class="es-top" id="es-top">
      <button class="es-sw" id="mine" type="button" role="switch" aria-checked="false">My version<i aria-hidden="true"></i></button>
    </div>
    <div class="es-days" id="ess-days"></div>
  </div>
  <aside class="es-side" aria-labelledby="ess-lh">
    <button class="es-disc" id="es-disc" type="button" aria-expanded="false" aria-controls="ess-stick"><span>To improve</span><span class="es-dd" id="es-dd"></span><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M3.5 2 7 5 3.5 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <div class="es-stick" id="ess-stick">
    <div class="im-head"><h2 class="side-h" id="ess-lh">To improve</h2></div>
    <div id="ess-open"></div>
    <button class="im-new" id="ess-new" type="button"><span aria-hidden="true">+</span>New</button>
    <div id="ess-done"></div>
  </div></aside>
</div>`;
let IMP=null;
const ES_D=document.getElementById('ess-days');
const ES_PIN='<i class="es-pin" aria-label="on your list"></i>';
const ES_ICON_ON='<svg width="13" height="13" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// 2026-11-01: sizes, the yellow highlighter at 30%, black ink and double-click editing are his picks (css/essays.css).
// The page type is still open: a different page each week (Noted's different pages), or one he picks.

// where each mark sits: the most marks that still appear in reading order. A mark whose words he changed drops, and
// only that one (a short mark like 他 can't jump to a later 他 and push the marks after it out).
function ES_anchor(text,marks){
  const ms=[];
  (Array.isArray(marks)?marks:[]).forEach((m,k)=>{
    const mine=String(m&&m.mine||'');
    if(!mine.trim()||mine.includes('\n')||!['fix','better','good','word'].includes(m.t)) return;
    const occ=[];for(let i=text.indexOf(mine);i>=0&&occ.length<40;i=text.indexOf(mine,i+1))occ.push(i);
    if(occ.length) ms.push({m,mine,k,occ});
  });
  const N=[];ms.forEach((x,a)=>x.occ.forEach(i=>N.push({a,i,j:i+x.mine.length})));
  const best=N.map(()=>1), prev=N.map(()=>-1);
  for(let q=0;q<N.length;q++)for(let p=0;p<q;p++)
    if(N[p].a<N[q].a&&N[p].j<=N[q].i&&best[p]+1>best[q]){best[q]=best[p]+1;prev[q]=p;}
  let e=-1;N.forEach((_,q)=>{if(e<0||best[q]>best[e])e=q;});
  const out=[];
  for(let q=e;q>=0;q=prev[q]){const x=ms[N[q].a];out.push({...x.m,mine:x.mine,k:x.k,i:N[q].i,j:N[q].j});}
  return out.reverse();
}
const ES_HAN=/[㐀-䶿一-鿿豈-﫿]/;
const ES_chunk=(t,a,b)=>a<b?`<span data-o="${a}">${mix(t.slice(a,b)).replace(/\n/g,'<br>')}</span>`:'';
function ES_essayHTML(e){
  const text=norm(e.text), rv=ES.reviews[e.day];
  const marks=ES_anchor(text,rv&&rv.marks);
  // one Enter or a blank line: a paragraph either way (the board's sheet saves single breaks)
  const paras=[]; const re=/\n+/g; let last=0,m;
  while((m=re.exec(text))){paras.push([last,m.index]);last=re.lastIndex;}
  paras.push([last,text.length]);
  let mi=0;
  return paras.map(([a,b])=>{
    let h='',pos=a;
    while(mi<marks.length&&marks[mi].i<b){
      const mk=marks[mi++]; if(mk.i<pos) continue;
      const s={...mk,id:e.day+'-'+mk.k,day:e.day}; ES.seg[s.id]=s;
      // English he dropped in between spaces, now Chinese: the spaces go too (kept with My version)
      const nat=String(s.t!=='good'&&s.nat||''), cut=k=>text[k]===' '&&!/[A-Za-z0-9]/.test(text[k+(k<mk.i?-1:1)]||'');
      const L=ES_HAN.test(nat[0]||'')&&mk.i-1>=pos&&cut(mk.i-1), R=ES_HAN.test(nat.slice(-1))&&mk.j<b&&cut(mk.j);
      h+=ES_chunk(text,pos,L?mk.i-1:mk.i)+(L?`<span class="es-sp" data-o="${mk.i-1}"> </span>`:'')+ES_segHTML(s)+(R?`<span class="es-sp" data-o="${mk.j}"> </span>`:''); pos=mk.j+(R?1:0);
    }
    return `<p>${h+ES_chunk(text,pos,b)}</p>`;
  }).join('');
}
// a real highlighter is never the same twice: each mark gets its own slight tilt and height (from its id,
// so it doesn't change between renders)
function ES_messy(id){
  let h=2166136261;for(const c of String(id)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
  const r=n=>{h=Math.imul(h^(h>>>15),2246822507);h^=h>>>13;return ((h>>>0)%1000)/1000*n;};
  return `--hl-t:${(178.6+r(2.8)).toFixed(2)}deg;--hl-0:${(14+r(14)).toFixed(1)}%;--hl-1:${(82+r(13)).toFixed(1)}%;`
    +`--hl-e:${(.45+r(.5)).toFixed(2)}`;
}
// only the words that changed get the highlighter, each word whole (ES_runsHTML); a correction that only deletes marks
// the whole corrected run
function ES_hlHTML(s){
  if(s.t==='word') return `<u class="d">${mix(s.nat)}</u>`;
  return ES_runsHTML(s,false);
}
function ES_segHTML(s){
  // well done, or nothing to say: his text, plain
  if(s.t==='good'||!s.nat) return `<span data-o="${s.i}">${mix(s.mine)}</span>`;
  // a mark he hasn't dealt with yet shows only what's wrong: his own words under the highlighter (the fix waits in the
  // tip for his try); My version still shows the corrected text whole (css: .es-c.try)
  const fresh=!ES_tryOf(s), fix=ES_hlHTML(s);
  // what he wrote shows in the tip, or inline (struck) with My version
  return `<span class="es-c ${s.t}${fresh?' try':''}" data-k="${s.id}" data-i="${s.i}"><s class="x-out">${mix(s.mine)}</s><span class="es-n" tabindex="0" role="button" style="${ES_messy(s.id)}">${fresh?`<u class="d es-own">${mix(s.mine)}</u><span class="es-fx">${fix}</span>`:fix}</span></span>`;
}
/* ---------- prompts first (TRIES, site/src/cbp/tries.ts): a mark the marker chose (`try`: a leak he can retrieve, every
   word of the fix one he knows; essays.ts tryOk) asks him to fix it before it shows the fix. Its outcome
   (right, wrong, shown) is kept on the day's review doc (`tries`), and a try counts toward its To improve item. ---------- */
// only a mark the marker chose (`try`) asks first; every other mark shows its fix at once
const ES_tryOf=s=>!s.try||typeof TRIES==='undefined'?'shown':TRIES.stateOf(ES.reviews[s.day]&&ES.reviews[s.day].tries,s);
function ES_setTry(s,t){
  const rv=ES.reviews[s.day]; if(!rv||typeof TRIES==='undefined') return;
  rv.tries=TRIES.record(rv.tries,s,t);
  if(ES.db) ES.db.collection('reviews').doc('d'+String(s.day).padStart(3,'0')).update({tries:rv.tries}).catch(e=>console.error(e));
  // the mark in the essay now reads corrected; the diary's html is noted so the snapshot's echo changes nothing
  const c=ES_D.querySelector(`.es-c[data-k="${s.id}"]`);
  if(c){const on=c.classList.contains('on');c.insertAdjacentHTML('afterend',ES_segHTML(s));c.remove();if(on)ES_D.querySelector(`.es-c[data-k="${s.id}"]`)?.classList.add('on');}
  const h=ES_html(); if(h!=null) ES_D._h=h;
}
// his try into To improve: right is a use of the item the mark belongs to, wrong a miss (TRIES.credit)
function ES_credit(s,ok){
  const x=TRIES.itemFor(Object.values(ES.items||{}),s); if(!x) return;
  IM_write(x.id,TRIES.credit(x,+s.day,s.nat.trim(),ok));
  try{IM_render();}catch(e){}
}
// editing shows his own words; the spots Claude corrected keep a faint mark until he changes them
// a past day open to edit: one block per paragraph, as Today's box (write.js PARA_*), the corrected spots still marked
// (a mark that runs over a paragraph's end isn't shown while he edits)
function ES_editHTML(e){
  const text=norm(e.text), rv=ES.reviews[e.day], ms=[];
  let pos=0;
  ES_anchor(text,rv&&rv.marks).forEach(m=>{if(m.i<pos||m.t==='good'||!m.nat)return;ms.push(m);pos=m.j;});
  let off=0;
  return text?text.split('\n').map(l=>{
    const a=off,b=a+l.length; off=b+1;
    let h='',p=a;
    for(const m of ms){if(m.i<a||m.j>b)continue;h+=esc(text.slice(p,m.i))+`<span class="es-was ${m.t}" data-mine="${esc(m.mine)}" style="${ES_messy(e.day+'-'+m.k)}">${esc(m.mine)}</span>`;p=m.j;}
    h+=esc(text.slice(p,b));
    return `<div>${h||'<br>'}</div>`;
  }).join(''):'';
}

/* weeks: "Week N" (Week 1 = the Mon–Sun week of DAY 1) and seven dots, Monday to Sunday; green = a written day,
   gold ring = today. The count is the point: it grows with every week he keeps going. */
function ES_weekNo(mon){
  const d1=ES.essays.find(e=>e&&+e.day===1&&e.date)||sorted().slice(-1)[0];
  if(!d1) return 1;
  return Math.max(1,Math.floor(days(monday(P(d1.date)),mon)/7)+1);
}
function ES_dots(mon,have){
  const t=P(essayToday()); let n=0;
  const dots=[0,1,2,3,4,5,6].map(i=>{
    const d=add(mon,i), k=K(d), on=have.has(k); if(on) n++;
    const c=on?'on':k===K(t)?'now':d>t?'later':'miss';
    return `<i class="${c}"></i>`;
  }).join('');
  return `<span class="es-dots" role="img" aria-label="${n} of 7 days written">${dots}</span>`;
}
// a day the weekly review has read carries the teacher's red stamp. A hand-pressed stamp never lands the same way
// twice: its spot, tilt, ink and wear come from the day number, so a day keeps its own stamp between renders.
function ES_stampHTML(e){
  if(!ES.reviews[e.day]) return '';
  let h=e.day*2654435761>>>0;const r=()=>{h=Math.imul(h^h>>>15,2246822507)>>>0;h^=h>>>13;return (h>>>0)%10000/10000;};
  // the tilt: most land nearly straight, a few more askew (his call, 2026-11-22): a small lean left, then a spread
  // that thins out fast (u^2.6), at most about 8 degrees either way
  const s=r()<.5?-1:1, tilt=-1.2+s*7*Math.pow(r(),2.6);
  const fr=ES_fresh(e);
  // a fresh stamp is wet ink: full and even, so the recent ones read alike; older ones mellow, each its own way
  const st=`--st-rot:${tilt.toFixed(1)}deg;--st-x:${(r()*34).toFixed(0)}px;--st-y:${(r()*18-4).toFixed(0)}px;`
    +(fr?'':`--st-o:${(.62+r()*.24).toFixed(2)};--st-fade:${(r()*360).toFixed(0)}deg;--st-fa:${(.18+r()*.62).toFixed(2)}`);
  return `<i class="paper-stamp read wear-${fr?1:1+(e.day*7%6)}" style="${st}" aria-hidden="true"></i>`;
}
// a day the review read in the last five days is fresh: its 閱 stamp in wet ink, until it ages out
const ES_FRESH_DAYS=5;
function ES_fresh(e){
  const r=ES.reviews[e.day], d=r&&String(r.review||'');
  return !!d&&/^\d{4}-\d\d-\d\d/.test(d)&&(P(essayToday())-P(d.slice(0,10)))/864e5<ES_FRESH_DAYS;
}
function ES_dayHTML(e,wk){
  const fr=ES_fresh(e);
  return `<article class="es-day paper${fr?' fresh':''}" data-paper="plain" id="day-${e.day}"><i class="paper-tex" aria-hidden="true"></i>
    <header class="es-dh"><b>Day ${e.day}</b><span>${fmtDate(e.date)}</span><span class="saved" data-saved="${e.date}" aria-live="polite"></span></header>
    <div class="es-text pen" lang="zh-Hant" data-day="${e.day}" tabindex="0">${ES_essayHTML(e)}</div>${ES_stampHTML(e)}</article>`;
}
// the diary's html (null: no essays yet)
function ES_html(){
  const all=sorted();
  ES.seg={};
  if(!all.length) return null;
  // the newest days, rounded out to whole weeks
  let n=Math.min(ES.show,all.length);
  if(n<all.length){const wk=K(monday(P(all[n-1].date)));while(n<all.length&&K(monday(P(all[n].date)))===wk)n++;}
  const have=new Set(all.map(e=>e.date)), weeks=[];
  all.slice(0,n).forEach(e=>{const mon=monday(P(e.date)),k=K(mon);let w=weeks[weeks.length-1];if(!w||w.k!==k){w={k,mon,days:[]};weeks.push(w);}w.days.push(e);});
  const html=weeks.map(w=>{const n=ES_weekNo(w.mon),l='Week '+n;return `<section class="es-wk" aria-label="${l}"><header class="es-wh"><h2>${l}</h2>${ES_dots(w.mon,have)}</header>${w.days.map(e=>ES_dayHTML(e,n)).join('')}</section>`;}).join('')
    +(all.length>n?'<button class="es-more btn-q" id="es-more" type="button">Earlier weeks</button>':'');
  return html;
}
function ES_render(){
  if(VIEW!=='essays'||ES.editDay!=null){ES.stale=true;return;}
  ES.stale=false;
  const html=ES_html();
  if(html==null){ES_closeTip();ES_D._h=null;ES_D.innerHTML=ES.loaded?'<p class="es-none">Your essays show up here.</p>':'';return;}
  // the same diary (a snapshot that changed nothing here): leave it, and any open tip, alone. Pins come from ES_refreshPins.
  if(ES_D._h===html) return;
  ES_closeTip(); ES_D._h=html; ES_D.innerHTML=html; ES_watch();
}
// one day again (after an edit), so the rest of the diary doesn't move
function ES_renderDay(e,box,art){
  Object.keys(ES.seg).forEach(k=>{if(ES.seg[k].day===e.day)delete ES.seg[k];});
  box.innerHTML=ES_essayHTML(e); ES_warm(e.day);
  art.classList.add('back');setTimeout(()=>art.classList.remove('back'),600);
}
function ES_refreshPins(){
  document.querySelectorAll('.es-c[data-k]').forEach(el=>{
    const s=ES.seg[el.dataset.k], pin=el.querySelector('.es-pin');
    if(!s) return;
    if(IM_listed(s)&&!pin) el.insertAdjacentHTML('beforeend',ES_PIN);
    if(!IM_listed(s)&&pin) pin.remove();
  });
}

/* a place in his text (offsets i..j in what he wrote, e.g. where he got a crossed-off item right): the view goes
   there and the words light up for a moment. Runs of his text carry data-o, marks data-i; a point inside a mark
   snaps to the edge of its corrected words. */
function ES_point(box,o,end){
  for(const el of box.querySelectorAll('[data-o],.es-c[data-k]')){
    if(el.classList.contains('es-c')){
      const s=ES.seg[el.dataset.k], a=+el.dataset.i, b=a+(s?s.mine.length:0);
      if(end?(o>a&&o<=b):(o>=a&&o<b)){const n=el.querySelector('.es-n'),w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);let t=w.nextNode(),l=t;if(end)while(t){l=t;t=w.nextNode();}return l?{node:l,off:end?l.length:0}:null;}
      continue;
    }
    if(el.closest('.es-c')) continue;
    let n=+el.dataset.o; const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    for(let x=w.nextNode();x;x=w.nextNode()){
      if(x.nodeType===3){if(end?(o>n&&o<=n+x.length):(o>=n&&o<n+x.length))return {node:x,off:o-n};n+=x.length;}
      else if(x.nodeName==='BR') n+=1;
    }
  }
  return null;
}
function ES_goPlace(p){
  if(!p) return;
  if(VIEW!=='essays') setView('essays');
  if(ES.editDay!=null) ES_stopEdit();
  if(!document.getElementById('day-'+p.day)){const idx=sorted().findIndex(e=>e.day===p.day);if(idx>=0){ES.show=Math.max(ES.show,idx+1);ES_render();ES_refreshPins();}}
  const box=document.querySelector(`#day-${p.day} .es-text`); if(!box) return;
  const a=ES_point(box,p.i,false), b=ES_point(box,p.j,true); if(!a||!b) return;
  const r=document.createRange(); try{r.setStart(a.node,a.off);r.setEnd(b.node,b.off);}catch(e){return;}
  ES_D.querySelectorAll('.es-spot').forEach(x=>x.remove());
  // the glyphs' own boxes (text nodes only), one band per line
  const h=ES_D.getBoundingClientRect(), rs=[], w=document.createTreeWalker(r.commonAncestorContainer.nodeType===3?r.commonAncestorContainer.parentNode:r.commonAncestorContainer,NodeFilter.SHOW_TEXT);
  for(let t=w.nextNode();t;t=w.nextNode()){
    if(!r.intersectsNode(t)) continue;
    const q=document.createRange(); q.selectNodeContents(t);
    if(t===a.node) q.setStart(t,a.off); if(t===b.node) q.setEnd(t,b.off);
    for(const c of q.getClientRects()){
      if(c.width<1) continue;
      const l=rs.find(x=>Math.abs((x.top+x.bottom)/2-(c.top+c.bottom)/2)<c.height/2);
      if(l){l.left=Math.min(l.left,c.left);l.right=Math.max(l.right,c.right);l.top=Math.min(l.top,c.top);l.bottom=Math.max(l.bottom,c.bottom);}
      else rs.push({left:c.left,right:c.right,top:c.top,bottom:c.bottom});
    }
  }
  if(!rs.length) return;
  rs.forEach(q=>{q.width=q.right-q.left;q.height=q.bottom-q.top;});
  rs.forEach(q=>{const d=document.createElement('i');d.className='es-spot';d.setAttribute('aria-hidden','true');
    d.style.cssText=`left:${q.left-h.left-3}px;top:${q.top-h.top}px;width:${q.width+6}px;height:${q.height}px`;ES_D.appendChild(d);});
  const top=rs[0].top+scrollY-innerHeight/2+rs[0].height/2;
  window.scrollTo({top:Math.max(0,top),behavior:REDUCED()?'auto':'smooth'});
  setTimeout(()=>ES_D.querySelectorAll('.es-spot').forEach(x=>x.remove()),2200);
}

/* the tip: one look for every mark, the popover shell (DESIGN.md): what he wrote, struck; the right way, pinyin over the
   words in it that are new to him; why; what those new words mean (the dictionary, by code); one button (a correction
   can go on his list, a word he lacked becomes a card). Only a mark the marker chose to try first (`try`, essays.ts
   tryOk) opens as a field with his own words in it to fix, Show beside it. His other words get nothing here: the
   Chinese Brain extension reads them, so every word stays one text run (one element, never split by character). */
const ES_FINE=matchMedia('(hover:hover) and (pointer:fine)').matches;
const ES_HOV={x:-1,y:-1,exit:null,on:false,hiding:false,soft:0,intent:0,raf:0,ev:null};
/* the one hit test, for hover, click and tap alike: the mark whose highlighted characters are under the point. Only
   the glyphs count: not the line's leading, never his struck words (My version). `tol` (px) widens it for a finger. */
function ES_hit(x,y,tol=0){
  const pts=tol?[[x,y],[x-tol,y],[x+tol,y],[x,y-tol],[x,y+tol]]:[[x,y]];
  for(const [px,py] of pts){
    const el=document.elementFromPoint(px,py), u=el&&el.closest&&el.closest('.es-c[data-k] .es-n u.d');
    if(!u||!ES_D.contains(u)) continue;
    for(const r of u.getClientRects())
      if(px>=r.left-tol&&px<=r.right+tol&&py>=r.top-tol&&py<=r.bottom+tol) return u.closest('.es-c[data-k]');
  }
  return null;
}
function ES_closeTip(){
  clearTimeout(ES_HOV.intent);ES_cancelHide();
  document.getElementById('es-tip')?.remove();
  document.querySelectorAll('.es-c.on').forEach(c=>c.classList.remove('on'));
  ES.tip=null;ES.pinned=false;ES.anchor=null;
}
const ES_addLabel=on=>on?ES_ICON_ON+'On my list':'Add to my list';

/* the words of a mark's right way, by code: /api/plus/look (site/src/cbp/look.ts) gives each dictionary word with its
   place, pinyin and meaning. Asked for as a day comes near the screen (ES_warm), so a tip has them when it opens. */
const ES_LOOK=new Map(), ES_W=new Map();
function ES_look(t){
  if(!ES_LOOK.has(t)) ES_LOOK.set(t,fetch('/api/plus/look?'+new URLSearchParams({t}),{headers:{Authorization:'Bearer '+(lsGet('cb-token')||'')}})
    .then(r=>r.ok?r.json():{words:[]}).then(j=>Array.isArray(j.words)?j.words:[]).catch(()=>{ES_LOOK.delete(t);return [];}));
  return ES_LOOK.get(t);
}
const ES_key=s=>String(s.nat||'').slice(0,60);
function ES_info(s){
  const k=ES_key(s);
  if(ES_W.has(k)) return Promise.resolve(ES_W.get(k));
  return Promise.all([ES_look(k),ES_kit()]).then(([ws])=>{if(ws.length)ES_W.set(k,ws);return ws;});
}
// pinyin and meanings only for words he doesn't know yet (KNOWN, plus/kit.js, over the card kit: known-words.txt's K
// words). Until the kit has loaded every word counts as new, so pinyin is never missing where it's needed.
const ES_kit=()=>typeof cardKit==='function'?cardKit().catch(()=>null):Promise.resolve(null);
const ES_new=w=>typeof KNOWN==='undefined'||KNOWN.needsPinyin(w,KNOWN.of(typeof CD!=='undefined'?CD.kit:null));
// which characters of the right way changed (a word mark: all of them)
function ES_mask(s){const ch=[];diffSegs(s.t==='word'?'':s.mine,s.nat).forEach(([t,c])=>[...t].forEach(()=>ch.push(c)));return ch;}
/* the right way as HTML: the highlighter over whole words that changed (a word is never cut in two, so Chinese Brain
   still reads it), plain text between. `ruby`: a changed word new to him carries its pinyin, the word one <ruby> (one
   text run under it). Before its words are known, character by character. */
function ES_runsHTML(s,ruby){
  const nat=String(s.nat||''), ch=ES_mask(s), ws=ES_W.get(ES_key(s))||[], units=[];
  let k=0;
  for(const w of ws){
    const e=w.i+w.w.length;
    if(w.i<k||e>nat.length||nat.slice(w.i,e)!==w.w) continue;
    for(;k<w.i;k++) units.push({t:nat[k],d:!!ch[k]});
    units.push({t:w.w,d:[...w.w].some((_,q)=>ch[w.i+q]),w});
    k=e;
  }
  for(;k<nat.length;k++) units.push({t:nat[k],d:!!ch[k]});
  let h='',run='',on=false;
  const flush=()=>{if(run)h+=on?`<u class="d">${mix(run)}</u>`:mix(run);run='';};
  for(const u of units){
    if(ruby&&u.d&&u.w&&u.w.py&&ES_new(u.w.w)){flush();h+=`<ruby><u class="d">${esc(u.t)}</u><rt>${esc(u.w.py)}</rt></ruby>`;continue;}
    if(u.d!==on){flush();on=u.d;}
    run+=u.t;
  }
  flush();
  // a correction that only takes words out: the whole corrected run
  return h.includes('<u')?h:`<u class="d">${mix(nat)}</u>`;
}
// the meanings of the changed words that are new to him, at most three; a word the note already explains gets none
// (2026-12-02: "握力" explained in the note, then "(strength of one's) grip" again under it)
function ES_meanHTML(s){
  const ch=ES_mask(s), ws=(ES_W.get(ES_key(s))||[]).filter(w=>w.g&&[...w.w].some((_,q)=>ch[w.i+q])&&ES_new(w.w)&&!String(s.note||'').includes(w.w)).slice(0,3);
  const g=w=>esc(String(w.g).split(';').slice(0,2).join(';'));
  if(!ws.length) return '';
  if(ws.length===1&&ws[0].w===s.nat.trim()) return g(ws[0]);
  return ws.map(w=>`<span class="zh" lang="zh-Hant">${esc(w.w)}</span> ${g(w)}`).join('<br>');
}
// res: the try he just made ({t:'right'|'wrong', a: what he typed})
function ES_markTip(s,res){
  const word=s.t==='word', on=!!IM_listed(s), st=res?res.t:ES_tryOf(s);
  // to try first: his own words in a field, to fix in place; Show gives up
  if(!st) return `<div class="es-try"><textarea class="es-ti" rows="1" lang="zh-Hant" enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Your fix">${esc(s.mine.trim())}</textarea><button class="btn-q es-show" type="button">Show</button></div>`;
  const was=res&&res.t==='wrong'?res.a.trim():s.mine.trim(), mean=ES_meanHTML(s);
  return (st==='right'?'':`<p class="es-tw">${word?`<span class="es-tm en">${esc(was)}</span>`:`<s class="x-out es-tm" lang="zh-Hant">${mix(was)}</s>`}</p>`)
    +`<p class="es-tf" lang="zh-Hant">${st==='right'?`<span class="es-ok" aria-label="right">${ES_ICON_ON}</span>`:''}${ES_runsHTML(s,true)}</p>`
    +(s.note?`<p class="es-tn">${zh(s.note)}</p>`:'')
    +(mean?`<p class="es-tg">${mean}</p>`:'')
    +(word?`<button class="btn es-add" type="button" data-card="${esc(s.nat.trim())}">Make a card</button>`
      :`<button class="btn es-add" id="es-add" type="button" aria-pressed="${on}">${ES_addLabel(on)}</button>`);
}
// the tip sits over (or under) the line it opened on, inside the column and the screen
function ES_place(){
  const tip=document.getElementById('es-tip'), A=ES.anchor; if(!tip||!A) return;
  const h=ES_D.getBoundingClientRect(), r=ES_anchorRects()[A.ri]||A.r;
  const vw=document.documentElement.clientWidth, minL=Math.max(0,8-h.left), maxL=Math.min(h.width,vw-8-h.left)-tip.offsetWidth;
  const left=Math.max(minL,Math.min(A.x-h.left-28,maxL));
  const barBottom=BAR.getBoundingClientRect().bottom, gap=8;
  const above=r.top-tip.offsetHeight-gap>=barBottom;
  tip.classList.toggle('below',!above);
  tip.style.top=(above?r.top-h.top-tip.offsetHeight-gap:r.bottom-h.top+gap)+'px';
  tip.style.left=left+'px';
}
// the words the open tip belongs to, kept relative to the diary so they stay right after a scroll
function ES_anchorRects(){
  const A=ES.anchor; if(!A||!A.rel) return [];
  const h=ES_D.getBoundingClientRect();
  return A.rel.map(q=>({left:q.l+h.left,top:q.t+h.top,right:q.l+q.w+h.left,bottom:q.t+q.h+h.top}));
}
function ES_openTip(c,pin,px,py,keyboard){
  const s=ES.seg[c.dataset.k]; if(!s) return;
  if(ES.tip===s.id){if(pin)ES.pinned=true;return;}
  const rs=[...c.querySelector('.es-n').getClientRects()].filter(q=>q.width>1);
  if(!rs.length){ES_closeTip();return;}
  // the line of the mark the pointer is on (a mark can wrap), else its first line
  let r=rs[0];
  if(py!=null) r=rs.reduce((b,q)=>Math.abs((q.top+q.bottom)/2-py)<Math.abs((b.top+b.bottom)/2-py)?q:b,rs[0]);
  ES_closeTip();
  ES.tip=s.id;ES.pinned=!!pin;
  const tip=document.createElement('div');
  tip.className='es-tip';tip.id='es-tip';tip.innerHTML=ES_markTip(s);
  const h=ES_D.getBoundingClientRect();
  ES.anchor={r,x:px!=null?Math.min(Math.max(px,r.left),r.right):r.left+Math.min(24,r.width/2),
    rel:rs.map(q=>({l:q.left-h.left,t:q.top-h.top,w:q.right-q.left,h:q.bottom-q.top})),ri:Math.max(0,rs.indexOf(r)),c};
  ES_D.appendChild(tip);ES_place();
  c.classList.add('on');
  tip.addEventListener('mouseenter',()=>{ES_HOV.on=true;ES_cancelHide();});
  tip.addEventListener('mouseleave',()=>{ES_HOV.on=false;if(!ES.pinned)ES_hideSoon();});
  tip.addEventListener('click',e=>{
    e.stopPropagation();
    const cd=e.target.closest('[data-card]');
    if(cd){sfx('tap');const w=cd.dataset.card;ES_closeTip();openCard(w,'essay');return;}
    if(e.target.closest('.es-show')){sfx('tap');ES_setTry(s,'shown');ES_redraw(tip,s);return;}
    if(!e.target.closest('#es-add')) return;
    IM_toggle(s);
    const on=!!IM_listed(s), b=tip.querySelector('#es-add');
    sfx(on?'save':'unstamp');
    b.setAttribute('aria-pressed',on);b.innerHTML=ES_addLabel(on);
  });
  ES_wireTry(tip,s,pin);
  // the words and their meanings, if they weren't here yet
  if(!ES_W.has(ES_key(s))) ES_info(s).then(()=>{if(ES.tip===s.id&&tip.isConnected&&!tip.querySelector('.es-ti'))ES_redraw(tip,s,tip._res);}).catch(()=>{});
  if(keyboard) (tip.querySelector('.es-ti,button')||tip).focus({preventScroll:true});
}
function ES_redraw(tip,s,res){
  tip._res=res;tip.innerHTML=ES_markTip(s,res);ES_place();
  ES_wireTry(tip,s,true);
}
function ES_wireTry(tip,s,pin){
  const inp=tip.querySelector('.es-ti'); if(!inp) return;
  // typing in it keeps the tip open; Enter checks (never mid-composition: Chinese is typed through an input method);
  // Enter on his words unchanged is the same as Show
  // it grows with his words (a long phrase wraps instead of scrolling out of sight)
  const fit=()=>{inp.style.height='auto';inp.style.height=inp.scrollHeight+'px';ES_place();};
  fit();inp.addEventListener('input',fit);
  inp.addEventListener('focus',()=>{ES.pinned=true;});
  inp.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.isComposing||e.keyCode===229) return;
    e.preventDefault();
    const a=inp.value;
    if(!TRIES.bare(a)||TRIES.bare(a)===TRIES.bare(s.mine)){sfx('tap');ES_setTry(s,'shown');ES_redraw(tip,s);tip.querySelector('button')?.focus({preventScroll:true});return;}
    const ok=TRIES.same(a,s.nat);
    ES_setTry(s,ok?'right':'wrong');
    ES_credit(s,ok);
    if(ok){sfx('save');const b=inp.getBoundingClientRect();celebrate('crossoff',{x:b.left+Math.min(b.width/2,60),y:b.top+b.height/2});}
    else sfx('tap');
    ES_redraw(tip,s,{t:ok?'right':'wrong',a});
    tip.querySelector('button')?.focus({preventScroll:true});
  });
  if(pin&&ES_FINE){inp.focus({preventScroll:true});inp.setSelectionRange(inp.value.length,inp.value.length);}
}
/* a day near the screen: its marks' words, asked for once, and the highlighter moved onto whole words */
function ES_warm(day){
  Object.values(ES.seg).forEach(s=>{
    if(s.day!==day||!s.nat||s.t==='good'||ES_W.has(ES_key(s))) return;
    ES_info(s).then(()=>{
      const n=ES_D.querySelector(`.es-c[data-k="${s.id}"] .es-n`); if(!n) return;
      const fx=n.querySelector('.es-fx')||(n.querySelector('.es-own')?null:n), h=ES_hlHTML(s);
      if(fx&&fx.innerHTML!==h) fx.innerHTML=h;
    }).catch(()=>{});
  });
}
const ES_IO='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){ES_IO.unobserve(e.target);ES_warm(+e.target.id.slice(4));}}),{rootMargin:'900px 0px'}):null;
function ES_watch(){if(!ES_IO){ES.essays.forEach(e=>ES_warm(e.day));return;}ES_IO.disconnect();ES_D.querySelectorAll('.es-day').forEach(d=>ES_IO.observe(d));}

/* hover, with a mouse: Chinese Brain's popup (src/content/popup.ts), his rule (2026-11-26). The tip opens as soon as the
   pointer is on a highlighted mark (a few frames' wait, so passing over one on the way elsewhere doesn't flash it; none
   at all from one mark to the next); it stays while the pointer is on its words, on the tip, or on its way between
   them: the corridor from the words' edge to the tip's facing edge, and the "safe triangle" from the last point on the
   words to the tip's two near corners. Leaving those, it goes after a short grace. A click pins it (until a click away). */
const ES_INTENT=50, ES_GRACE=140;
function ES_inTri(p,a,b,c,pad){
  const side=(u,v,w,q)=>{const len=Math.hypot(v.x-u.x,v.y-u.y)||1,sq=(v.x-u.x)*(q.y-u.y)-(v.y-u.y)*(q.x-u.x),sw=(v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x);return sq*Math.sign(sw||1)>=-pad*len;};
  return side(a,b,c,p)&&side(b,c,a,p)&&side(c,a,b,p);
}
function ES_inTrap(p,from,to,lo0,hi0,lo1,hi1,q,pad){
  const len=Math.abs(to-from), t=(p-from)*(to>=from?1:-1);
  if(t<=0||t>len+pad) return false;
  const f=len?Math.min(1,t/len):0;
  return q>=lo0+(lo1-lo0)*f-pad&&q<=hi0+(hi1-hi0)*f+pad;
}
const ES_onAnchor=(x,y)=>ES_anchorRects().some(a=>x>=a.left-2&&x<=a.right+2&&y>=a.top-2&&y<=a.bottom+2);
function ES_inBridge(x,y){
  const tip=document.getElementById('es-tip'), rs=ES_anchorRects(); if(!tip||!rs.length||x<0) return false;
  if(ES_onAnchor(x,y)) return false;
  const c=tip.getBoundingClientRect(), pad=8, e=ES_HOV.exit;
  // the band nearest the tip is the one the pointer leaves from
  const a=rs.reduce((b,q)=>Math.min(Math.abs(q.top-c.bottom),Math.abs(q.bottom-c.top))<Math.min(Math.abs(b.top-c.bottom),Math.abs(b.bottom-c.top))?q:b,rs[0]);
  let near=null,lane=false;
  if(c.top>=a.bottom-2){lane=ES_inTrap(y,a.bottom,c.top,a.left,a.right,c.left,c.right,x,pad);near=[{x:c.left,y:c.top},{x:c.right,y:c.top}];}
  else if(c.bottom<=a.top+2){lane=ES_inTrap(y,a.top,c.bottom,a.left,a.right,c.left,c.right,x,pad);near=[{x:c.left,y:c.bottom},{x:c.right,y:c.bottom}];}
  // the triangle only counts past the words' edge, so the words beside them on their line still open their own tips
  const past=c.top>=a.bottom-2?y>a.bottom:c.bottom<=a.top+2?y<a.top:true;
  return lane||(past&&!!near&&!!e&&ES_inTri({x,y},e,near[0],near[1],pad));
}
function ES_cancelHide(){clearTimeout(ES_HOV.soft);ES_HOV.hiding=false;}
function ES_hideSoon(ms=ES_GRACE){
  if(!ES.tip||ES.pinned||ES_HOV.hiding) return;
  ES_HOV.hiding=true;
  const check=()=>{
    if(!ES.tip||ES.pinned||ES_HOV.on){ES_HOV.hiding=false;return;}
    if(ES_inBridge(ES_HOV.x,ES_HOV.y)||ES_onAnchor(ES_HOV.x,ES_HOV.y)){ES_HOV.soft=setTimeout(check,50);return;}
    ES_HOV.hiding=false;ES_closeTip();
  };
  ES_HOV.soft=setTimeout(check,ms);
}
function ES_hover(ev){
  const x=ev.clientX,y=ev.clientY;
  if(ES.pinned||ES.editDay!=null||String(getSelection()||'').trim()) return;
  // on the open tip's words: it stays, and this is where the safe triangle starts
  if(ES.tip&&ES_onAnchor(x,y)){ES_HOV.exit={x,y};ES_cancelHide();clearTimeout(ES_HOV.intent);return;}
  const c=ES_hit(x,y);
  if(c&&c.dataset.k===ES.tip){ES_cancelHide();clearTimeout(ES_HOV.intent);return;}
  // on the way to the tip: nothing else opens, however slowly he moves
  if(ES.tip&&ES_inBridge(x,y)){clearTimeout(ES_HOV.intent);return;}
  clearTimeout(ES_HOV.intent);
  if(!c){if(ES.tip)ES_hideSoon();return;}
  const open=()=>{ES_HOV.exit={x,y};ES_openTip(c,false,x,y);};
  if(ES.tip) open(); else ES_HOV.intent=setTimeout(open,ES_INTENT);
}
document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){ES_HOV.x=e.clientX;ES_HOV.y=e.clientY;}},{capture:true,passive:true});
ES_D.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||e.buttons||e.target.closest('#es-tip')) return;
  // once a frame at most: the hit test reads the layout
  ES_HOV.ev=e; if(ES_HOV.raf) return;
  ES_HOV.raf=requestAnimationFrame(()=>{ES_HOV.raf=0;const ev=ES_HOV.ev;if(ev&&VIEW==='essays')ES_hover(ev);});
},{passive:true});
ES_D.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;clearTimeout(ES_HOV.intent);if(ES.tip&&!ES.pinned&&!ES_HOV.on)ES_hideSoon();});

/* editing a past day, in place: the same box, the same type; it saves as he types */
function ES_caretOffset(ev,box){
  let node=null,off=0;
  try{
    if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(ev.clientX,ev.clientY);if(p){node=p.offsetNode;off=p.offset;}}
    else if(document.caretRangeFromPoint){const r=document.caretRangeFromPoint(ev.clientX,ev.clientY);if(r){node=r.startContainer;off=r.startOffset;}}
  }catch(e){}
  if(!node) return null;
  const el=node.nodeType===1?node:node.parentElement;
  const mk=el&&el.closest('[data-i]'); if(mk&&box.contains(mk)) return +mk.dataset.i;
  const host=el&&el.closest('[data-o]'); if(!host||!box.contains(host)) return null;
  // characters before the caret inside this run of his text; a <br> stands for one newline
  let n=0; const w=document.createTreeWalker(host,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
  for(let x=w.nextNode();x;x=w.nextNode()){
    if(x===node){n+=x.nodeType===3?off:0;break;}
    if(x.nodeType===3) n+=x.length; else if(x.nodeName==='BR') n+=1;
  }
  return +host.dataset.o+n;
}
function ES_startEdit(day,offset){
  if(ES.editDay===day) return;
  ES_stopEdit(); ES_closeTip();
  const e=ES.essays.find(x=>x.day===day), art=document.getElementById('day-'+day), box=art&&art.querySelector('.es-text');
  if(!e||!box) return;
  ES.editDay=day; ES.editBefore=e.text||'';
  box.innerHTML=ES_editHTML(e);
  PARA_attach(box); box.spellcheck=false;
  box.setAttribute('role','textbox'); box.setAttribute('aria-multiline','true'); box.setAttribute('aria-label','Day '+day);
  art.classList.add('editing');
  box.focus({preventScroll:true});
  PARA_caret(box,offset==null?null:Math.max(0,Math.min(offset,norm(e.text).length)));
}
function ES_stopEdit(){
  const day=ES.editDay; if(day==null) return;
  ES.editDay=null;
  const e=ES.essays.find(x=>x.day===day), art=document.getElementById('day-'+day), box=art&&art.querySelector('.es-text');
  if(e) flushNow(e.date);
  // a past-day edit is one step for Cmd+Z
  if(e&&ES.editBefore!=null&&norm(e.text)!==norm(ES.editBefore)) record({essay:{day,date:e.date,before:ES.editBefore,after:e.text||''}});
  ES.editBefore=null;
  if(box){box.removeAttribute('contenteditable');['role','aria-multiline','aria-label'].forEach(a=>box.removeAttribute(a));}
  if(art) art.classList.remove('editing');
  if(ES.stale||!e||!String(e.text||'').trim()||!box||VIEW!=='essays') ES_render(); else ES_renderDay(e,box,art);
  ES_refreshPins(); IM_render(); renderHints();
}
ES_D.addEventListener('input',ev=>{
  const box=ev.target.closest&&ev.target.closest('.es-text'); if(!box||+box.dataset.day!==ES.editDay) return;
  const e=ES.essays.find(x=>x.day===ES.editDay); if(!e) return;
  // a corrected spot he has rewritten loses its mark (the correction drops when he leaves)
  box.querySelectorAll('.es-was').forEach(s=>s.classList.toggle('gone',s.textContent!==s.dataset.mine));
  scheduleSave(e.day,e.date,PARA_text(box));
});
ES_D.addEventListener('focusout',ev=>{
  const box=ev.target.closest&&ev.target.closest('.es-text'); if(!box||+box.dataset.day!==ES.editDay) return;
  setTimeout(()=>{if(ES.editDay===+box.dataset.day&&document.activeElement!==box)ES_stopEdit();},0);
});
ES_D.addEventListener('click',e=>{
  if(e.target.closest('#es-tip')) return;
  if(e.target.id==='es-more'){sfx('tap');ES.show+=14;ES_render();ES_refreshPins();return;}
  const box=e.target.closest('.es-text');
  if(box&&+box.dataset.day===ES.editDay) return;
  const c=e.clientX||e.clientY?ES_hit(e.clientX,e.clientY,ES_FINE?0:8):e.target.closest('.es-c[data-k]');
  if(c){
    e.stopPropagation();
    // a click on the words of the tip the hover opened pins it; on a pinned one it closes it
    if(ES.tip===c.dataset.k){if(!ES.pinned){ES.pinned=true;return;}ES_closeTip();return;}
    ES_openTip(c,true,e.clientX||null,e.clientY||null);
    return;
  }
  if(ES.tip) ES_closeTip();
});
ES_D.addEventListener('dblclick',e=>{
  const box=e.target.closest('.es-text'); if(!box||+box.dataset.day===ES.editDay) return;
  ES_startEdit(+box.dataset.day,ES_caretOffset(e,box));
});
ES_D.addEventListener('keydown',e=>{
  const box=e.target.closest('.es-text');
  if(box&&+box.dataset.day===ES.editDay){
    if(e.key==='Escape'||(e.key==='Enter'&&(e.metaKey||e.ctrlKey))){e.preventDefault();e.stopPropagation();box.blur();}
    return;
  }
  const c=e.target.closest('.es-c[data-k]');
  if(c&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(ES.tip===c.dataset.k)ES_closeTip();else ES_openTip(c,true,null,null,true);return;}
  if(e.target.classList.contains('es-text')&&e.key==='Enter'){e.preventDefault();ES_startEdit(+e.target.dataset.day,null);}
});
// a tap (or Enter) opens a mark too, and pins it; with a mouse, resting on it opens it (his rule, 2026-11-26).
// Escape closes it, and the keyboard goes back to the mark it came from
document.addEventListener('click',e=>{if(ES.tip&&!e.target.closest('#es-tip')&&!e.target.closest('#ess-days'))ES_closeTip();});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!ES.tip) return;
  const back=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#es-tip')&&ES.anchor&&ES.anchor.c;
  ES_closeTip();
  if(back&&back.isConnected) back.querySelector('.es-n')?.focus({preventScroll:true});
});
// the tip follows its words when the page reflows (a phone turning, the window resizing)
// (a phone's keyboard coming up for his try resizes the window: the tip stays, and follows)
addEventListener('resize',()=>{if(!ES.tip)return;if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#es-tip'))ES_place();else ES_closeTip();});
// his own text inline is off by default (the essay reads clean); the choice stays on this device
const ES_MINE=document.getElementById('mine');
function ES_showMine(on){ES_MINE.setAttribute('aria-checked',String(on));ES_D.classList.toggle('es-hide-mine',!on);}
ES_showMine(lsGet('show-mine')==='1');
// phones: To improve is folded above the diary; the disclosure opens it
document.getElementById('es-disc').onclick=function(){
  const side=this.closest('.es-side'), on=!side.classList.contains('open');
  side.classList.toggle('open',on);this.setAttribute('aria-expanded',String(on));sfx('tap');
};
// it rides along at the top while he scrolls (sticky, css), and only then gets a soft pill behind it
const ES_TOP=document.getElementById('es-top');
const ES_stuck=()=>{if(VIEW!=='essays')return;const t=parseFloat(getComputedStyle(ES_TOP).top)||0;ES_TOP.classList.toggle('stuck',ES_D.getBoundingClientRect().top<t-6);};
addEventListener('scroll',ES_stuck,{passive:true});BUS.on('view',v=>{if(v==='essays')setTimeout(ES_stuck,0);});
ES_MINE.onclick=()=>{ES_closeTip();const on=ES_MINE.getAttribute('aria-checked')!=='true';ES_showMine(on);lsSet('show-mine',on?'1':'0');sfx('tap');};

BUS.on('leave',()=>{ES_closeTip();ES_stopEdit();});
// on every visit: a day he finished on Today since gets its stamp (the render is a no-op when nothing changed)
BUS.on('view',v=>{if(v==='essays'){ES_render();ES_refreshPins();}});
BUS.on('essays',()=>{ES_render();ES_refreshPins();});
BUS.on('reviews',()=>{ES_render();ES_refreshPins();});
BUS.on('items',()=>ES_refreshPins());
