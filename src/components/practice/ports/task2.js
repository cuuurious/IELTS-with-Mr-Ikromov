/* eslint-disable */
// Made by tools/native-pages/ports.mjs from the task2 pages. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
const D = DATA_.D;
const KEY = 'mri-task2-' + D.id;
const MINW = 250, TOTAL = 40*60;

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const shuffle = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const wordCount = t => { t=t.trim(); return t? t.split(/\s+/).length : 0; };
const store = {
  get(k,def){ try{ const v=localStorage.getItem(KEY+'-'+k); return v===null?def:JSON.parse(v); }catch(e){ return def; } },
  set(k,v){ try{ localStorage.setItem(KEY+'-'+k, JSON.stringify(v)); }catch(e){} },
  clear(keys){ try{ keys.forEach(k=>localStorage.removeItem(KEY+'-'+k)); }catch(e){} }
};
const fmt = s => { s=Math.max(0,s); const m=Math.floor(s/60), r=s%60; return m+':'+(r<10?'0':'')+r; };

/* ---------- state ---------- */
let remaining = store.get('remaining', TOTAL);
let started = store.get('started', false);
let expired = store.get('expired', false);
let view = 'test';              // test | workshop | results
let paused = true;              // timer paused unless the test view is open and started
let prog = Object.assign({cards:0,sheet:false,read:false,ad:0,ww:0,ws:0,pi:0}, store.get('prog', {})); // numbers = best score %, booleans for sheet/read
let usedSec = store.get('used', 0);

/* ---------- prompt ---------- */
(function(){
  const p=$('prompt');
  p.innerHTML = D.promptStatement.map(s=>'<p>'+esc(s)+'</p>').join('') + D.promptInstruction.map(s=>'<p>'+esc(s)+'</p>').join('');
})();

/* ---------- timer ---------- */
function renderTimer(){
  $('timer').textContent = fmt(remaining);
  const box=$('timerBox');
  box.classList.toggle('paused', started && !expired && view==='workshop');
  box.classList.toggle('low', remaining<=300 && remaining>0);
  $('timerNote').textContent = view==='workshop' ? 'PAUSED IN WORKSHOP' : 'PAUSED';
  if(!started) box.classList.remove('paused');
}
setInterval(()=>{
  if(started && !expired && view==='test' && $('modalBg').classList.contains('hidden')){
    remaining--; usedSec++;
    if(remaining%5===0){ store.set('remaining',remaining); store.set('used',usedSec); }
    if(remaining<=0){ remaining=0; timeUp(); }
    renderTimer();
  }
},1000);
function timeUp(){
  expired=true; store.set('expired',true); store.set('remaining',0);
  $('essay').disabled=true;
  showModal('<h2>Time is up</h2><p>Your 40 minutes have finished. Your essay has been saved.</p><div class="row"><button class="btn primary" id="mTimeOk">See my essay check</button></div>');
  $('mTimeOk').onclick=()=>{ hideModal(); showResults(); };
}

/* ---------- modal ---------- */
function showModal(html){ $('modal').innerHTML=html; $('modalBg').classList.remove('hidden'); }
function hideModal(){ $('modalBg').classList.add('hidden'); }
function startModal(){
  if(expired){ showResults(); return; }
  const cont = started;
  showModal('<h2>'+(cont?'Welcome back':'Ready to write?')+'</h2>'+
    '<p><b>Task 2 &middot; 40 minutes &middot; at least 250 words.</b></p>'+
    '<p>'+(cont?'You have <b>'+fmt(remaining)+'</b> left. Your essay was saved.':'The timer starts when you press Start. You can open the <b>Workshop</b> at any time: the timer stops while you are there.')+'</p>'+
    '<div class="row"><button class="btn primary" id="mStart">'+(cont?'Continue the test':'Start the test')+'</button><button class="btn gold" id="mWs">Study in the Workshop first</button></div>');
  $('mStart').onclick=()=>{ hideModal(); if(!started){ started=true; store.set('started',true);} renderTimer(); $('essay').focus(); };
  $('mWs').onclick=()=>{ hideModal(); openWorkshop(); };
}

/* ---------- views ---------- */
function setView(v){
  view=v;
  $('testView').classList.toggle('hidden',v!=='test');
  $('workshopView').classList.toggle('hidden',v!=='workshop');
  $('resultsView').classList.toggle('hidden',v!=='results');
  $('hdrWs').classList.toggle('hidden',v==='workshop');
  $('hdrBack').classList.toggle('hidden',v!=='workshop');
  $('navTest').classList.toggle('selected',v==='test');
  $('navWs').classList.toggle('selected',v==='workshop');
  $('nav').classList.toggle('hidden',v==='results');
  document.body.style.paddingBottom = v==='results' ? '20px' : '64px';
  window.scrollTo(0,0); renderTimer();
}
function openWorkshop(){ store.set('essay',$('essay').value); setView('workshop'); renderWs(); }
function backToTest(){
  setView('test');
  if(expired) return;
  if(!started){ startModal(); }
}
$('hdrWs').onclick=openWorkshop; $('navWs').onclick=openWorkshop;
$('hdrBack').onclick=backToTest; $('navTest').onclick=()=>{ if(view!=='test') backToTest(); };

