/* ---------- the test (board/test). Owner: today agent
   The one boxed thing on Today: a gold-edged card with no name, the gold band on top. Pips, the prompt, his dictated
   answer; the model answer right after he answers, then Next; at the end the results as dots.
   Leaving the answer box (no button) resets only the clock: what he dictated stays (per question, in memory and the local
   draft), nothing saved is touched, and coming back starts that question's clock afresh. The answer box is contenteditable, not a textarea: Chinese
   Brain's hover reads text nodes, which a textarea doesn't have (the same reason as the writing sheet).
   Done after the last answer: the results flash as dots, then the card folds away and Today closes up under it. ---------- */
let TEST=null, DBH=null, SAMPLE, writes=0, chain=Promise.resolve();
const Q={view:null,t0:null,grading:{},heardShown:{},draft:{}};
const RES={pass:'Clean',partial:'Partial',fail:'Missed',none:'No evidence'};
const testOpen=()=>TEST&&Array.isArray(TEST.items)&&TEST.items.length&&!TEST.filed;
// a step is done once answered; a lesson (a leak taught before its drill items) once read
const QZ_lesson=s=>s.it.kind==='lesson'&&!s.retry;
const fin=s=>!!(s.a.answer||(QZ_lesson(s)&&s.it.seen));
function steps(){
  const out=[];
  if(!TEST) return out;
  const items=TEST.items||[];
  items.forEach((it,n)=>out.push({id:n+'',it,a:it,retry:false}));
  // a second try waits after the question its `after` names (a random later one, picked when it's made), so it never
  // follows its own question and gives it away; older ones without it sit right after their question
  items.forEach((it,n)=>{
    if(!it.retry) return;
    const at=Math.min(items.length-1,Math.max(n,Number.isInteger(it.retry.after)?it.retry.after:n));
    const k=out.findIndex(x=>!x.retry&&+x.id>at);
    out.splice(k<0?out.length:k,0,{id:n+'r',it,a:it.retry,retry:true});
  });
  return out;
}
// one pip per step: now (gold), still to do (ring), being checked (pulsing), or its result by color and shape
function glyph(s,cur){
  if(s===cur) return 'qp c';
  if(QZ_lesson(s)) return s.it.seen?'qp l':'qp o';
  if(!s.a.answer) return 'qp o';
  if(Q.grading[s.id]) return 'qp g';
  return {pass:'qp s',fail:'qp f',partial:'qp p'}[s.a.result]||'qp n';
}
function save(){
  if(!DBH||!TEST) return;
  const data={items:TEST.items,done:TEST.done||null};
  writes++;
  chain=chain.then(()=>DBH.doc('board/test').update(data)).catch(e=>console.error(e)).finally(()=>{writes--;});
}
async function sampler(){
  if(SAMPLE!==undefined) return SAMPLE;
  try{SAMPLE=await window.claude?.use?.('sample')||null;}catch(e){SAMPLE=null;}
  return SAMPLE;
}
// The grading prompt, picked on a gold set of 30 of his real answers (Dec 2: docs/improve-plan.md, lane B). The 10 pm
// job grades the answers the page couldn't with the same words (nightly.ts gradeOne): change both together.
// A second try is graded against its own situation only: the first item's model, check and line heard don't apply.
function gradePrompt(s){
  const it=s.it, a=s.a, r=s.retry, ask=(r?a.ask:it.ask)||'';
  const english=/english/i.test(ask), listen=!r&&it.kind==='listen', hear=!r&&it.hear, read=!r&&it.read;
  const tgt=listen?`understanding the exchange he heard (it is built around ${it.target}, which he doesn't have to say)`:it.target;
  return `You grade one answer in Chris's Taiwanese Chinese test. He is high A2, lives in Taipei, and answers by voice through speech-to-text.
Reply with only this JSON: {"result": "pass" | "partial" | "fail" | "none", "natural": string, "why": string, "followup": string}

The target: ${tgt}
The situation he answered: ${ask}${hear?`
The line he heard: ${it.hear}`:''}${read?`
The line he read: ${it.read}`:''}${it.overlay&&!r?`
The text in front of him (real text, the part to read): ${overlayText(it)}`:''}${it.img&&!r?`
${s.photo?'The attached photo is exactly what he is looking at: grade anything he describes against it.':'He is looking at a photo: '+(it.alt||'')}`:''}
${r?'This is a second try in a new situation: grade it against this situation only.':`What a clean answer shows: ${it.check}
A model answer: ${it.model}`}
His answer: ${a.answer}

The result is about the target, nothing else:
- pass: the target is right and he did what the situation asked.
- partial: he has the target but not all of it: right in one half and missing in the other, the right word in a slightly wrong spot (卻 before the subject), a part the situation explicitly asks for (a second question, "then…", both halves) missing.
- fail: the target itself is wrong every time he uses it (wrong word order, wrong meaning, broken into pieces), or he didn't do what was asked: a question where a statement was asked, English where Chinese was asked.
- Another correct way to use the target (份 for a portion where the check expects 碗) is not a miss.
- none: no evidence either way: he said it another way (a synonym or paraphrase, even a natural one), or used it where he couldn't go wrong. This holds even if the check above calls a synonym a fail.
- Details outside the target never lower the result: 你 for 您, a different but fine word for a side detail, a setup detail he left out, a small slip elsewhere. Those go in why, if they matter.${listen?`
- A listening drill: what counts is whether he understood what was really said (often in other words than the question uses). Going by an echoed word but getting the meaning wrong is a fail. Clumsy Chinese that shows he understood is a pass, whatever words he picks; a side detail misheard while the main points are right is a partial; an answer in English that shows he understood is a partial.`:hear?`
- He heard the line: pass means his reply shows he understood "${it.target}" in it. Repeating the word back without showing what it means is none.`:''}${read?`
- A reading item: pass means his English shows he understood "${it.target}" in the line; getting it wrong is a fail.`:''}
- Speech-to-text picks characters by sound: grade what he said, not the characters (在/再, 的/得, 他/她, 八哥 for 八個, 包包 for 寶寶, 不一件 for 不建議). Read it aloud in your head (回答 huídá can hide 會打 huì dǎ); when a slip hides what he meant, grade what he meant and start why with "Likely meant …".
- No real attempt (he says he can't see or hear it, or answers something else entirely): none.

natural: ${english?'the situation asks for English, so a plain-English version of what the line says. English only.':`his own sentence, fixed. Start from his words and change only what is wrong or clearly unnatural in Taiwan; keep his order, his words and his tone where they work (想到就運動 stays; casual stays casual). Never keep a mistake, never change what he meant or who does what, never add a sentence, reason or detail he didn't say (fixing a number he got wrong is fine). 你 to friends, coworkers and anyone his age; 您 only to elders and in service. Taiwan usage (禮拜, 台, 計畫, 傳訊息, 很 + adjective). Use words from his answer, the situation or the model, or plain everyday words; never a rarer word he didn't reach for. One or two short sentences, Traditional characters, Chinese punctuation (，。？！), never , . ? !
If he made no real attempt, natural is the model answer.`}
why: at most two short plain-English sentences (about 30 words), friendly, never blaming. Say the one thing to fix first, with the frame to use (要先 + verb, 兩碗 + noun); then, if there is room, one more slip that matters: above all one of his known leaks (English word order: who you do it with and when go before the verb, how long goes after it; 先/跟 after 要/會/想; measure words for dishes; 又 vs 再; dropping half the ask). No grammar terms, no label before the point. Empty for a clean pass with nothing worth saying.
followup: ${r?'always ""':`only when result is none: a new everyday situation in English where the target is the only natural answer, never naming the target or a synonym of it.${read?` The target is read here, not said: the followup holds a new short written line in characters with the target in it (a sign, a message), then "Tell me in English what it says".`:''} Otherwise ""`}.

Examples of the calls (other items, not this one):
- Target 心意. Situation: tell her it's only a small token and ask her to please take it. He: 這只是小心意 → partial (心意 right, the asking half missing). natural: 阿姨，這只是一點小心意，請您收下。 why: 心意 is right. Then ask her to take it: 請您收下.
- Target 關節. Situation: tell 伯母 which part of 阿嬤 hurts and when. He: 您的膝蓋哪裡會痛啊？ → fail (a question where he had to tell). why: Tell her, don't ask: 阿嬤膝蓋的關節早上會痛.
- Target 受傷. Situation: say she hurt her leg dancing last night. He: 她昨天晚上把她的腿弄傷了。 → none (弄傷 is a fine way to say it, so no evidence on 受傷). natural: 她昨天晚上把腿弄傷了。 why: 弄傷 works. With 受傷 it's 腿受傷了.
- Target 效果. Situation: ask 阿嬤 whether she has seen any difference from the walking. He: 膝蓋還是會痛，但是你有看到什麼效果嗎？ → pass (效果 right; 你 for 您 is a side note). why: To 阿嬤, say 您.

Reply with the JSON only.`;
}
// the answer's JSON: the last {...} that reads as one (a model that corrects itself writes two)
function QZ_json(t){
  const m=String(t||'').match(/\{[^{}]*\}/g)||[];
  for(let i=m.length-1;i>=0;i--){try{const o=JSON.parse(m[i]);if(o&&o.result)return o;}catch(e){}}
  return null;
}
// Chinese punctuation in a Chinese line, by code: , ? ! ; : and a sentence-ending . become ， ？ ！ ； ： 。
function QZ_punct(t){
  t=String(t||'');
  if(!QZ_zh(t)) return t;
  return t.replace(/\s*,\s*/g,'，').replace(/\s*\?\s*/g,'？').replace(/\s*!\s*/g,'！').replace(/\s*;\s*/g,'；').replace(/([㐀-鿿])\s*:\s*/g,'$1：').replace(/\.(?=\s|$|[㐀-鿿])\s*/g,'。');
}
// the words he knows (K and L, the card kit) and the site's lexicon, to catch a fix that hands him a word he never
// learned (想多練一點模擬考): the lexicon is the one the pinyin uses, kept offline by sw.js
let QZ_kl=null;
function QZ_known(){
  return QZ_kl||(QZ_kl=Promise.all([
    (typeof CD!=='undefined'&&CD.kit)?CD.kit:DBH.doc('board/cardkit').get().then(s=>s.exists?s.data():null),
    fetch('/plus/pinyin.txt?v=1').then(r=>r.ok?r.text():''),
  ]).then(([kit,lex])=>{
    const words=new Set((String(kit&&kit.known||'')+' '+String(kit&&kit.learning||'')).split(/\s+/).filter(Boolean)), L=new Map();
    for(const l of lex.split('\n')){const p=l.split('\t');if(p.length>=3&&[...p[0]].length>1)L.set(p[0],+p[2]||0);}
    if(!words.size||!L.size) throw new Error('no word list');
    return {words,lex:L,chars:new Set([...words].flatMap(w=>[...w]))};
  }).catch(e=>{QZ_kl=null;throw e;}));
}
// a line split into words, the most likely split by how common each word is (as pinyin.ts segment)
function QZ_words(L,t){
  return (String(t||'').match(/[㐀-鿿]+/g)||[]).flatMap(run=>{
    const c=[...run], n=c.length, best=new Array(n+1).fill(-Infinity), back=new Array(n+1).fill(0); best[0]=0;
    for(let i=0;i<n;i++){if(best[i]===-Infinity)continue;for(let k=1;k<=8&&i+k<=n;k++){const w=c.slice(i,i+k).join('');if(k>1&&!L.has(w))continue;const z=k>1?L.get(w):0,v=best[i]+(k>1?(z>0?z/10-9:-8.6):-10);if(v>best[i+k]){best[i+k]=v;back[i+k]=i;}}}
    const out=[]; for(let j=n;j>0;j=back[j]) out.push(c.slice(back[j],j).join('')); return out.reverse();
  });
}
// the words of a fix he doesn't know and didn't meet in this item: not K or L, and holding a character none of his
// K or L words has (the list misses everyday words like 同事, not their characters; as engine.ts modelNewWords)
async function QZ_new(s,nat){
  if(!QZ_zh(nat)) return [];
  const k=await QZ_known(), it=s.it, seen=[it.target,s.a.answer,s.a.ask,it.ask,it.hear,it.read,it.model,it.check,overlayText(it)].join(' ');
  return [...new Set(QZ_words(k.lex,nat).filter(w=>[...w].length>1&&k.lex.has(w)&&!k.words.has(w)&&!seen.includes(w)&&[...w].some(c=>!k.chars.has(c))))];
}
async function grade(s){
  const sm=await sampler();
  if(!sm){renderQuiz();return;}
  Q.grading[s.id]=true; renderQuiz();
  try{
    const opts={modelTier:'default',model:`claude-${LAB.get('grade-model')||'sonnet'}-5-5`}; // Settings › AI › Tests graded by
    // a photo item: Claude sees the same photo, where this view can send images
    if(s.it.img&&!s.retry){try{const lim=await sm.limits();if(lim&&lim.images){const r=await fetch(s.it.img);if(r.ok){opts.images=[await r.blob()];s.photo=true;}}}catch(e){}}
    const p=gradePrompt(s);
    let out=QZ_json((await sm(p,opts)).text);
    // a fix may only use words he knows (K or L), his own, or the item's: else asked once more
    const extra=out?await QZ_new(s,out.natural).catch(()=>[]):[];
    if(extra.length){
      const again=QZ_json((await sm([{role:'user',content:p},{role:'assistant',content:JSON.stringify(out)},{role:'user',content:`Your natural uses ${extra.join(', ')}, which he hasn't learned. Write it again with his own words or words he already knows; keep the result. The JSON only.`}],opts).catch(()=>({text:''}))).text);
      if(again&&again.natural&&(await QZ_new(s,again.natural).catch(()=>extra)).length<extra.length) out={...out,natural:again.natural,why:again.why??out.why};
    }
    const r=String(out&&out.result||'').toLowerCase();
    if(RES[r]){
      s.a.result=r; s.a.natural=QZ_punct(out.natural||''); s.a.why=String(out.why||'');
      sfx(r==='none'?'tap':r);
      if(r==='none'&&!s.retry&&out.followup&&!s.it.retry){
        const L=TEST.items.length, n=+s.id, nx=TEST.items.findIndex((x,i)=>i>n&&!x.answer&&x.kind!=='lesson');
        const after=nx<0?L-1:nx+Math.floor(Math.random()*(L-nx));
        s.it.retry={ask:String(out.followup),after,answer:null,secs:null,result:null,natural:null,why:null};
      }
      if(steps().every(fin)) TEST.done=TEST.done||K(today()); else TEST.done=null;
      save();
    } else s.a.later=true;
  }catch(e){
    if(e&&e.code==='not_granted') SAMPLE=null;
    s.a.later=true;
  }finally{delete Q.grading[s.id];renderQuiz();}
}
let QZ_keys=()=>{};
// the Azure recording when the item has one; the browser's voice if it is missing or will not play (both through SOUND,
// kit/sound.ts: one voice at a time). onEnd runs once it has finished playing
async function play(it,rate,onEnd){
  if(it.audio&&await SOUND.play(it.audio,{rate,onEnd})) return true;
  return SOUND.speak(String(it.hear||'').replace(/^[mfg]\s*[:：]\s*/gm,''),{rate,onEnd});
}
const SPEAKER='<svg width="16" height="16" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 5h2.5L8 2.2v9.6L4.5 9H2z" fill="currentColor"/><path d="M10 4.5a3.2 3.2 0 0 1 0 5M11.6 3a5.4 5.4 0 0 1 0 8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
// a monthly-test scene: the photo, and any real text laid over it (or a newspaper on its own)
function sceneHTML(it){
  const o=it.overlay||null;
  const txt=o?`${o.title?`<b>${esc(o.title)}</b>`:''}${esc(o.text||'')}${o.sig?`\n${esc(o.sig)}`:''}`:'';
  if(o&&o.kind==='paper') return `<div class="qpaper" lang="zh-Hant">${o.mast?`<small>${esc(o.mast)}</small>`:''}<b>${esc(o.title||'')}</b>${o.text?`<span>${esc(o.text)}</span>`:''}</div>`;
  if(!it.img) return '';
  return `<div class="qscene"><img src="${esc(it.img)}" alt="${esc(it.alt||'')}">${o?`<div class="${o.kind==='menu'?'qmenu':'qnotice'}" lang="zh-Hant">${txt}</div>`:''}</div>`;
}
// an exchange "f: …\nm: …" shown as lines, without the voice letters
const heardHTML=t=>String(t||'').split('\n').filter(l=>l.trim()).map(l=>zh(l.replace(/^[mfg]\s*[:：]\s*/,''))).join('<br>');
const overlayText=it=>it.overlay?[it.overlay.title,it.overlay.text,it.overlay.sig].filter(Boolean).join(' '):'';
const CHEV='<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// mostly Chinese: at least 60% of the non-space characters
const QZ_zh=s=>{const t=String(s||'').replace(/\s/g,'');return t.length&&(t.match(/[㐀-鿿]/g)||[]).length/t.length>=.6;};
// the natural version with what differs from his answer underlined; only when both are Chinese and still close
// (an English gloss, or a different sentence altogether, is just shown)
function QZ_nat(you,nat){
  if(!QZ_zh(you)||!QZ_zh(nat)) return zh(nat);
  const segs=diffSegs(you,nat), n=[...nat].length, kept=segs.filter(x=>!x[1]).reduce((m,x)=>m+[...x[0]].length,0);
  if(kept/n<.5) return zh(nat);
  return segs.map(([s,ch])=>ch?`<u>${zh(s)}</u>`:zh(s)).join('');
}
function verdictHTML(s){
  const a=s.a, it=s.it;
  // the dot says pass / partial / missed / checking; words only where a dot can't (no evidence, graded later)
  const st=Q.grading[s.id]?['wait','qp g','Checking','']
    :a.result?[a.result,glyph(s,null),RES[a.result],a.result==='none'?'No evidence':'']
    :['later','qp n','Graded later','Graded in your next session'];
  const nat=a.natural||it.model;
  // Order it: a clean order is his own sentence, so it isn't shown twice
  const mine=!(it.kind==='order'&&a.result==='pass');
  // a retest this clean pass retires: its name, struck through (plus.play)
  const beat=PLAY()&&it.beat&&!s.retry&&a.result==='pass'&&!Q.grading[s.id];
  return `<div class="q-verdict" aria-live="polite">
    <p class="q-res ${st[0]}"><i class="${st[1]}" role="img" aria-label="${st[2]}"></i>${st[3]?`<span>${st[3]}</span>`:''}${beat?`<s class="q-beat">${zh(it.target)}</s>`:''}</p>
    <p class="q-nat">${QZ_nat(a.answer,nat)}</p>
    ${mine?`<p class="q-you q-mine"><span class="q-k">You</span><span>${zh(a.answer)}</span></p>`:''}
    ${it.hear&&!s.retry?`<p class="q-you"><span class="q-k">Heard</span><span>${heardHTML(it.hear)}</span></p>`:''}
    ${it.read&&!s.retry?`<p class="q-you"><span class="q-k">Read</span><span>${zh(it.read)}</span></p>`:''}
    ${it.choices&&!s.retry?`<ol class="q-choices done">${it.choices.map((c,i)=>`<li class="${i===it.key?'right':''}${c===a.answer&&i!==it.key?' wrong':''}">${zh(c)}</li>`).join('')}</ol>`:''}
    ${a.why?`<p class="q-why">${zh(a.why)}</p>`:''}</div>`;
}
// the unsent timing goes, never his typing (the next focus, Listen or keystroke starts a fresh clock)
const QZ_dk=id=>'qd:'+(TEST&&TEST.id)+':'+id;
function QZ_cancel(clock){
  clearTimeout(Q.timer); clearTimeout(Q.heard); Q.t0=null;
  clock.classList.remove('run','late'); clock.querySelector('i').style.animationDelay='';
}
// plus.play (Order it, the clean run, a leak beaten): the switch as this device last read it (plus.js keeps it)
const PLAY=()=>{try{return (JSON.parse(localStorage.getItem('cbp-flags')||'[]')||[]).includes('plus.play');}catch(e){return false;}};
// the clean run: three or more clean answers in a row are threaded together, pip to pip (no number, nothing to read);
// the thread draws in once, the moment a run reaches three
const RUN=3;
function QZ_run(S){
  const out={};
  if(!PLAY()) return out;
  let run=[];
  const close=()=>{if(run.length>=RUN)run.forEach((s,k)=>{if(k)out[s.id]=1;});run=[];};
  for(const s of S){if(s.a.answer&&s.a.result==='pass'&&!Q.grading[s.id])run.push(s);else close();}
  close();
  return out;
}
Q.joined=new Set();
// one pip per step, the same markup everywhere
const QZ_pips=(S,on)=>{
  const j=QZ_run(S);
  const html=S.map(s=>{
    if(!j[s.id]) return `<i class="${glyph(s,on)}"></i>`;
    const fresh=!Q.joined.has(s.id); Q.joined.add(s.id);
    return `<i class="${glyph(s,on)} j${fresh&&Q.joinedReady?' jn':''}"></i>`;
  }).join('');
  Q.joinedReady=true;
  return html;
};
/* ---------- Order it: a sentence's tiles, dealt shuffled (it.deal, set by code). A tap puts a tile at the end of his
   line, a tap on the line takes it back; the tray keeps each tile's place, so nothing jumps under the finger. Keys: the
   tiles are buttons (Tab, Enter), ←/→ move between them, Backspace takes the last one back. The last tile in grades
   it by code against every order that counts (it.accept); the right order shows after. ---------- */
