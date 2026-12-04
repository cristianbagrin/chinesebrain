/* ---------- the keeper (site/src/cbp/keeper.ts), behind plus.keeper. Owner: CBP-Q
   board/data keeper: {day, issues:[{k, line, more}], asks:[{w, why}], focus:{file, title, from, until} | null}
   - Today: one quiet line, only when something needs a look (or the check itself stopped running); a tap opens the
     details in the Settings window's shell (dialog.st), words he added and now knows get Remove / Keep there.
   - Next up: under the five words, "Focus" starts a focus sprint (a theme in his words and a length; Sonnet picks the
     words, code writes the sprint file); while one runs, its name and End. ---------- */
const KP={flags:()=>{try{return (JSON.parse(localStorage.getItem('cbp-flags')||'[]')||[]);}catch(e){return [];}},
  on:()=>KP.flags().includes('plus.keeper'), D:null, busy:false};
const KP_LINE=document.getElementById('keeper'), KP_FOCUS=document.getElementById('nu-focus');
const KP_tok=()=>{try{return localStorage.getItem('cb-token')||'';}catch(e){return '';}};
async function KP_api(path,body){
  const r=await fetch('/api/plus/'+path,body===undefined?{headers:{Authorization:'Bearer '+KP_tok()},cache:'no-store'}:{method:'POST',headers:{Authorization:'Bearer '+KP_tok(),'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok) throw Object.assign(new Error(j.error||'It didn’t come through.'),{code:j.code});
  return j;
}
const KP_x='<div class="st-head"><button type="button" class="st-x" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>';
// the Settings window's shell, as Next up's try-first sheet: × and a click outside close it, a sheet on a phone
function KP_sheet(html,label){
  const el=document.createElement('dialog'); el.className='st st-try kp-sheet'; el.setAttribute('aria-label',label);
  el.innerHTML=KP_x+`<div class="nt-box">${html}</div>`;
  document.body.append(el);
  const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shut=0;
  el.hide=()=>{if(!el.open||el.classList.contains('out'))return;el.classList.remove('on');el.classList.add('out');shut=setTimeout(()=>el.close(),still()?120:200);};
  el.addEventListener('close',()=>{clearTimeout(shut);el.remove();});
  el.addEventListener('cancel',e=>{e.preventDefault();el.hide();});
  el.addEventListener('click',e=>{
    if(e.target.closest('.st-x')) return el.hide();
    if(e.target===el){const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) el.hide();}
  });
  el.showModal(); requestAnimationFrame(()=>el.classList.add('on'));
  return el;
}

/* ---------- the health line ---------- */
function KP_issues(D){
  const k=D&&D.keeper; if(!k) return [];
  const out=[...(k.issues||[])];
  // the check watches the jobs; this watches the check
  if(k.day&&days(P(k.day),today())>1) out.unshift({k:'self',line:`The health check last ran ${fmtDate(k.day)}.`});
  return out;
}
function KP_render(D){
  KP.D=D;
  if(!KP_LINE||!KP_FOCUS) return;
  if(!KP.on()){KP_LINE.hidden=true;KP_FOCUS.hidden=true;return;}
  const list=KP_issues(D);
  KP_LINE.hidden=!list.length;
  KP_LINE.innerHTML=list.length?`<button type="button" class="kp-line"><i class="kp-dot" aria-hidden="true"></i><span>${esc(list.length===1?list[0].line:`${list.length} things need a look`)}</span></button>`:'';
  KP_renderFocus(D);
}
function KP_details(){
  const list=KP_issues(KP.D); if(!list.length) return;
  const asks=new Set(((KP.D.keeper||{}).asks||[]).map(a=>a.w));
  const row=x=>`<li class="kp-i"><p class="kp-l">${esc(x.line)}</p>${x.k==='proposal'?`<span class="kp-acts"><button type="button" class="btn-q" data-settle="proposal">Done</button></span>`:''}${(x.more||[]).length?`<ul class="kp-more">${x.more.map(m=>{
      const w=x.k==='ask'?m.split(':')[0]:'';
      return `<li>${x.k==='ask'&&asks.has(w)?`<span class="kp-w zh" lang="zh-Hant">${esc(w)}</span><span class="kp-why">${esc(m.slice(w.length+1).trim())}</span><span class="kp-acts"><button type="button" class="btn-q" data-drop="${esc(w)}">Remove</button><button type="button" class="btn-q" data-keep="${esc(w)}">Keep</button></span>`:zh(m)}</li>`;}).join('')}</ul>`:''}</li>`;
  const el=KP_sheet(`<p class="nt-k">Needs a look</p><ul class="kp-list">${list.map(row).join('')}</ul>`,'Needs a look');
  el.addEventListener('click',async e=>{
    const s=e.target.closest('[data-settle]');
    if(s&&!KP.busy){KP.busy=true;s.closest('li.kp-i').classList.add('kp-going');
      try{render(await KP_api('keeper/answer',{settle:s.dataset.settle}),'live');s.closest('li.kp-i').remove();if(!el.querySelector('.kp-i'))el.hide();}
      catch(err){s.closest('li.kp-i').classList.remove('kp-going');toast(err.message);}
      finally{KP.busy=false;}
      return;}
    const b=e.target.closest('[data-drop],[data-keep]'); if(!b||KP.busy) return;
    const w=b.dataset.drop||b.dataset.keep; KP.busy=true; b.closest('li').classList.add('kp-going');
    try{const D=await KP_api('keeper/answer',{w,drop:!!b.dataset.drop});render(D,'live');b.closest('li').remove();if(!el.querySelector('[data-drop]'))el.hide();}
    catch(err){b.closest('li').classList.remove('kp-going');toast(err.message);}
    finally{KP.busy=false;}
  });
}
KP_LINE&&KP_LINE.addEventListener('click',e=>{if(e.target.closest('.kp-line'))KP_details();});

/* ---------- focus sprints, under Next up ---------- */
const KP_LEN=[[7,'1 week'],[14,'2 weeks'],[30,'1 month']];
function KP_live(D){const f=D&&D.keeper&&D.keeper.focus;return f&&f.until>=K(today())?f:null;}
function KP_renderFocus(D){
  const f=KP_live(D);
  KP_FOCUS.hidden=false;
  KP_FOCUS.innerHTML=f
    ?`<div class="kp-on"><span class="kp-fn"><b>${esc(f.title)}</b><span class="kp-until">until ${esc(fmtDate(f.until))}</span></span><button type="button" class="btn-q" id="kp-end">End</button></div>`
    :`<button type="button" class="btn-q kp-start" id="kp-start"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/></svg>Focus</button>`;
}
KP_FOCUS&&KP_FOCUS.addEventListener('click',e=>{
  if(e.target.closest('#kp-start')) KP_start();
  else if(e.target.closest('#kp-end')) KP_end(e.target.closest('#kp-end'));
});
async function KP_end(b){
  if(KP.busy) return;
  if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='End it?';setTimeout(()=>{if(b.isConnected){b.dataset.sure='';b.textContent='End';}},3000);return;}
  KP.busy=true; b.disabled=true;
  try{render(await KP_api('focus/end',{}),'live');}catch(err){toast(err.message);b.disabled=false;}
  finally{KP.busy=false;}
}
function KP_start(){
  let len=14;
  const el=KP_sheet(`<label class="nt-k" for="kp-theme">Focus on</label>
    <input class="kp-in" id="kp-theme" type="text" maxlength="80" autocomplete="off" placeholder="food, at the doctor, TOCFL listening">
    <span class="st-o kp-len" role="radiogroup" aria-label="How long">${KP_LEN.map(([d,l])=>`<button type="button" role="radio" aria-checked="${d===len}" data-d="${d}">${l}</button>`).join('')}</span>
    <p class="kp-hold" hidden></p>
    <div class="nt-row"><button type="button" class="btn" id="kp-go">Start</button><span class="kp-msg" aria-live="polite"></span></div>`,'Focus');
  const inp=el.querySelector('#kp-theme'), go=el.querySelector('#kp-go'), msg=el.querySelector('.kp-msg');
  inp.focus();
  // a planned sprint this focus puts on hold, said once, plainly
  KP_api('focus').then(s=>{const h=s&&s.hold;if(h&&el.isConnected){const p=el.querySelector('.kp-hold');p.textContent=`${h.title} waits while this runs${h.until?` (it ends ${fmtDate(h.until)})`:''}.`;p.hidden=false;}}).catch(()=>{});
  el.querySelector('.kp-len').addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;len=+b.dataset.d;el.querySelectorAll('.kp-len button').forEach(x=>x.setAttribute('aria-checked',String(x===b)));});
  const start=async()=>{
    const theme=inp.value.trim();
    if(!theme){inp.focus();return;}
    if(KP.busy) return;
    KP.busy=true; go.disabled=true; inp.disabled=true; go.textContent='Picking words…'; msg.textContent='';
    try{render(await KP_api('focus',{theme,days:len}),'live');el.hide();sfx('tap');}
    catch(err){msg.textContent=err.message;go.textContent='Start';go.disabled=false;inp.disabled=false;inp.focus();}
    finally{KP.busy=false;}
  };
  go.addEventListener('click',start);
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();start();}});
}
BUS.on('data',D=>KP_render(D));