/* ---------- essay ---------- */
const ta=$('essay');
ta.value = store.get('essay','');
function updateWc(){
  const n=wordCount(ta.value); $('wc').textContent=n;
  $('wcBox').classList.toggle('ok', n>=MINW);
  $('navTestS').textContent = n+' of '+MINW+' words';
  $('navTest').classList.toggle('done', n>=MINW);
}
ta.addEventListener('input',()=>{ updateWc(); store.set('essay',ta.value); });
setInterval(()=>store.set('essay',ta.value),5000);
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='s'){ e.preventDefault(); store.set('essay',ta.value); }
});
updateWc();

/* ---------- workshop shell ---------- */
const TABS=(D.cards&&D.cards.length?[['cards','Word cards']]:[]).concat([
  ['sheet','Study sheet'],['read','Read the article'],['ad','Argument detective'],['ww','Word workshop'],['ws','Word sprint'],['pi','Paraphrase & ideas']
]);
let tab = store.get('tab', TABS[0][0]); if(!TABS.some(t=>t[0]===tab)) tab=TABS[0][0];
function isDone(k){ return k==='sheet'||k==='read' ? !!prog[k] : (prog[k]||0)>0; }
function saveProg(){ store.set('prog',prog); updateWsNav(); }
function updateWsNav(){ const n=TABS.filter(t=>isDone(t[0])).length; $('navWsS').textContent=n+' of '+TABS.length+' done'; $('navWs').classList.toggle('done',n===TABS.length); }
function renderWs(){
  $('wsTop').innerHTML = TABS.map(t=>'<button class="ws-tab'+(tab===t[0]?' active':'')+(isDone(t[0])?' done':'')+'" data-t="'+t[0]+'"><span class="chk">&#10003;</span>'+esc(t[1])+'</button>').join('')+
    (started&&!expired?'<span class="ws-note">Timer stopped at '+fmt(remaining)+'</span>':'');
  $('wsTop').querySelectorAll('.ws-tab').forEach(b=>b.onclick=()=>{ tab=b.dataset.t; store.set('tab',tab); renderWs(); window.scrollTo(0,0); });
  const b=$('wsBody'); b.innerHTML='';
  ({cards:gCards,sheet:gSheet,read:gRead,ad:gAD,ww:gWW,ws:gWS,pi:gPI})[tab](b);
  updateWsNav();
}
function doneBtn(label,fn){ const d=document.createElement('div'); d.className='actions'; d.innerHTML='<button class="btn primary">'+label+'</button><button class="btn gold" data-back="1">Back to the test</button>'; d.querySelector('.primary').onclick=fn; d.querySelector('[data-back]').onclick=backToTest; return d; }
function stars(p){ return p>=90?'&#9733;&#9733;&#9733;':p>=60?'&#9733;&#9733;&#9734;':'&#9733;&#9734;&#9734;'; }