function QZ_order(el,cur,top){
  const it=cur.it, id=cur.id, tiles=(Array.isArray(it.tiles)?it.tiles:[]).map(String), n=tiles.length;
  const deal=Array.isArray(it.deal)&&it.deal.length===n&&new Set(it.deal).size===n?it.deal:tiles.map((_,i)=>i);
  let placed=Q.draft[id];
  if(!Array.isArray(placed)){try{placed=JSON.parse(lsGet(QZ_dk(id))||'[]');}catch(e){placed=[];}}
  placed=[...new Set((Array.isArray(placed)?placed:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<n))];
  const keep=()=>{Q.draft[id]=placed.slice();lsSet(QZ_dk(id),JSON.stringify(placed));};
  el.innerHTML=top('')+`<div class="q-body q-order">
    ${it.ask?`<p class="q-ask">${zh(it.ask)}</p>`:''}
    <div class="q-line" id="q-ans-${id}" role="group" aria-label="Your sentence" lang="zh-Hant"></div>
    <div class="q-tray" role="group" aria-label="Tiles" lang="zh-Hant"></div>
    <div class="q-clock" id="q-clock"><i></i></div></div>`;
  const line=el.querySelector('.q-line'), tray=el.querySelector('.q-tray'), clock=document.getElementById('q-clock');
  clock.querySelector('i').style.animationDuration=(+it.clock||20)+'s';
  clock.querySelector('i').addEventListener('animationend',()=>clock.classList.add('late'));
  // the clock: a reading allowance for the English, then it runs
  const arm=()=>{const e=(Date.now()-Q.t0)/1000;clearTimeout(Q.timer);
    if(e>=0){clock.querySelector('i').style.animationDelay=-e+'s';clock.classList.add('run');}
    else Q.timer=setTimeout(()=>clock.classList.add('run'),-e*1000);};
  if(!Q.t0){const wn=String(it.ask||'').split(/\s+/).filter(Boolean).length;Q.t0=Date.now()+Math.min(8000,1500+wn*220);}
  arm();
  const tile=(i,where)=>`<button type="button" class="q-tile" data-i="${i}" data-w="${where}">${zh(tiles[i])}</button>`;
  // a tile flies from where it was to where it lands (FLIP), so the eye follows it
  const fly=(i,from)=>{
    if(!from||REDUCED()) return;
    const to=el.querySelector(`.q-tile[data-i="${i}"]:not([disabled])`); if(!to||!to.animate) return;
    const r=to.getBoundingClientRect();
    to.animate([{transform:`translate(${from.left-r.left}px,${from.top-r.top}px)`},{transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'});
  };
  const paint=(moved,from,focusAt)=>{
    line.innerHTML=placed.map(i=>tile(i,'line')).join('');
    line.classList.toggle('empty',!placed.length);
    tray.innerHTML=deal.map(i=>placed.includes(i)?`<span class="q-tile q-ghost" aria-hidden="true">${zh(tiles[i])}</span>`:tile(i,'tray')).join('');
    if(moved!=null) fly(moved,from);
    if(RUBY.shown()){RUBY.on(line);RUBY.on(tray);}
    if(focusAt){const b=focusAt();if(b)b.focus({preventScroll:true});}
  };
  const done=()=>{
    const s=steps().find(x=>x.id===id); if(!s||s.a.answer) return;
    const seq=placed.map(i=>tiles[i]), key=seq.join('\u0001');
    const ok=(Array.isArray(it.accept)&&it.accept.length?it.accept:[tiles]).some(a=>Array.isArray(a)&&a.map(String).join('\u0001')===key);
    const end=/[？！]$/.exec(String(it.model||''))?.[0]||'。';
    s.a.answer=seq.join(''); s.a.order=placed.slice(); s.a.secs=Q.t0?Math.max(1,Math.round((Date.now()-Q.t0)/1000)):null; s.a.at=K(today());
    s.a.result=ok?'pass':'fail'; s.a.natural=ok?seq.join('')+end:String(it.model||tiles.join('')+end); s.a.why=ok?'':String(it.explain||'');
    delete Q.draft[id]; lsSet(QZ_dk(id),'');
    const all=steps().every(fin); if(all) TEST.done=K(today());
    document.removeEventListener('keydown',QZ_keys);
    line.classList.add(ok?'ok':'no'); sfx(s.a.result);
    save();
    // a breath on the finished line, then the verdict
    setTimeout(()=>{if(steps().find(x=>x.id===id)){Q.view=id;renderQuiz();if(all&&once('test:'+TEST.id))celebrate('test');}},REDUCED()?0:420);
  };
  const place=b=>{
    const i=+b.dataset.i, from=b.getBoundingClientRect(), inTray=b.dataset.w==='tray';
    if(line.classList.contains('ok')||line.classList.contains('no')) return;
    sfx('tap');
    if(inTray){
      placed.push(i); keep();
      const k=deal.indexOf(i);
      // the keyboard stays in the tray, on the next tile still in it
      paint(i,from,()=>{const rest=[...tray.querySelectorAll('button.q-tile')];return rest.find(x=>deal.indexOf(+x.dataset.i)>k)||rest[rest.length-1];});
      if(placed.length===n) done();
    } else {
      placed=placed.filter(x=>x!==i); keep();
      paint(i,from,()=>tray.querySelector(`.q-tile[data-i="${i}"]`));
    }
  };
  el.querySelector('.q-order').addEventListener('click',e=>{const b=e.target.closest('button.q-tile');if(b&&el.contains(b))place(b);});
  // the line is as tall as it will be with every tile in it, so the tray never moves down under the finger
  Q.fit=()=>{
    if(!line.isConnected){Q.fit=null;return;}
    const was=line.innerHTML; line.style.minHeight=''; line.style.visibility='hidden';
    line.innerHTML=tiles.map((_,i)=>tile(i,'line')).join('');
    const h=line.offsetHeight; line.innerHTML=was; line.style.visibility=''; line.style.minHeight=h+'px';
  };
  Q.fit();
  paint(null,null,Q.auto?()=>tray.querySelector('button.q-tile'):null);
  Q.auto=false;
  document.removeEventListener('keydown',QZ_keys);
  QZ_keys=e=>{
    if(!line.isConnected){document.removeEventListener('keydown',QZ_keys);return;}
    if(VIEW!=='today'||/INPUT|TEXTAREA/.test(document.activeElement?.tagName||'')||document.activeElement?.isContentEditable) return;
    if(KEYS.is(e,'test.back')&&placed.length){
      e.preventDefault();
      const b=line.querySelector(`.q-tile[data-i="${placed[placed.length-1]}"]`); if(b) place(b);
    } else if(KEYS.is(e,'test.left')||KEYS.is(e,'test.right')){
      const a=document.activeElement, row=a&&a.closest&&(a.closest('.q-line')||a.closest('.q-tray'));
      const list=[...(row&&el.contains(row)?row:tray).querySelectorAll('button.q-tile')]; if(!list.length) return;
      e.preventDefault();
      const k=list.indexOf(a), d=KEYS.is(e,'test.left')?-1:1;
      list[k<0?0:(k+d+list.length)%list.length].focus();
    }
  };
  document.addEventListener('keydown',QZ_keys);
  // a drag across the line is optional: a tile dropped on the line goes in at that spot
  QZ_drag(el,line,tray,()=>placed,p=>{placed=p;keep();paint();if(placed.length===n)done();});
}
addEventListener('resize',()=>{if(Q.fit)Q.fit();});
// drag a tile (mouse or finger) into the line, at the spot it is dropped; a plain tap stays a tap
function QZ_drag(el,line,tray,get,set){
  // the listeners sit on this item's body (drawn afresh for each item), never on the card that outlives it
  let d=null; const body=el.querySelector('.q-order');
  body.addEventListener('pointerdown',e=>{
    const b=e.target.closest('button.q-tile'); if(!b||e.button) return;
    d={b,i:+b.dataset.i,x:e.clientX,y:e.clientY,on:false,ghost:null,id:e.pointerId};
  });
  body.addEventListener('pointermove',e=>{
    if(!d||e.pointerId!==d.id) return;
    if(!d.on){
      if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<8) return;
      d.on=true; d.b.classList.add('q-lift');
      const r=d.b.getBoundingClientRect(); d.dx=d.x-r.left; d.dy=d.y-r.top;
      d.ghost=d.b.cloneNode(true); d.ghost.classList.add('q-drag'); d.ghost.style.width=r.width+'px';
      document.body.appendChild(d.ghost);
      try{d.b.setPointerCapture(e.pointerId);}catch(x){}
    }
    d.ghost.style.transform=`translate(${e.clientX-d.dx}px,${e.clientY-d.dy}px)`;
    const r=line.getBoundingClientRect(), over=e.clientY>r.top-24&&e.clientY<r.bottom+24;
    line.classList.toggle('over',over);
  });
  const end=e=>{
    if(!d||e.pointerId!==d.id) return;
    const was=d; d=null;
    if(!was.on) return;
    was.ghost.remove(); line.classList.remove('over'); was.b.classList.remove('q-lift');
    // the click that follows a drag is not a tap
    const stop=x=>{x.stopPropagation();x.preventDefault();};
    body.addEventListener('click',stop,{capture:true,once:true}); setTimeout(()=>body.removeEventListener('click',stop,{capture:true}),0);
    if(line.classList.contains('ok')||line.classList.contains('no')) return;
    const r=line.getBoundingClientRect();
    if(e.type==='pointerup'&&e.clientY>r.top-24&&e.clientY<r.bottom+24){
      // in at the spot: before the first tile on the line that sits right of (or below) the finger
      const rest=get().filter(x=>x!==was.i), ts=[...line.querySelectorAll('button.q-tile')].filter(t=>+t.dataset.i!==was.i);
      const k=ts.findIndex(t=>{const q=t.getBoundingClientRect();return e.clientY<q.bottom&&(e.clientY<q.top||e.clientX<q.left+q.width/2);});
      rest.splice(k<0?rest.length:k,0,was.i); sfx('tap'); set(rest);
    } else if(was.b.dataset.w==='line'){sfx('tap');set(get().filter(x=>x!==was.i));}
  };
  body.addEventListener('pointerup',end); body.addEventListener('pointercancel',end);
}
// the verdict's moments, once each: a retest beaten (its name struck through, a small burst from it)
function QZ_moments(el,view){
  const b=el.querySelector('.q-beat');
  if(!b||!once('beat:'+TEST.id+':'+view.id)) return;
  b.classList.add('now');
  setTimeout(()=>{if(!b.isConnected)return;const r=b.getBoundingClientRect();sfx('stamp');try{celebrate('crossoff',{x:r.left+r.width/2,y:r.top+r.height/2});}catch(e){}},REDUCED()?0:380);
}
function renderQuiz(){
  const el=document.getElementById('quiz');
  dots();
  if(!testOpen()){clearTimeout(Q.timer);clearTimeout(Q.heard);el.classList.remove('q-fin');el.hidden=true;el.innerHTML='';return;}
  el.hidden=false;
  const S=steps(), cur=S.find(s=>!fin(s));
  const view=Q.view!=null?S.find(s=>s.id===Q.view):null;
  // he is already typing in this very question (a grade or a save echo landed while he writes): only the pips change,
  // so the box keeps its text, focus and caret, and the clock keeps running
  if(!view&&cur){
    const key=cur.id+'|'+(cur.retry?cur.a.ask:cur.it.ask)+'|'+(cur.it.read||'')+'|'+(cur.it.hear||'');
    const box=document.getElementById('q-ans-'+cur.id), pips=el.querySelector('.q-pips');
    if(box&&pips&&el.contains(box)&&el.dataset.qkey===key){
      pips.innerHTML=QZ_pips(S,cur);
      pips.setAttribute('aria-label',`${S.filter(fin).length} of ${S.length} answered`);
      return;
    }
    el.dataset.qkey=key;
  } else delete el.dataset.qkey;
  clearTimeout(Q.timer); clearTimeout(Q.heard);
  if(view||cur) el.classList.remove('q-fin');
  const top=lab=>`<div class="q-top"><span class="q-pips" role="img" aria-label="${S.filter(fin).length} of ${S.length} answered">${QZ_pips(S,view?null:cur)}</span>${lab?`<span class="q-lab">${esc(lab)}</span>`:''}</div>`;
  if(view){
    // just answered: the model answer now, the grade when it lands
    const last=!S.find(s=>!fin(s));
    el.innerHTML=top(view.retry?'One more try':'')+`<div class="q-body">${verdictHTML(view)}
      <div class="q-row"><button class="btn" id="q-next" type="button">${last?'Done':'Next'}</button></div></div>`;
    const next=()=>{clearTimeout(Q.flow);sfx('tap');Q.view=null;Q.t0=null;Q.auto=!last;Q.sum=false;Q.fin=last;renderQuiz();};
    document.getElementById('q-next').onclick=next;
    QZ_moments(el,view);
    // Order it, clean: on to the next one by itself (a quick round), unless it was the last
    clearTimeout(Q.flow);
    if(view.it.kind==='order'&&view.a.result==='pass'&&!last){const id=view.id;Q.flow=setTimeout(()=>{if(Q.view===id&&document.getElementById('q-next'))next();},1300);}
    return;
  }
  if(cur&&QZ_lesson(cur)){
    // a leak taught before its drill items: the rule, why English pulls the other way, his own misses put right
    const it=cur.it, pairs=(Array.isArray(it.pairs)?it.pairs:[]).filter(p=>Array.isArray(p)&&p.length===2);
    el.innerHTML=top(it.label||'')+`<div class="q-body q-lesson">
      ${it.rule?`<p class="q-rule">${zh(it.rule)}</p>`:''}
      ${it.pull?`<p class="q-pull">${zh(it.pull)}</p>`:''}
      ${pairs.length?`<ul class="q-pairs" lang="zh-Hant">${pairs.map(([w,r])=>`<li><s>${esc(w)}</s><span>${esc(r)}</span></li>`).join('')}</ul>`:''}
      <div class="q-row"><button class="btn" id="q-go" type="button">Next</button></div></div>`;
    document.getElementById('q-go').onclick=()=>{
      sfx('tap'); it.seen=K(today());
      if(steps().every(fin)) TEST.done=K(today());
      save(); Q.t0=null; Q.auto=true; renderQuiz();
    };
    return;
  }
  if(cur&&cur.it.kind==='order'&&!cur.retry){QZ_order(el,cur,top);return;}
  if(cur){
    const curId=cur.id, it=cur.it, hear=it.hear&&!cur.retry, ask=cur.retry?cur.a.ask:it.ask;
    el.innerHTML=top(cur.retry?'One more try':'')+`<div class="q-body">
      ${!cur.retry?sceneHTML(it):''}
      ${ask?`<p class="q-ask">${zh(ask)}</p>`:''}
      ${it.read&&!cur.retry?`<p class="q-read" lang="zh-Hant">${esc(it.read)}</p>`:''}
      ${hear?`<div class="q-row"><button class="btn-q q-listen" id="q-listen" type="button">${SPEAKER}Listen</button>${it.audio?'<button class="btn-q q-listen" id="q-slow" type="button">0.8×</button>':''}<span class="q-heard" id="q-heard" hidden></span></div>`:''}
      ${it.choices&&!cur.retry?`<ol class="q-choices" id="q-ch">${it.choices.map((c,i)=>`<li><button type="button" class="q-ch" data-i="${i}"><b>${'ABCD'[i]}</b>${zh(c)}</button></li>`).join('')}</ol>`:''}
      <div class="q-ans"${it.choices&&!cur.retry?' hidden':''}><div class="q-in" id="q-ans-${cur.id}" role="textbox" aria-multiline="true" data-ph="Dictate your answer" aria-label="Your answer" lang="zh-Hant" spellcheck="false"></div>
      <div class="q-clock" id="q-clock"><i></i></div></div>
      <div class="q-row"><button class="btn" id="q-check" type="button" disabled>Check</button></div></div>`;
    const ta=editable(document.getElementById('q-ans-'+cur.id)), btn=document.getElementById('q-check'), clock=document.getElementById('q-clock');
    {const d=Q.draft[curId]||lsGet(QZ_dk(curId))||''; if(d){setText(ta,d);btn.disabled=false;}}
    if(it.secs&&!cur.retry) clock.querySelector('i').style.animationDuration=(+it.secs)+'s';
    // t0 may sit in the future: the reading allowance comes first, then the 20 s clock runs
    const arm=()=>{const e=(Date.now()-Q.t0)/1000;clearTimeout(Q.timer);
      if(e>=0){clock.querySelector('i').style.animationDelay=-e+'s';clock.classList.add('run');}
      else Q.timer=setTimeout(()=>clock.classList.add('run'),-e*1000);};
    const start=()=>{if(!Q.t0){Q.t0=Date.now();arm();}};
    clock.querySelector('i').addEventListener('animationend',()=>clock.classList.add('late'));
    if(hear){
      // the clock starts once he has heard it all (or begins answering), not when he presses Listen;
      // in case the browser never says it finished, it starts on its own after a generous wait
      const say=async r=>{
        clearTimeout(Q.heard);
        if(await play(it,r,()=>{clearTimeout(Q.heard);start();})){if(!Q.t0)Q.heard=setTimeout(start,20000);return;}
        const h=document.getElementById('q-heard');h.hidden=false;h.innerHTML=heardHTML(it.hear);
        if(!Q.t0){Q.t0=Date.now()+Math.min(25000,Math.max(3000,2500+(it.hear.match(/[㐀-鿿]/g)||[]).length*400));arm();}
      };
      document.getElementById('q-listen').onclick=()=>say(1);
      const slow=document.getElementById('q-slow'); if(slow) slow.onclick=()=>say(0.8);
    } else {
      // the clock starts when he presses the box (or Next puts him in it): reading allowance first, then 20 s
      ta.addEventListener('focus',()=>{
        if(Q.t0) return;
        const tx=(ask||'')+(it.read&&!cur.retry?it.read:'')+(!cur.retry?overlayText(it):''), zn=(tx.match(/[㐀-鿿]/g)||[]).length,
          wn=tx.replace(/[^\x00-\x7f]/g,' ').split(/\s+/).filter(Boolean).length;
        Q.t0=Date.now()+Math.min(25000,Math.max(3000,2500+wn*280+zn*400+(it.img&&!cur.retry?4000:0)));
        arm();
      });
    }
    if(Q.t0) arm();
    // a TOCFL item: four choices, a click (or A–D) answers it and it's graded on the spot, like the exam
    if(it.choices&&!cur.retry){
      btn.hidden=true;
      if(!hear) ta.dispatchEvent(new Event('focus'));
      const pick=i=>{
        const cur=steps().find(x=>x.id===curId); if(!cur||cur.a.answer) return;
        cur.a.answer=String(it.choices[i]); cur.a.secs=Q.t0?Math.max(1,Math.round((Date.now()-Q.t0)/1000)):null; cur.a.at=K(today());
        cur.a.result=i===it.key?'pass':'fail'; cur.a.natural=String(it.choices[it.key]); cur.a.why=i===it.key?'':String(it.explain||'');
        sfx(cur.a.result);
        const all=steps().every(fin); if(all) TEST.done=K(today());
        document.removeEventListener('keydown',QZ_keys);
        save(); Q.view=cur.id; renderQuiz();
        if(all&&once('test:'+TEST.id)) celebrate('test');
      };
      el.querySelectorAll('.q-ch').forEach(b=>b.onclick=()=>pick(+b.dataset.i));
      document.removeEventListener('keydown',QZ_keys);
      // the keys belong to this item's choices: once they're off the page (answered, Next, another view drawn), the
      // listener goes, so A–D can't answer it later and B/C go back to their go-to keys
      const chs=el.querySelector('.q-ch');
      QZ_keys=e=>{if(!chs||!chs.isConnected){document.removeEventListener('keydown',QZ_keys);return;}const i=['test.a','test.b','test.c','test.d'].findIndex(id=>KEYS.is(e,id));if(i>=0&&VIEW==='today'&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||'')&&!document.activeElement?.isContentEditable){e.preventDefault();pick(i);}};
      document.addEventListener('keydown',QZ_keys);
      return;
    }
    ta.addEventListener('input',()=>{const v=getText(ta);if(!v&&ta.innerHTML)ta.innerHTML='';btn.disabled=!v.trim();Q.draft[curId]=v;lsSet(QZ_dk(curId),v);start();});
    btn.onclick=()=>{
      const v=getText(ta).trim(); if(!v) return;
      // the box can outlive a re-render (a grade or a save echo only touches the pips): read the step fresh
      const cur=steps().find(x=>x.id===curId); if(!cur) return;
      cur.a.answer=v; cur.a.secs=Q.t0?Math.max(1,Math.round((Date.now()-Q.t0)/1000)):null; cur.a.at=K(today());
      delete Q.draft[curId]; lsSet(QZ_dk(curId),'');
      const all=steps().every(fin);
      if(all) TEST.done=K(today());
      sfx('tap'); save(); Q.view=cur.id; renderQuiz(); grade(cur);
      // the last answer is in: a moment, once per test
      if(all&&once('test:'+TEST.id)) celebrate('test');
    };
    // cancel: leaving the box drops the unsent attempt. Pressing Check or Listen keeps the focus in the box (so it isn't
    // leaving), focus moving within the card isn't either, nor is switching to another window (he comes back to the box).
    const keep=b=>b&&b.addEventListener('pointerdown',e=>{if(document.activeElement===ta)e.preventDefault();});
    keep(btn); keep(document.getElementById('q-listen')); keep(document.getElementById('q-slow'));
    ta.addEventListener('blur',()=>setTimeout(()=>{
      if(!ta.isConnected||!document.hasFocus()||el.contains(document.activeElement)) return;
      const s=steps().find(x=>x.id===curId); if(!s||s.a.answer) return;
      QZ_cancel(clock);
    },0));
    if(Q.auto&&!hear){Q.auto=false;ta.focus({preventScroll:true});}
    return;
  }
  // all answered: Done flashes the results as dots, then the card folds away; a refresh or a later visit never shows it
  if(!Q.fin){el.hidden=true;el.innerHTML='';el.classList.remove('q-fin');return;}
  if(el.classList.contains('q-fin')) return;
  el.classList.add('q-fin');
  const graded=S.filter(s=>s.a.result&&s.a.result!=='none');
  const clean=graded.filter(s=>s.a.result==='pass').length;
  const D=S.filter(s=>!QZ_lesson(s));
  el.innerHTML=`<div class="q-top q-end">
      <span class="q-big" role="img" aria-label="${graded.length?`${clean} of ${graded.length} clean`:'All answered'}">${(j=>D.map((s,i)=>`<i class="${glyph(s,null)}${j[s.id]?' j':''}" style="--i:${i}"></i>`).join(''))(QZ_run(D))}</span>
      ${graded.length?`<span class="q-score" style="--i:${D.length}"><b>${clean}</b>/${graded.length}</span>`:''}</div>`;
  QZ_fold(el,D.length);
}
// the results light up one by one, a breath, then the card folds up and fades, and what is under it rises into its place
function QZ_fold(el,n){
  const end=()=>{Q.fin=false;el.style.cssText='';el.getAnimations().forEach(a=>a.cancel());renderQuiz();BUS.emit('test');};
  if(REDUCED()||!el.animate){setTimeout(end,1600);return;}
  setTimeout(()=>{
    if(!el.classList.contains('q-fin')) return;
    const h=el.offsetHeight, mb=parseFloat(getComputedStyle(el).marginBottom)||0;
    sfx('swish');
    el.style.overflow='hidden';el.style.transformOrigin='50% 0';
    el.animate([{height:h+'px',marginBottom:mb+'px',opacity:1,transform:'none',filter:'blur(0)'},
      {height:h*.7+'px',marginBottom:mb+'px',opacity:.9,transform:'translateY(-4px) scale(.985)',filter:'blur(0)',offset:.3},
      {height:'0px',marginBottom:'0px',opacity:0,transform:'translateY(-14px) scale(.94)',filter:'blur(3px)'}],
      {duration:620,easing:'cubic-bezier(.5,0,.2,1)',fill:'forwards'}).finished.then(end,end);
  },700+n*90+900);
}

BUS.on('test',()=>renderQuiz());

/* ---------- answers to the questions he jotted in Todoist (the nightly's drain, board/data answers), above the test,
   until he marks them read ---------- */
function renderAnswers(){
  const q=document.getElementById('quiz'); if(!q||!STATE) return;
  let el=document.getElementById('answers');
  if(!el){el=document.createElement('section');el.id='answers';el.className='answers';el.setAttribute('aria-label','Answers');q.before(el);}
  const A=(STATE.answers||[]).filter(x=>lsGet('ans:'+x.day+x.q)!=='read');
  el.hidden=!A.length; if(!A.length){el.innerHTML='';return;}
  el.innerHTML=A.map((x,i)=>`<div class="ans"><p class="ans-q">${zh(x.q)}</p><p class="ans-a">${zh(x.a)}</p><button type="button" class="ans-x" data-i="${i}" aria-label="Read">×</button></div>`).join('');
  el.querySelectorAll('.ans-x').forEach(b=>b.onclick=()=>{const x=A[+b.dataset.i];lsSet('ans:'+x.day+x.q,'read');renderAnswers();});
}
BUS.on('data',()=>renderAnswers());
// Settings › Pinyin shown: the test's Chinese with its pinyin above (kit/ruby.ts); never inside his answer
{const draw=renderQuiz;renderQuiz=function(...a){const o=draw.apply(this,a);if(RUBY.shown())document.querySelectorAll('#quiz :is(.q-ask,.q-read,.q-heard,.q-ch,.q-nat,.q-why,.q-pairs li>*)').forEach(x=>RUBY.on(x));return o;};}