/* ---------- Word cards ---------- */
function say(txt){ try{ if(!('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(txt.replace(/^(a|an|the)\s+/i,'')); u.lang='en-GB'; u.rate=.9; speechSynthesis.speak(u); }catch(e){} }
let cardState=null;
function gCards(b){
  const C=D.cards;
  if(!cardState||cardState.n!==C.length) cardState={deck:C.map((_,i)=>i), i:0, flip:false, known:{}, list:false, n:C.length, finished:false};
  const S=cardState;
  function render(){
    if(S.list) return renderList();
    if(S.finished) return renderEnd();
    const idx=S.deck[S.i], c=C[idx];
    let h='<h2>Word cards</h2><p class="lead">Learn the '+C.length+' topic words before you read and play. Look at the word, then tap the card to see its meaning and the Uzbek translation.</p>';
    h+='<div class="prog"><i style="width:'+(S.i/S.deck.length*100)+'%"></i></div>';
    h+='<div class="deck-wrap"><div class="step-l">Card '+(S.i+1)+' of '+S.deck.length+'</div>';
    h+='<div class="flip'+(S.flip?' on':'')+'" id="flip"><div class="flip-in">'+
       '<div class="face front"><button class="say" data-say="1" title="Listen">&#128266;</button><div class="w">'+esc(c.w)+'</div><div class="pos">'+esc(c.pos)+'</div><div class="ex">'+esc(c.ex).replace(esc(D.sprint[c.sj][1]),'<b>'+esc(D.sprint[c.sj][1])+'</b>')+'</div><div class="tap">TAP TO TURN</div></div>'+
       '<div class="face back"><button class="say" data-say="1" title="Listen">&#128266;</button><div class="bw">'+esc(c.w)+' <span style="font-size:13px;font-weight:400;color:#888;font-style:italic">'+esc(c.pos)+'</span></div><div class="en">'+esc(c.en)+'</div><div class="uz"><small>O’zbekcha</small>'+esc(c.uz)+'</div><div class="ex">'+esc(c.ex).replace(esc(D.sprint[c.sj][1]),'<b>'+esc(D.sprint[c.sj][1])+'</b>')+'</div></div>'+
       '</div></div>';
    h+='<div class="deck-ctl"><button class="btn light" id="cPrev"'+(S.i===0?' disabled':'')+'>&larr; Back</button><button class="btn light" id="cFlip">Turn card</button><button class="btn light" id="cList">See all as a list</button></div>';
    h+='<div class="deck-ctl"><button class="btn gold" id="cReview">&#8635; Need more practice</button><button class="btn primary" id="cKnow">&#10003; I know it</button></div>';
    h+='<div class="dots">'+S.deck.map((x,k)=>'<i class="'+(k===S.i?'cur ':'')+(S.known[x]==='k'?'k':S.known[x]==='r'?'r':'')+'"></i>').join('')+'</div></div>';
    b.innerHTML=h;
    const fl=$('flip');
    fl.onclick=e=>{ if(e.target.closest('.say')) return; S.flip=!S.flip; fl.classList.toggle('on',S.flip); };
    b.querySelectorAll('[data-say]').forEach(x=>x.onclick=e=>{ e.stopPropagation(); say(c.w); });
    $('cFlip').onclick=()=>{ S.flip=!S.flip; fl.classList.toggle('on',S.flip); };
    $('cPrev').onclick=()=>{ if(S.i>0){ S.i--; S.flip=false; render(); } };
    $('cList').onclick=()=>{ S.list=true; render(); };
    const adv=v=>{ S.known[idx]=v; S.flip=false; if(S.i+1<S.deck.length) S.i++; else S.finished=true; render(); };
    $('cKnow').onclick=()=>adv('k'); $('cReview').onclick=()=>adv('r');
  }
  function renderEnd(){
    const kn=Object.values(S.known).filter(x=>x==='k').length, tot=C.length, p=Math.round(kn/tot*100);
    prog.cards=Math.max(prog.cards||0,Math.max(p,1)); saveProg(); renderWsTopOnly();
    const review=C.map((_,i)=>i).filter(i=>S.known[i]!=='k');
    b.innerHTML='<h2>Word cards</h2><div class="card" style="text-align:center"><div class="stars">'+stars(p)+'</div><div class="score-big">'+kn+' / '+tot+'</div><p>words you marked as known.</p>'+(review.length?'<p style="margin-top:10px;text-align:left"><b>Still learning:</b> '+review.map(i=>'<span class="chip">'+esc(C[i].w)+'</span>').join(' ')+'</p>':'<p style="margin-top:8px">Great start! You are ready to read the article.</p>')+'</div>';
    const a=document.createElement('div'); a.className='actions';
    if(review.length) a.innerHTML+='<button class="btn gold" id="eRev">Practise the ones I am still learning</button>';
    a.innerHTML+='<button class="btn light" id="eAll">Go through all the cards again</button><button class="btn primary" id="eNext">Next: study sheet</button><button class="btn gold" id="eBack" style="background:#17324d">Back to the test</button>';
    b.appendChild(a);
    if(review.length) $('eRev').onclick=()=>{ cardState={deck:review,i:0,flip:false,known:{},list:false,n:C.length,finished:false}; gCards(b); };
    $('eAll').onclick=()=>{ cardState=null; gCards(b); };
    $('eNext').onclick=()=>{ tab='sheet'; store.set('tab',tab); renderWs(); window.scrollTo(0,0); };
    $('eBack').onclick=backToTest;
  }
  function renderList(){
    b.innerHTML='<h2>Word cards</h2><p class="lead">All '+C.length+' words with their meanings and Uzbek translations.</p><div class="card"><table class="vt"><tr><th>#</th><th>Word</th><th>Uzbek</th><th>Meaning</th></tr>'+C.map((c,i)=>'<tr><td>'+(i+1)+'</td><td><b>'+esc(c.w)+'</b><br><i style="color:#777;font-size:13px">'+esc(c.pos)+'</i></td><td>'+esc(c.uz)+'</td><td>'+esc(c.en)+'</td></tr>').join('')+'</table></div><div class="actions"><button class="btn primary" id="lBack">Back to the cards</button></div>';
    $('lBack').onclick=()=>{ S.list=false; render(); };
  }
  render();
}

/* ---------- Study sheet ---------- */
function gSheet(b){
  prog.sheet=true; saveProg();
  let h='<h2>Study sheet</h2><p class="lead">Everything the topic page of the Practice Book gives you. Read it, then try the games.</p>';
  h+='<div class="qcard">'+esc(D.question)+'</div>';
  h+='<div class="card"><h3>Main topic</h3><p>'+esc(D.main)+'</p></div>';
  h+='<div class="card"><h3>Say it in your own words</h3><table class="st"><tr><th style="width:34%">In the question</th><th>Other ways to say it</th></tr>'+D.para.map(p=>'<tr><td>'+esc(p[0])+'</td><td>'+esc(p[1])+'</td></tr>').join('')+'</table><p style="margin-top:10px"><b>Sample first sentence:</b> <i>'+esc(D.sample)+'</i></p></div>';
  h+='<div class="card"><h3>Your angle</h3><p>'+esc(D.angle)+'</p></div>';
  const labs=[...new Set(D.ideas.map(i=>i[0]))];
  h+='<div class="two"><div class="card"><h3>Ideas</h3>'+labs.map(l=>'<p style="margin-top:8px"><span class="tag '+esc(l.toLowerCase())+'">'+esc(l)+'</span></p><ul style="margin:6px 0 0 18px">'+D.ideas.filter(i=>i[0]===l).map(i=>'<li class="chain" style="margin-bottom:6px">'+esc(i[1]).replace(/&rarr;|→/g,'<b style="color:#d9573b"> &rarr; </b>')+'</li>').join('')+'</ul>').join('')+'</div>';
  h+='<div class="card"><h3>Vocabulary</h3><ul class="vocab">'+D.vocab.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul></div></div>';
  h+='<div class="card"><h3>Structures</h3>'+D.structs.map(s=>'<p style="margin-bottom:8px"><b>'+esc(s[0])+'</b> &mdash; <i>'+esc(s[1])+'</i></p>').join('')+'</div>';
  b.innerHTML=h; b.appendChild(doneBtn('Next: read the article',()=>{ tab='read'; store.set('tab',tab); renderWs(); window.scrollTo(0,0); }));
}

/* ---------- Read ---------- */
let fs=18, hl=true;
function gRead(b){
  let h='<h2>Read the article</h2><p class="lead">This is not an essay. Read it for ideas, explanations, examples and topic words. The highlighted words are the ones the games practise.</p>';
  h+='<div class="read-ctl"><button class="btn small light" id="fsm">A&minus;</button><button class="btn small light" id="fsp">A+</button><label style="margin-left:8px;font-size:15px"><input type="checkbox" id="hlc" '+(hl?'checked':'')+'> Highlight topic words</label></div>';
  h+='<div class="article '+(hl?'hl':'')+'" id="art" style="--fs:'+fs+'px"><h1>'+esc(D.article.title)+'</h1>';
  D.article.body.forEach(x=>{ h+= x[0]==='H' ? '<h3>'+esc(x[1])+'</h3>' : '<p>'+esc(x[1]).replace(/\*\*(.+?)\*\*/g,'<mark class="v">$1</mark>')+'</p>'; });
  h+='</div><div class="card" style="margin-top:16px"><h3>Topic words in this article</h3><div class="chips">'+D.words.map(w=>'<span class="chip">'+esc(w)+'</span>').join('')+'</div></div>';
  b.innerHTML=h;
  $('fsm').onclick=()=>{ fs=Math.max(14,fs-1); $('art').style.setProperty('--fs',fs+'px'); };
  $('fsp').onclick=()=>{ fs=Math.min(26,fs+1); $('art').style.setProperty('--fs',fs+'px'); };
  $('hlc').onchange=e=>{ hl=e.target.checked; $('art').classList.toggle('hl',hl); };
  b.appendChild(doneBtn('I have read it &mdash; next: Argument detective',()=>{ prog.read=true; saveProg(); tab='ad'; store.set('tab',tab); renderWs(); window.scrollTo(0,0); }));
}

/* ---------- Game 1: Argument detective ---------- */
function gAD(b){
  const C=D.claims, K=D.legend;
  const noEx='No example is given';
  const isNo=e=>!e||/^[—–\-\s]*$/.test(e);
  const order=shuffle(C.map((_,i)=>i));
  let n=0, score=0, max=0, mistakes=[];
  function pick(correct,pool,k){ const o=shuffle(pool.filter(x=>x!==correct)); return shuffle([correct].concat(o.slice(0,k))); }
  function show(){
    if(n>=order.length) return finish();
    const c=C[order[n]]; step(c,0);
  }
  function step(c,s){
    const total=order.length*3, doneSteps=n*3+s;
    let h='<h2>Argument detective</h2><p class="lead">For each claim from the article: say what kind of argument it is, how the writer explains it, and which example supports it.</p>';
    h+='<div class="prog"><i style="width:'+(doneSteps/total*100)+'%"></i></div>';
    h+='<div class="card"><div class="step-l">Claim '+(n+1)+' of '+order.length+'</div><div class="qbig">'+esc(c[0])+'</div><div id="stepArea"></div><div id="fb"></div><div class="actions" id="nx"></div></div>';
    b.innerHTML=h;
    const area=$('stepArea');
    if(s===0){
      area.innerHTML='<div class="step-l">1 &middot; What kind of claim is this?</div><div class="opts" id="o">'+K.map(k=>'<button class="opt" data-v="'+esc(k[0])+'"><b>'+esc(k[0])+'</b> &mdash; '+esc(k[1])+'</button>').join('')+'</div>';
      $('o').querySelectorAll('.opt').forEach(btn=>btn.onclick=()=>answer(btn,btn.dataset.v===c[1],c[1],s,c,K.find(k=>k[0]===c[1])[1]));
    } else {
      const pool = s===1 ? C.map(x=>x[2]) : C.map(x=>x[3]).filter(x=>!isNo(x));
      const correct = s===1 ? c[2] : (isNo(c[3])?noEx:c[3]);
      const opts = pick(correct,pool,3);
      area.innerHTML='<div class="step-l">'+(s===1?'2 &middot; How does the article explain it?':'3 &middot; Which example does the writer give?')+'</div><div class="opts" id="o">'+opts.map(o=>'<button class="opt" data-v="'+esc(o)+'">'+esc(o)+'</button>').join('')+'</div>';
      $('o').querySelectorAll('.opt').forEach(btn=>btn.onclick=()=>answer(btn,btn.dataset.v===correct,correct,s,c));
    }
  }
  function answer(btn,ok,correct,s,c,extra){
    max++; if(ok) score++; else mistakes.push(c[0]);
    document.querySelectorAll('#o .opt').forEach(x=>{ x.disabled=true; if(x.dataset.v===correct) x.classList.add('right'); });
    if(!ok) btn.classList.add('wrong');
    $('fb').innerHTML='<div class="fb '+(ok?'ok':'no')+'">'+(ok?'Correct!':'Not quite.')+' '+(s===0?'This is '+esc(correct)+' &mdash; '+esc(extra):'')+'</div>';
    const nx=$('nx'); nx.innerHTML='<button class="btn primary">'+(s<2?'Next step':(n+1<order.length?'Next claim':'See my score'))+'</button>';
    nx.firstChild.onclick=()=>{ if(s<2) step(c,s+1); else { n++; show(); } };
  }
  function finish(){
    const p=Math.round(score/max*100); prog.ad=Math.max(prog.ad||0,Math.max(p,1)); saveProg();
    const uniq=[...new Set(mistakes)];
    b.innerHTML='<h2>Argument detective</h2><div class="card" style="text-align:center"><div class="stars">'+stars(p)+'</div><div class="score-big">'+score+' / '+max+'</div><p>'+(p>=90?'Excellent! You can see exactly how each argument is built.':p>=60?'Good work. Look again at the claims you missed.':'Read the article again, then try once more.')+'</p>'+(uniq.length?'<p style="margin-top:10px;text-align:left"><b>Claims to review:</b></p><ul style="text-align:left;margin-left:22px">'+uniq.map(m=>'<li>'+esc(m)+'</li>').join('')+'</ul>':'')+'</div>';
    const a=doneBtn('Play again',()=>gAD(b)); b.appendChild(a); renderWsTopOnly();
  }
  show();
}
function renderWsTopOnly(){ const t=$('wsTop'); const keep=t.querySelector('.ws-note'); t.querySelectorAll('.ws-tab').forEach(x=>{ x.classList.toggle('done',isDone(x.dataset.t)); }); }

/* ---------- Game 2: Word workshop (gap fill) ---------- */
function gWW(b){
  const W=D.words, G=D.gaps;               // G: [sentence, answer, wordIndex]
  let sel=-1; const placed=new Array(G.length).fill(-1); let checked=false;
  function render(){
    let h='<h2>Word workshop</h2><p class="lead">Tap a word in the bank, then tap a gap. (On a computer you can also drag.) Change the form of the word if the sentence needs it &mdash; the check will show the correct form.</p>';
    h+='<div class="bank" id="bank">'+W.map((w,i)=>'<span class="bchip'+(sel===i?' sel':'')+(placed.indexOf(i)>=0?' used':'')+'" draggable="true" data-i="'+i+'">'+esc(w)+'</span>').join('')+'</div>';
    h+='<ol class="gaps">'+G.map((g,i)=>{ const parts=g[0].split('______'); return '<li>'+esc(parts[0])+'<span class="slot'+(checked&&placed[i]>=0?(placed[i]===g[2]?' ok':' bad'):'')+'" data-g="'+i+'">'+(placed[i]>=0?esc(checked&&placed[i]===g[2]?g[1]:W[placed[i]]):'')+'</span>'+esc(parts.slice(1).join('______'))+'</li>'; }).join('')+'</ol>';
    h+='<div id="wwres"></div><div class="actions"><button class="btn primary" id="wwCheck">Check my answers</button><button class="btn light" id="wwReset">Clear wrong answers</button><button class="btn light" id="wwShow">Show answers</button><button class="btn gold" id="wwBack">Back to the test</button></div>';
    b.innerHTML=h; bind();
  }
  function bind(){
    b.querySelectorAll('.bchip').forEach(c=>{
      c.onclick=()=>{ sel = sel===+c.dataset.i ? -1 : +c.dataset.i; render(); };
      c.ondragstart=e=>{ e.dataTransfer.setData('text/plain',c.dataset.i); sel=+c.dataset.i; };
    });
    b.querySelectorAll('.slot').forEach(s=>{
      const g=+s.dataset.g;
      s.onclick=()=>{ if(checked&&placed[g]>=0&&placed[g]===G[g][2]) return; if(placed[g]>=0){ placed[g]=-1; checked=false; render(); } else if(sel>=0){ placed[g]=sel; sel=-1; checked=false; render(); } };
      s.ondragover=e=>{ e.preventDefault(); s.classList.add('over'); }; s.ondragleave=()=>s.classList.remove('over');
      s.ondrop=e=>{ e.preventDefault(); const i=+e.dataTransfer.getData('text/plain'); if(placed.indexOf(i)>=0) placed[placed.indexOf(i)]=-1; placed[g]=i; sel=-1; checked=false; render(); };
    });
    $('wwBack').onclick=backToTest;
    $('wwCheck').onclick=()=>{ checked=true; render(); const ok=placed.filter((p,i)=>p===G[i][2]).length; const p=Math.round(ok/G.length*100); if(placed.every(x=>x>=0)){ prog.ww=Math.max(prog.ww||0,Math.max(p,1)); saveProg(); renderWsTopOnly(); }
      $('wwres').innerHTML='<div class="fb '+(ok===G.length?'ok':'no')+'"><b>'+ok+' / '+G.length+' correct</b> '+stars(p)+(ok===G.length?' &mdash; perfect!':placed.some(x=>x<0)?' &mdash; some gaps are still empty.':' &mdash; fix the red gaps and check again.')+'</div>'; };
    $('wwReset').onclick=()=>{ for(let i=0;i<G.length;i++) if(placed[i]!==G[i][2]) placed[i]=-1; checked=false; render(); };
    $('wwShow').onclick=()=>{ for(let i=0;i<G.length;i++) placed[i]=G[i][2]; checked=true; render(); };
  }
  render();
}

/* ---------- Game 3: Word sprint ---------- */
function gWS(b){
  const R=shuffle(D.sprint.map((x,i)=>i));   // D.sprint: [sentenceWithBlank, correctText]
  const all=D.sprint.map(x=>x[1]);
  let n=0, score=0, streak=0, best=0;
  function show(){
    if(n>=R.length) return finish();
    const q=D.sprint[R[n]];
    const opts=shuffle([q[1]].concat(shuffle(all.filter(x=>x!==q[1])).slice(0,3)));
    b.innerHTML='<h2>Word sprint</h2><p class="lead">Which topic word completes the sentence from the article?</p><div class="prog"><i style="width:'+(n/R.length*100)+'%"></i></div>'+
      '<div class="card"><div class="step-l">Question '+(n+1)+' of '+R.length+' &nbsp;&middot;&nbsp; Score '+score+' &nbsp;<span class="streak">'+(streak>=2?'&#128293; '+streak+' in a row':'')+'</span></div><div class="qbig" style="font-weight:400;font-size:19px;color:#222;line-height:1.55">'+esc(q[0]).replace('______','<span class="slot" style="cursor:default;min-width:110px">&nbsp;</span>')+'</div><div class="opts" id="o" style="margin-top:14px">'+opts.map(o=>'<button class="opt" data-v="'+esc(o)+'">'+esc(o)+'</button>').join('')+'</div><div id="fb"></div><div class="actions" id="nx"></div></div>';
    $('o').querySelectorAll('.opt').forEach(btn=>btn.onclick=()=>{
      const ok=btn.dataset.v===q[1]; if(ok){ score++; streak++; best=Math.max(best,streak);} else streak=0;
      $('o').querySelectorAll('.opt').forEach(x=>{ x.disabled=true; if(x.dataset.v===q[1]) x.classList.add('right'); });
      if(!ok) btn.classList.add('wrong');
      $('fb').innerHTML='<div class="fb '+(ok?'ok':'no')+'">'+(ok?'Correct!':'The answer is <b>'+esc(q[1])+'</b>.')+'</div>';
      $('nx').innerHTML='<button class="btn primary">'+(n+1<R.length?'Next':'See my score')+'</button>'; $('nx').firstChild.onclick=()=>{ n++; show(); };
    });
  }
  function finish(){
    const p=Math.round(score/R.length*100); prog.ws=Math.max(prog.ws||0,Math.max(p,1)); saveProg();
    b.innerHTML='<h2>Word sprint</h2><div class="card" style="text-align:center"><div class="stars">'+stars(p)+'</div><div class="score-big">'+score+' / '+R.length+'</div><p>Longest streak: <b>'+best+'</b>. '+(p>=90?'You know these words well!':p>=60?'Good. Play again to lock them in.':'Read the article again, then play once more.')+'</p></div>';
    b.appendChild(doneBtn('Play again',()=>gWS(b))); renderWsTopOnly();
  }
  show();
}

/* ---------- Game 4: Paraphrase & ideas ---------- */
function gPI(b){
  const P=D.para, I=D.ideas.filter(i=>i[1].split(/\s*(?:→|&rarr;)\s*/).length>=2);
  let st={a:false,b:false}, bp=100;
  const split=t=>t.split(/\s*(?:→|&rarr;)\s*/);
  function shell(){
    b.innerHTML='<h2>Paraphrase &amp; ideas</h2><p class="lead">Part 1: say the question in your own words. Part 2: build the idea chains (idea &rarr; how it works &rarr; result).</p><div id="pa"></div><div id="pb"></div><div id="pe"></div>';
    partA(); partB();
  }
  function partA(){
    const L=P.map((p,i)=>({i,t:p[0]})), Rr=shuffle(P.map((p,i)=>({i,t:p[1]})));
    let selL=-1, selR=-1, doneN=0;
    const el=$('pa');
    el.innerHTML='<div class="card"><h3>Part 1 &middot; Match the phrase with other ways to say it</h3><div class="pairs"><div id="pl" class="opts"></div><div id="pr" class="opts"></div></div><div id="pf"></div></div>';
    const draw=()=>{
      $('pl').innerHTML=L.map(x=>'<button class="pair'+(x.d?' done':'')+(selL===x.i?' sel':'')+'" data-i="'+x.i+'">'+esc(x.t)+'</button>').join('');
      $('pr').innerHTML=Rr.map(x=>'<button class="pair'+(x.d?' done':'')+(selR===x.i?' sel':'')+'" data-i="'+x.i+'">'+esc(x.t)+'</button>').join('');
      $('pl').querySelectorAll('.pair').forEach(bt=>bt.onclick=()=>{ selL=+bt.dataset.i; tryM(); });
      $('pr').querySelectorAll('.pair').forEach(bt=>bt.onclick=()=>{ selR=+bt.dataset.i; tryM(); });
    };
    const tryM=()=>{
      if(selL>=0&&selR>=0){
        if(selL===selR){ L.find(x=>x.i===selL).d=true; Rr.find(x=>x.i===selR).d=true; doneN++; selL=selR=-1; draw();
          if(doneN===P.length){ st.a=true; $('pf').innerHTML='<div class="fb ok">All matched! Now use these ideas in your own first sentence.</div>'; finishCheck(); } }
        else { const a=document.querySelector('#pl .pair[data-i="'+selL+'"]'), c=document.querySelector('#pr .pair[data-i="'+selR+'"]'); a.classList.add('shake'); c.classList.add('shake'); selL=selR=-1; setTimeout(draw,350); }
      } else draw();
    };
    draw();
  }
  function partB(){
    const chains=shuffle(I.map(i=>({lab:i[0],parts:split(i[1])})));
    let n=0, score=0, max=0, step=1;
    const el=$('pb');
    function pool(pos){ return chains.map(c=>c.parts[pos]).filter(x=>x); }
    function pick(correct,pos){ const o=shuffle(pool(pos).filter(x=>x!==correct)).slice(0,2); return shuffle([correct].concat(o)); }
    function draw(){
      if(n>=chains.length){ const p=Math.round(score/max*100); st.b=true; bp=p; el.innerHTML='<div class="card" style="text-align:center"><h3>Part 2 complete</h3><div class="stars">'+stars(p)+'</div><div class="score-big">'+score+' / '+max+'</div></div>'; finishCheck(p); return; }
      const c=chains[n], parts=c.parts;
      el.innerHTML='<div class="card"><h3>Part 2 &middot; Build the idea chain ('+(n+1)+' of '+chains.length+')</h3><p><span class="tag '+esc(c.lab.toLowerCase())+'">'+esc(c.lab)+'</span> <b style="margin-left:6px">'+esc(parts[0])+'</b></p>'+
        '<div class="chain" style="margin-top:8px">'+parts.slice(1,step).map(x=>'<div style="color:#1d6b40;margin:4px 0">&rarr; '+esc(x)+'</div>').join('')+'</div>'+
        '<div class="step-l">'+(step===1?'How does it work?':'So what is the result?')+'</div><div class="opts" id="o">'+pick(parts[step],step).map(o=>'<button class="opt" data-v="'+esc(o)+'">'+esc(o)+'</button>').join('')+'</div><div id="fb"></div><div class="actions" id="nx"></div></div>';
      $('o').querySelectorAll('.opt').forEach(btn=>btn.onclick=()=>{
        const ok=btn.dataset.v===parts[step]; max++; if(ok) score++;
        $('o').querySelectorAll('.opt').forEach(x=>{ x.disabled=true; if(x.dataset.v===parts[step]) x.classList.add('right'); });
        if(!ok) btn.classList.add('wrong');
        $('fb').innerHTML='<div class="fb '+(ok?'ok':'no')+'">'+(ok?'Correct!':'Not quite. The writer\'s chain continues with the highlighted answer.')+'</div>';
        const last = step>=parts.length-1;
        $('nx').innerHTML='<button class="btn primary">'+(last?(n+1<chains.length?'Next idea':'Finish'):'Next step')+'</button>';
        $('nx').firstChild.onclick=()=>{ if(last){ n++; step=1; } else step++; draw(); };
      });
    }
    draw();
  }
  function finishCheck(p){
    if(st.a&&st.b){ prog.pi=Math.max(prog.pi||0,Math.max(bp,1)); saveProg(); renderWsTopOnly();
      const e=$('pe'); e.innerHTML=''; e.appendChild(doneBtn('Play again',()=>gPI(b))); }
  }
  shell();
}

/* ---------- Results ---------- */
function showResults(){
  store.set('essay',ta.value); store.set('remaining',remaining); store.set('used',usedSec);
  const t=ta.value, n=wordCount(t);
  const paras=t.split(/\n\s*\n|\n/).filter(x=>x.trim().length>0).length;
  const used=Math.round(usedSec/60);
  const v=$('resultsView');
  v.innerHTML='<div class="res-head"><h1>Your essay</h1><p>Read your essay once more and go through the list below.</p></div>'+
   '<div class="stats">'+
   '<div class="stat '+(n>=MINW?'good':'warn')+'"><div class="n">'+n+'</div><div class="l">words (minimum '+MINW+')</div></div>'+
   '<div class="stat '+(paras>=4?'good':'warn')+'"><div class="n">'+paras+'</div><div class="l">paragraphs (aim for 4)</div></div>'+
   '<div class="stat"><div class="n">'+used+'</div><div class="l">minutes of writing time</div></div></div>'+
   '<div class="card"><h3>What you wrote</h3>'+t.split(/\n+/).filter(x=>x.trim()).map(x=>'<p>'+esc(x)+'</p>').join('')+'</div>'+
   '<div class="card checks"><h3>Check your essay (tick each one yourself)</h3>'+
   ['My opinion or answer is clear in the introduction and the conclusion.','Both body paragraphs give reasons, and each reason says how it works and why it matters.','I answered every part of the question.','I used at least five topic words and one structure.','I wrote 250 words or more.','I proofread: spelling, subject-verb agreement, articles, punctuation.'].map((c,i)=>'<label><input type="checkbox"> <span>'+c+'</span></label>').join('')+'</div>'+
   '<div class="actions"><button class="btn primary" id="rBack">Back to my essay</button><button class="btn gold" id="rWs">Open the Workshop</button><button class="btn light" id="rDl">Download my essay (.txt)</button><button class="btn light" id="rNew">Start again</button></div>';
  setView('results');
  try{ parent.postMessage({type:'ielts-essay-submitted',text:t},'*'); }catch(e){}
  $('rBack').onclick=()=>{ setView('test'); };
  $('rWs').onclick=openWorkshop;
  $('rDl').onclick=()=>{ const blob=new Blob([D.question+'\n\n'+ta.value],{type:'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='Task2_'+D.id+'_my_essay.txt'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),500); };
  $('rNew').onclick=()=>{ showModal('<h2>Start again?</h2><p>This clears your essay and the timer for this test. Your Workshop progress is kept.</p><div class="row"><button class="btn primary" id="yy">Yes, start again</button><button class="btn light" id="nn">Cancel</button></div>'); $('nn').onclick=hideModal; $('yy').onclick=()=>{ store.clear(['essay','remaining','started','expired','used']); location.reload(); }; };
}
$('submitBtn').onclick=()=>{
  const n=wordCount(ta.value);
  if(!n){ showModal('<h2>Write your essay first</h2><p>There is nothing to submit yet.</p><div class="row"><button class="btn primary" id="ok1">OK</button></div>'); $('ok1').onclick=hideModal; return; }
  showModal('<h2>Submit your essay?</h2><p>You have written <b>'+n+'</b> words'+(n<MINW?' (the minimum is '+MINW+')':'')+'. The timer will stop.</p><div class="row"><button class="btn primary" id="sy">Yes, submit</button><button class="btn light" id="sn">Keep writing</button></div>');
  $('sn').onclick=hideModal; $('sy').onclick=()=>{ hideModal(); expired=true; store.set('expired',true); ta.disabled=true; showResults(); };
};

/* ---------- init ---------- */
updateWsNav(); renderTimer();
if(expired){ ta.disabled=true; }
startModal();
  })();
}
