/* eslint-disable */
/*
 * The Vocabulary units' own script (2026-12-29), from the old pages: word cards, matching games, exercises, the
 * Reading test. It runs in the small world portEnv.js gives it. New: every checked answer is told to the site
 * (on.answer), finished exercises too (on.done), and the work in progress is kept (on.keep) and put back.
 * The unit holds no answers: Check asks the server for the answers of the questions that are filled in (need()).
 */
export function mountVocab(env, { unit, words, sent, scripts, audio, saved, known, on }) {
const { document, window, localStorage, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval } = env;
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
function el(h){var d=document.createElement('div');d.innerHTML=h;return d.firstElementChild}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function norm(s){return String(s||'').toLowerCase().replace(/[‘’]/g,"'").replace(/[-–]/g,' ').replace(/[,;:!?]/g,'').replace(/\.$/,'').replace(/\s+/g,' ').trim()}
var DONE={},TOTAL=unit.total,AUD=audio||{},quiet=true;
var was=saved||{};(was.done||[]).forEach(function(i){DONE[i]=1});
/* one answer, when it is checked (the site keeps the first) */
function note(id,i,v,ok){if(!quiet)on.answer(id+'#'+i,v==null?'':String(v),!!ok)}
/* the answers come from the server when they are needed, and stay for the rest of the visit */
var HAVE={};
function fill(ex,got){var h=HAVE[ex.id]=HAVE[ex.id]||{},t=ex.type;Object.keys(got||{}).forEach(function(i){var g=got[i];h[i]=1;
  if(t==='choice'){ex.items[i].a=g.a;if(g.n)ex.items[i].note=g.n;if(g.ev){ex.ev=ex.ev||[];ex.ev[i]=g.ev}}
  else if(t==='gaps'){if(i[0]==='n'){ex.items[+i.slice(1)].n=g.n;return}var k=+i,j=0;while(k>=ex.items[j].g){k-=ex.items[j].g;j++}ex.items[j].a[k]=g.a}
  else if(t==='form')ex.answers[i]=g.a;
  else if(t==='write')ex.text=g.a;
  else ex.items[i][1]=g.a})}
function ready(ex){if(ex.type==='gaps')ex.items.forEach(function(it){it.a=[]});if(ex.type==='form')ex.answers=Array.apply(null,Array(ex.g));if(known&&known[ex.id]){fill(ex,known[ex.id]);HAVE[ex.id].all=1}}
unit.sections.forEach(function(s){s.ex.forEach(ready)});unit.test.ex.forEach(ready);
/* which: [question numbers] or 'all'; then go() */
function need(ex,which,go,sb){var h=HAVE[ex.id]||{};
 if(h.all||(which!=='all'&&which.every(function(i){return h[i]}))){go();return}
 var bt=sb&&$('.btn',sb);if(bt){if(bt.disabled)return;bt.disabled=true;$('.score',sb)&&($('.score',sb).textContent='Checking…')}
 var w={};w[ex.id]=which;
 on.ask(w).then(function(d){if(gone)return;if(bt)bt.disabled=false;fill(ex,d[ex.id]);if(which==='all')HAVE[ex.id].all=1;go()},
  function(){if(gone)return;if(bt)bt.disabled=false;var m='Your answers could not be checked. Look at your internet connection and press the button again.',p=sb&&($('.score',sb)||$('.fb',sb));if(p)p.textContent=m})}
var gone=false;
function mark(id){if(!DONE[id]){DONE[id]=1;on.done(Object.keys(DONE))}bar()}
function bar(){var n=Object.keys(DONE).length;$('#pb').style.width=Math.round(n/TOTAL*100)+'%';$('#pt').textContent=n+' / '+TOTAL+' exercises';
 $$('.step').forEach(function(s){var ids=(s.dataset.ids||'').split(',').filter(Boolean);if(ids.length&&ids.every(function(i){return DONE[i]}))s.classList.add('done')})}
/* ---------- theme ---------- */
var root=document.documentElement;try{var th=localStorage.getItem('cvia-theme');if(th)root.dataset.theme=th;else if(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)root.dataset.theme='dark'}catch(e){}
$('#theme').onclick=function(){var d=root.dataset.theme==='dark'?'light':'dark';root.dataset.theme=d;try{localStorage.setItem('cvia-theme',d)}catch(e){}};
/* ---------- tabs ---------- */
function show(id){$$('.pane').forEach(function(p){p.classList.toggle('on',p.id===id)});$$('.step').forEach(function(s){s.classList.toggle('on',s.dataset.p===id)});window.scrollTo({top:0});if(!quiet)on.keep({page:id})}
$$('.step').forEach(function(s){s.onclick=function(){show(s.dataset.p)}});
/* ---------- speech ---------- */
var VOICES=[];function loadV(){VOICES=(window.speechSynthesis?speechSynthesis.getVoices():[]).filter(function(v){return /^en/i.test(v.lang)})}
if(window.speechSynthesis){loadV();speechSynthesis.onvoiceschanged=loadV}
var PITCH={A:1,B:1.18,C:.82,D:1.3,Teacher:.95,Student:1.15,Director:.85,Mother:1.2,Narrator:1};
var curPlay=null;
function speakWord(w){if(!window.speechSynthesis)return;speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(w);u.lang='en-GB';if(VOICES[0])u.voice=VOICES.filter(function(v){return /GB/i.test(v.lang)})[0]||VOICES[0];u.rate=.9;speechSynthesis.speak(u)}
function player(host,id,segs,label){
 var box=el('<div class="player"><button class="pb" title="Play">&#9654;</button><button class="pb s" title="Pause">&#10074;&#10074;</button><button class="pb s" title="Stop">&#9632;</button><select title="Speed"><option value=".85">0.85x</option><option value="1" selected>1x</option><option value="1.15">1.15x</option></select><span class="st">'+esc(label)+' &middot; audio '+id+'</span>'+(AUD[id]?'<input type="range" class="seek" min="0" max="1000" value="0" title="Seek" style="flex:1 1 140px;min-width:120px;accent-color:var(--brass)"><span class="tt" style="font-size:13px;font-weight:700;color:var(--mist);white-space:nowrap">0:00</span>':'')+'</div>');
 host.appendChild(box);var b=box.children,st=$('.st',box),idx=0,playing=false,audio=null,sk=$('.seek',box),tt=$('.tt',box);
 function fmt(x){x=Math.max(0,Math.floor(x||0));return Math.floor(x/60)+':'+('0'+x%60).slice(-2)}
 function stop(){playing=false;idx=0;if(audio){audio.pause();audio.currentTime=0}if(window.speechSynthesis&&!AUD[id])speechSynthesis.cancel();b[0].innerHTML='&#9654;';b[0].title='Play';st.textContent=label+' · audio '+id;if(sk){sk.value=0}if(tt&&audio)tt.textContent='0:00 / '+fmt(audio.duration)}
 function next(){if(!playing)return;if(idx>=segs.length){stop();st.textContent='Finished · you can play it again';return}
  var s=segs[idx++],u=new SpeechSynthesisUtterance(s.t);u.lang='en-GB';var v=VOICES.filter(function(x){return /GB/i.test(x.lang)});var pool=v.length?v:VOICES;
  if(pool.length){var k={A:0,B:1,C:2,D:3,Teacher:0,Student:1,Director:0,Mother:1,Narrator:2}[s.w]||0;u.voice=pool[k%pool.length]}
  u.pitch=PITCH[s.w]||1;u.rate=parseFloat(b[3].value)*.95;u.onend=next;u.onerror=next;st.textContent='Speaking: '+(s.w||'');speechSynthesis.speak(u)}
 function pauseIt(){if(audio){audio.pause();st.textContent='Paused';b[0].innerHTML='&#9654;'}else if(window.speechSynthesis)speechSynthesis.pause()}
 function mk(){if(audio)return;audio=new Audio(AUD[id]);audio.preload='auto';
  audio.onended=function(){stop();st.textContent='Finished · you can play it again'};
  audio.ontimeupdate=function(){if(sk&&!sk._drag&&audio.duration)sk.value=Math.round(audio.currentTime/audio.duration*1000);if(tt)tt.textContent=fmt(audio.currentTime)+' / '+fmt(audio.duration)};
  audio.onloadedmetadata=function(){if(tt)tt.textContent='0:00 / '+fmt(audio.duration)}}
 if(sk){sk.oninput=function(){sk._drag=true;mk();if(audio.duration)tt.textContent=fmt(sk.value/1000*audio.duration)+' / '+fmt(audio.duration)};
  sk.onchange=function(){sk._drag=false;mk();var go=function(){audio.currentTime=sk.value/1000*audio.duration};if(audio.duration)go();else audio.addEventListener('loadedmetadata',go,{once:true})}}
 b[3].onchange=function(){if(audio)audio.playbackRate=parseFloat(b[3].value)};
 b[0].onclick=function(){
  if(curPlay&&curPlay!==pauseIt&&curPlay!==stop)curPlay();
  if(AUD[id]){mk();curPlay=pauseIt;audio.playbackRate=parseFloat(b[3].value);var p=audio.play();if(p&&p.catch)p.catch(function(){st.textContent='Tap play again to start the audio'});playing=true;b[0].innerHTML='&#9654;';st.textContent='Playing…';return}
  if(!window.speechSynthesis){st.textContent='Audio is not supported in this browser';return}
  curPlay=stop;
  if(speechSynthesis.paused){speechSynthesis.resume();return}
  speechSynthesis.cancel();playing=true;idx=0;b[0].innerHTML='&#8635;';next()};
 b[1].onclick=pauseIt;
 b[2].onclick=stop;return box}
function scriptBox(host,segs){
 var d=el('<div class="script"></div>');d.innerHTML=segs.map(function(s){return (s.w?'<b>'+s.w+':</b> ':'')+esc(s.t)}).join('<br>');
 var btn=el('<button class="btn ghost sm">Show recording script</button>');btn.onclick=function(){var o=d.style.display==='block';d.style.display=o?'none':'block';btn.textContent=o?'Show recording script':'Hide recording script'};
 host.appendChild(btn);host.appendChild(d);return btn}
/* ---------- generic gap-fill ---------- */
function gaps(host,ex){
 var items=ex.items,id=ex.id;var ul=el('<ul class="qs"></ul>');var inputs=[];
 items.forEach(function(it,i){var li=el('<li><span class="qn">'+(i+1)+'</span><div class="qb"></div></li>');var h=it.h,k=0;
  h=h.replace(/\{\}/g,function(){var ix=inputs.length;inputs.push({it:i,k:k++});return '<input type="text" data-g="'+ix+'" autocomplete="off" autocapitalize="off" spellcheck="false">'});
  $('.qb',li).innerHTML=h;ul.appendChild(li)});
 host.appendChild(ul);
 var sb=el('<div class="sb"><button class="btn">Check</button><button class="btn ghost">Reset</button><span class="score"></span></div>');host.appendChild(sb);
 var fb=el('<div class="fb"></div>');host.appendChild(fb);
 function run(){var ok=0,blank=0;inputs.forEach(function(g,ix){var inp=$('[data-g="'+ix+'"]',host),alts=items[g.it].a[g.k];
   var old=inp.nextSibling;if(old&&old.className==='cx')old.remove();inp.classList.remove('good','bad');
   if(!inp.value.trim()){blank++;return}
   var good=alts.some(function(a){return norm(a)===norm(inp.value)});note(id,ix,inp.value,good);
   inp.classList.toggle('good',good);inp.classList.toggle('bad',!good);if(!good){var s=document.createElement('span');s.className='cx';s.textContent='\u2192 '+alts[0]+(alts.length>1&&alts[1]!==alts[0]?' ('+alts.slice(1,3).join(' / ')+')':'');inp.parentNode.insertBefore(s,inp.nextSibling)}if(good)ok++});
  $('.score',sb).textContent=ok+' / '+inputs.length+(blank?'  \u2013 '+blank+' not answered yet':'');if(!blank)mark(id);
  fb.innerHTML=blank?'':items.map(function(it,i){return it.n?'<div class="ok">'+(i+1)+': '+it.n+'</div>':''}).join('')}
 sb.children[0].onclick=function(){var ix=[];inputs.forEach(function(g,i){if($('[data-g="'+i+'"]',host).value.trim())ix.push(i)});need(ex,ix.length===inputs.length?'all':ix,run,sb)};
 sb.children[1].onclick=function(){$$('input',host).forEach(function(i){i.value='';i.classList.remove('good','bad')});$$('.cx',host).forEach(function(x){x.remove()});$('.score',sb).textContent='';fb.innerHTML=''};
 return {sb:sb,fb:fb}}
/* ===== generic engine: builds the exercises ===== */
var U=unit,SCR=scripts||{};
function exHead(n,html,tag,aud){return '<div class="exh"><span class="xn">'+n+'</span><div class="xh">'+(tag?'<span class="tag">'+tag+'</span>':'')+(aud?'<span class="aud">&#127911; '+aud+'</span>':'')+html+'</div></div>'}
function mkEx(id,n,head,tag,aud){return el('<section class="ex" id="ex'+id+'">'+exHead(n,head,tag,aud)+'<div class="body"></div></section>')}
function callout(kind,t){var m={vn:['vn','Vocabulary note'],tt:['tt','Test Tip'],ew:['ew','Error warning!'],nt:['vn','Note']}[kind];return '<div class="callout '+m[0]+'"><h4>'+m[1]+'</h4><div>'+t+'</div></div>'}
function recorder(host){var r=el('<div class="rec"><button class="btn sm">&#9679; Record</button><button class="btn ghost sm" disabled>&#9632; Stop</button><span class="dot"></span><span class="fb"></span></div>');host.appendChild(r);
 var bt=r.children,st=r.querySelector('.fb'),mr=null,chunks=[];
 bt[0].onclick=function(){if(!navigator.mediaDevices||!window.MediaRecorder){st.textContent='Recording is not supported in this browser – practise out loud.';return}
  navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){chunks=[];mr=new MediaRecorder(s);mr.ondataavailable=function(e){chunks.push(e.data)};mr.onstop=function(){s.getTracks().forEach(function(t){t.stop()});var a=r.querySelector('audio');if(a)a.remove();var au=document.createElement('audio');au.controls=true;au.src=URL.createObjectURL(new Blob(chunks,{type:mr.mimeType||'audio/webm'}));r.appendChild(au);r.classList.remove('on');bt[0].disabled=false;bt[1].disabled=true;st.textContent='Listen to yourself. Record again to improve.'};mr.start();r.classList.add('on');bt[0].disabled=true;bt[1].disabled=false;st.textContent='Recording…'}).catch(function(){st.textContent='Microphone not allowed – practise out loud instead.'})};
 bt[1].onclick=function(){if(mr&&mr.state!=='inactive')mr.stop()};return r}
function ordinal(i){return i+1}
/* choice questions (True/False/NG, MCQ, matching with select) */
function choice(b,ex){
 var opts=ex.opts,items=ex.items,ans={},hl={};
 var wrap=el('<ul class="qs"></ul>');
 items.forEach(function(q,i){var li=el('<li><span class="qn">'+((ex.start||1)+i)+'</span><div class="qb"><div class="qt">'+q.q+'</div><div style="margin-top:6px"><span class="tf" data-i="'+i+'">'+(q.o||opts).map(function(o){return '<button data-v="'+o[0]+'">'+o[1]+'</button>'}).join('')+'</span></div><div class="ev"></div></div></li>');wrap.appendChild(li)});
 if(ex.passage){var ps=el('<div class="card ctx"></div>');ex.passage.forEach(function(p){var d=el('<p></p>');if(typeof p==='object'&&p.h){d.innerHTML='<b>'+esc(p.h)+'</b>';ps.appendChild(d);return}
   p.split(/(?<=[.?!]['’]?)\s+(?=['‘"“A-Z0-9])/).forEach(function(s){var sp=el('<span class="tk"></span>');sp.textContent=s;sp.dataset.t=s;d.appendChild(sp);d.appendChild(document.createTextNode(' '))});ps.appendChild(d)});
  ps.addEventListener('click',function(ev){var t=ev.target.closest('.tk');if(t)t.classList.toggle('u')});
  b.appendChild(el('<p class="lead">Tap a sentence in the text to underline it as you look for evidence.</p>'));b.appendChild(ps)}
 b.appendChild(wrap);
 b.appendChild(el('<div class="sb"><button class="btn">Check</button><span class="score"></span></div>'));
 $$('.tf button',b).forEach(function(bt){bt.onclick=function(){var tf=bt.parentNode;$$('button',tf).forEach(function(x){x.classList.remove('sel','good','bad')});bt.classList.add('sel');ans[tf.dataset.i]=bt.dataset.v}});
 var sb=$('.sb',b);
 sb.children[0].onclick=function(){need(ex,Object.keys(ans).map(Number),check,sb)};
 function check(){var ok=0,blank=0;items.forEach(function(q,i){var tf=$('.tf[data-i="'+i+'"]',b),ev=tf.parentNode.nextSibling;$$('button',tf).forEach(function(x){x.classList.remove('good','bad')});
   if(!ans[i]){blank++;ev.style.display='none';return}
   var g=ans[i]===q.a;note(ex.id,i,ans[i],g);$$('button',tf).forEach(function(x){if(x.classList.contains('sel'))x.classList.add(g?'good':'bad')});if(g)ok++;hl[i]=1;
   var lab=(q.o||opts).filter(function(o){return o[0]===q.a})[0][1];
   if(g&&!q.note){ev.style.display='none';return}
   ev.style.display='block';ev.innerHTML=(g?'&#10003; ':'Correct answer: <b>'+lab+'</b>')+(q.note?(g?'':' &ndash; ')+q.note:'')});
  if(ex.passage&&ex.ev){$$('.tk',b).forEach(function(t){var h=esc(t.dataset.t);ex.ev.forEach(function(x,k){if(hl[k]&&x&&h.indexOf(esc(x))>-1)h=h.replace(esc(x),'<mark>'+esc(x)+'</mark>')});t.innerHTML=h})}
  $('.score',sb).textContent=ok+' / '+items.length+(blank?'  – '+blank+' not answered yet':'');if(!blank)mark(ex.id)}}
/* select classification (table sorting, matching to letters) */
function classify(b,ex){
 var ul=el('<ul class="qs"></ul>');
 ex.items.forEach(function(it,i){var o=ex.opts.map(function(p){return '<option value="'+p[0]+'">'+p[1]+'</option>'}).join('');ul.appendChild(el('<li><span class="qn">'+((ex.start||1)+i)+'</span><div class="qb">'+(ex.prefix?'':'')+'<b>'+it[0]+'</b> &nbsp;<select><option value="">&ndash;</option>'+o+'</select><span class="nw" style="color:var(--sage);font-weight:800;margin-left:6px"></span></div></li>'))});
 b.appendChild(ul);b.appendChild(el('<div class="sb"><button class="btn">Check</button><span class="score"></span></div>'));
 var sb=$('.sb',b);
 sb.children[0].onclick=function(){var ix=[];$$('li',ul).forEach(function(li,i){if($('select',li).value)ix.push(i)});need(ex,ix,check,sb)};
 function check(){var ok=0,blank=0;$$('li',ul).forEach(function(li,i){var s=$('select',li),key=ex.items[i][1];var old=s.nextSibling;if(old&&old.className==='cx')old.remove();s.classList.remove('good','bad');var nw=$('.nw',li);nw.textContent='';
   if(!s.value){blank++;return}var g=s.value===key;note(ex.id,i,s.value,g);s.classList.toggle('good',g);s.classList.toggle('bad',!g);if(g)ok++;
   var lab=ex.opts.filter(function(p){return p[0]===key})[0][1];
   if(!g){var sp=document.createElement('span');sp.className='cx';sp.textContent='→ '+lab;s.parentNode.insertBefore(sp,s.nextSibling)}
   if(ex.resultTpl){var r=ex.resultTpl.replace('{k}',key).replace('{w}',ex.items[i][0]);nw.textContent=(g?'✓ ':'→ ')+r;if(!g){var cx=$('.cx',li);if(cx)cx.remove()}}});
  $('.score',sb).textContent=ok+' / '+ex.items.length+(blank?'  – '+blank+' not answered yet':'');if(!blank)mark(ex.id)}}
/* form (listening notes / completion with numbered blanks) */
function form(b,ex){
 var n=ex.start||1,k=0,inputs=[];
 var html=ex.html.replace(/\{\}/g,function(){var i=k++;return '<span class="fn">('+(n+i)+')</span><input type="text" data-q="'+i+'" style="min-width:'+((ex.widths&&ex.widths[i])||130)+'px" autocomplete="off" autocapitalize="off" spellcheck="false">'});
 b.appendChild(el('<div class="form">'+html+'</div>'));b.appendChild(el('<div class="sb"><button class="btn">Check</button><span class="score"></span></div>'));
 var sb=$('.sb',b);sb.children[0].onclick=function(){var ix=[];for(var i=0;i<ex.g;i++)if($('[data-q="'+i+'"]',b).value.trim())ix.push(i);need(ex,ix,check,sb)};
 function check(){var ok=0,blank=0;Array.from(ex.answers).forEach(function(a,i){var inp=$('[data-q="'+i+'"]',b);var old=inp.nextSibling;if(old&&old.className==='cx')old.remove();inp.classList.remove('good','bad');if(!inp.value.trim()){blank++;return}var g=a.some(function(x){return norm(x)===norm(inp.value)});note(ex.id,i,inp.value,g);inp.classList.toggle('good',g);inp.classList.toggle('bad',!g);if(g)ok++;else{var sp=document.createElement('span');sp.className='cx';sp.textContent='→ '+a.join(' / ');inp.parentNode.insertBefore(sp,inp.nextSibling)}});
  $('.score',sb).textContent=ok+' / '+ex.answers.length+(blank?'  – '+blank+' not answered yet':'');if(!blank)mark(ex.id)}}
function buildEx(P,ex){
 var e=mkEx(ex.id,ex.label||ex.id,ex.head,ex.tag,ex.aud);P.appendChild(e);var b=$('.body',e);
 if(ex.pre)b.insertAdjacentHTML('beforeend',ex.pre);
 if(ex.box)b.appendChild(el('<div class="box">'+ex.box.map(function(w){return '<span>'+w+'</span>'}).join('')+'</div>'));
 if(ex.audio)player(b,ex.aud||'',SCR[ex.audio],ex.audioLabel||'Recording');
 var t=ex.type;
 if(t==='gaps')gaps(b,ex);
 else if(t==='choice')choice(b,ex);
 else if(t==='classify')classify(b,ex);
 else if(t==='form')form(b,ex);
 else if(t==='pick'){var pl=el('<div>'+ex.items.map(function(x,i){return '<label class="chk" data-i="'+i+'"><input type="checkbox"> '+x[0]+'<span class="cx" style="display:none"></span></label>'}).join('')+'</div>');b.appendChild(pl);
  b.appendChild(el('<div class="sb"><button class="btn">Check</button><button class="btn ghost">Reset</button><span class="score"></span></div>'));
  var want=ex.need,sb2=$('.sb',b);
  sb2.children[0].onclick=function(){var ix=[];$$('input',pl).forEach(function(c,i){if(c.checked)ix.push(i)});need(ex,ix,check2,sb2)};
  function check2(){var got=0,wrong=0,on2=$$('input',pl).map(function(c,i){return c.checked?(ex.items[i][1]?1:-1):0}),fin=on2.indexOf(-1)<0&&on2.filter(Boolean).length===want;$$('label',pl).forEach(function(l,i){var c=$('input',l).checked,x=ex.items[i],cx=$('.cx',l);cx.style.display='none';l.style.color='';if(c||fin)note(ex.id,i,c?'1':'0',c===!!x[1]);
    if(c&&x[1]){got++;l.style.color='var(--sage)'}else if(c&&!x[1]){wrong++;cx.style.display='inline';cx.textContent='\u2192 not in the recording';l.style.color='var(--coral)'}});
   $('.score',sb2).textContent=got+' / '+want+' '+(ex.found||'correct ticks')+' found'+(wrong?' \u2013 '+wrong+' not in the recording':'')+(got<want?' \u2013 listen again for more':'');if(got===want&&!wrong)mark(ex.id)};
  sb2.children[1].onclick=function(){$$('input',pl).forEach(function(i){i.checked=false});$$('.cx',pl).forEach(function(x){x.style.display='none'});$$('label',pl).forEach(function(l){l.style.color=''});$('.score',sb2).textContent=''}}
 else if(t==='multi'){var ul2=el('<ul class="qs"></ul>');
  ex.items.forEach(function(it,i){ul2.appendChild(el('<li><span class="qn">'+(i+1)+'</span><div class="qb"><b>'+it[0]+'</b> &nbsp;'+ex.opts.map(function(o){return '<label class="chk" style="display:inline-flex;margin-right:10px"><input type="checkbox" data-o="'+o[0]+'"> '+o[1]+'</label>'}).join('')+'<span class="cx" style="display:none"></span></div></li>'))});
  b.appendChild(ul2);b.appendChild(el('<div class="sb"><button class="btn">Check</button><span class="score"></span></div>'));
  var sbm=$('.sb',b);sbm.children[0].onclick=function(){var ix=[];$$('li',ul2).forEach(function(li,i){if($('input:checked',li))ix.push(i)});need(ex,ix,check3,sbm)};
  function check3(){var ok=0,blank=0;$$('li',ul2).forEach(function(li,i){var key=ex.items[i][1],t2=$$('input:checked',li).map(function(x){return x.dataset.o}),cx=$('.cx',li);cx.style.display='none';
    if(!t2.length){blank++;return}var good=t2.every(function(v){return key.indexOf(v)>-1});note(ex.id,i,t2.join(','),good);
    $$('input',li).forEach(function(x){x.parentNode.style.color=x.checked?(key.indexOf(x.dataset.o)>-1?'var(--sage)':'var(--coral)'):''});
    if(good){ok++;if(t2.length<key.length){cx.style.display='inline';cx.textContent='\u2713 also: '+key.filter(function(k){return t2.indexOf(k)<0}).join(' / ')}}else{cx.style.display='inline';cx.textContent='\u2192 '+key.join(' / ')}});
   $('.score',sbm).textContent=ok+' / '+ex.items.length+(blank?'  \u2013 '+blank+' not answered yet':'');if(!blank&&ok===ex.items.length)mark(ex.id)}}
 else if(t==='reflect'){b.appendChild(el('<ul class="qs">'+ex.items.map(function(w,i){return '<li><span class="qn">'+(i+1)+'</span><div class="qb">'+w+' &nbsp;<select><option value="">choose&hellip;</option>'+ex.opts.map(function(o){return '<option>'+o+'</option>'}).join('')+'</select></div></li>'}).join('')+'</ul>'));
  b.appendChild(el('<div class="sb"><button class="btn">Done</button><span class="fb">'+(ex.note||'There are no wrong answers. Compare with a partner.')+'</span></div>'));$('.btn',b).onclick=function(){mark(ex.id)}}
 else if(t==='prompts'){b.appendChild(el('<div class="mm">'+ex.items.map(function(m){return '<label class="bub"><span>'+m+'</span><textarea rows="2" placeholder="Write or note your ideas…"></textarea></label>'}).join('')+'</div>'));
  b.appendChild(el('<div class="sb"><button class="btn">'+(ex.btn||'Done')+'</button></div>'));$('.btn',b).onclick=function(){mark(ex.id)}}
 else if(t==='write'){var ta=el('<textarea class="notes" rows="'+(ex.rows||12)+'" placeholder="Write your answer here…"></textarea>');b.appendChild(ta);var wc=el('<div class="mist" style="margin:4px 0 8px">0 words'+(ex.min?' &middot; aim for at least '+ex.min:'')+'</div>');b.appendChild(wc);
  ta.oninput=function(){var n=(ta.value.trim().match(/\S+/g)||[]).length;wc.textContent=n+' words'+(ex.min?' · aim for at least '+ex.min:'')};
  b.appendChild(el('<div class="sb"><button class="btn">Finished writing</button><span class="fb"></span></div>'));
  var mo=ex.model?el('<div class="model" style="display:none"></div>'):null;if(mo)b.appendChild(mo);
  $('.btn',b).onclick=function(){var n=(ta.value.trim().match(/\S+/g)||[]).length;if(n<20){$('.fb',b).textContent='Write your answer first (at least a few sentences).';return}if(mo)need(ex,[0],function(){mo.innerHTML=ex.text;mo.style.display='block';$('.fb',b).textContent='Now compare your answer with the model below.';mark(ex.id)},$('.sb',b));else mark(ex.id)}}
 else if(t==='cue'){b.appendChild(el('<div class="card cue">'+ex.cue+'</div>'));
  b.appendChild(el('<div class="timer"><button class="btn sm tm">&#9201; Start 1-minute preparation</button><b class="tv">1:00</b></div><textarea class="notes" rows="3" placeholder="Make some notes here…"></textarea>'));
  var tm=null,bt=$('.tm',b),v=$('.tv',b);bt.onclick=function(){clearInterval(tm);var t=60,ph='prep';bt.textContent='Preparing…';v.classList.remove('go');v.textContent='1:00';tm=setInterval(function(){t--;if(t<=0){if(ph==='prep'){ph='talk';t=120;bt.textContent='Now speak! Press Record';v.classList.add('go')}else{clearInterval(tm);v.textContent='0:00';bt.textContent='Time is up – start again';v.classList.remove('go');return}}v.textContent=Math.floor(t/60)+':'+('0'+t%60).slice(-2)},1000)};
  recorder(b);b.appendChild(el('<div class="sb"><button class="btn">I have practised</button></div>'));$$('.btn',b).pop().onclick=function(){mark(ex.id)}}
 else if(t==='checklist'){b.appendChild(el('<div>'+ex.items.map(function(x){return '<label class="chk"><input type="checkbox"> '+x+'</label>'}).join('')+'</div>'));
  b.appendChild(el('<div class="sb"><button class="btn">Finished</button><span class="fb"></span></div>'));$('.btn',b).onclick=function(){var n=$$('input:checked',b).length;$('.fb',b).textContent=n+' / '+ex.items.length+' ticked'+(n<ex.items.length?' – try again and improve the rest.':' – excellent!');mark(ex.id)}}
 else if(t==='speak'){ /* free speaking practice with recorder */
  b.appendChild(el('<div class="card">'+(ex.prompt||'')+'</div>'));recorder(b);b.appendChild(el('<div class="sb"><button class="btn">I have practised</button></div>'));$$('.btn',b).pop().onclick=function(){mark(ex.id)}}
 else if(t==='read'){ b.appendChild(el('<div class="card ctx">'+ex.html+'</div>'));b.appendChild(el('<div class="sb"><button class="btn">I have read it</button></div>'));$$('.btn',b).pop().onclick=function(){mark(ex.id)}}
 (ex.after||[]).forEach(function(c){b.insertAdjacentHTML('beforeend',callout(c[0],c[1]))});
 if(ex.script)scriptBox(b,SCR[ex.script]);
 return e}
U.sections.forEach(function(s,i){var P=$('#s'+(i+1));s.ex.forEach(function(ex){buildEx(P,ex)})});

function marked(box){var root=document.head,s=root.getSelection?root.getSelection():window.getSelection(),g=null;if(!s)return null;
 try{if(s.getComposedRanges&&!root.getSelection){var q=s.getComposedRanges({shadowRoots:[root]})[0];if(q){g=globalThis.document.createRange();g.setStart(q.startContainer,q.startOffset);g.setEnd(q.endContainer,q.endOffset)}}else if(s.rangeCount)g=s.getRangeAt(0)}catch(e){}
 return g&&box.contains(g.commonAncestorContainer)&&g.toString().trim()?g:null}
function cdiReading(P,T){
 var host=el('<div class="cdiwrap"></div>');P.appendChild(host);
 if(T.tt)host.appendChild(el(callout('tt',T.tt)));
 var stage=el('<div></div>');host.appendChild(stage);
 var timerH=null,wrap=null;
 var COUNT=T.ex.reduce(function(a,e){return a+(e.type==='pick'?e.need:e.type==='gaps'?e.items.reduce(function(b,i){return b+i.g},0):e.type==='form'?e.g:e.items.length)},0);
 function start(){
  stage.innerHTML='';
  stage.appendChild(el('<div class="cdi-start"><h3>Reading test &middot; computer-delivered layout</h3><p>'+COUNT+' questions &middot; 20 minutes &middot; passage on the left, questions on the right.<br>Highlight text in the passage, flag questions, use <b>Review</b>, then <b>Submit</b> to see your band score.</p><button type="button">Start the test</button></div>'));
  $('button',stage).onclick=function(){build(null)}}
 function build(old){
  if(timerH)clearInterval(timerH);
  stage.innerHTML='';
  var tmp=el('<div></div>');tmp.innerHTML=T.pre;
  var lead=$('p.lead',tmp),instr=lead?lead.innerHTML:'You should spend about 20 minutes on the questions below, which are based on the Reading Passage.';if(lead)lead.parentNode.removeChild(lead);
  var title=((U.title||'')+'');
  var d=el('<div class="cdi"><div class="hd"><div><div class="bn">Mr.Ikromov&rsquo;s IELTS</div><div class="bs">Academic Reading &bull; Passage Practice &bull; Unit '+((document.title.match(/Unit\s*(\d+)/)||[])[1]||'')+' &mdash; '+esc(title)+'</div></div><div class="hr"><button class="ib" data-a="-" title="Smaller text">A&minus;</button><button class="ib" data-a="+" title="Larger text">A+</button><button class="ib" data-a="d" title="Dark mode">&#9790;</button><button class="ib" data-a="f" title="Flagged / review">&#9873;</button><button class="ib" data-a="fs" title="Hide the browser bars (true full screen)">&#9974;</button><button class="ib x" data-a="x" title="Leave the test screen (the timer keeps running)">&#10005; Exit</button><div class="tm">20:00</div></div></div><div class="bd"><div class="ps"><div class="pi">'+instr+'</div><div class="pc"></div></div><div class="dv"></div><div class="qsx"></div></div><div class="ft"><div class="fn"></div><button class="rv" type="button">Review</button><button class="cdib" type="button">&#10003; Submit</button></div><div class="mdl" data-m="rv"><div class="mb"><h2>Review your answers</h2><p style="font-size:14px;color:#6b7280">Click a question number to jump to it. Green = answered, red dot = flagged.</p><div class="rg"></div><div class="mbb"><button class="cdib" type="button" data-c="1">Close</button></div></div></div><div class="mdl" data-m="rs"><div class="mb"><h2>Test submitted</h2><p style="font-size:13px;color:#6b7280">Time spent: <span class="ts"></span></p><div class="sh"><div class="big">0</div><div class="of"></div><div class="bandx"></div><div class="vd"></div></div><h3 style="color:#d97706;margin:0 0 8px">Your answers</h3><div class="al"></div><div class="mbb"><button class="cdib" type="button" data-c="1">Close</button><button class="cdib" type="button" data-r="1">Try again</button></div></div></div><div class="hp"><button class="hl1"></button><button class="hl2"></button><button class="hl3"></button></div></div>');
  stage.appendChild(d);wrap=d;
  $('.hd',d).insertAdjacentHTML('afterend','<div class="pbar"><span class="pt"><b>Reading Passage</b> &middot; passage on the left, questions on the right. Drag the bar in the middle to resize.</span><span class="tabs"><button type="button" class="on" data-t="p">Passage</button><button type="button" data-t="q">Questions</button></span></div>');
  $$('.pbar .tabs button',d).forEach(function(b){b.onclick=function(){$$('.pbar .tabs button',d).forEach(function(x){x.classList.toggle('on',x===b)});d.classList.toggle('sq',b.dataset.t==='q')}});
  var resume=el('<div class="cdi-start" style="display:none"><h3>Test in progress</h3><p>Your answers are saved and the timer is still running.</p><button type="button" class="rs">Return to the test</button></div>');stage.insertBefore(resume,d);
  $('button',resume).onclick=function(){cdiFull(true)};
  function cdiFull(on,calm){d.style.display=on?'':'none';resume.style.display=on?'none':'';d.classList.toggle('full',on);document.documentElement.classList.toggle('cdi-on',on);if(!on){if(globalThis.document.fullscreenElement)try{globalThis.document.exitFullscreen()}catch(e){};if(!calm)resume.scrollIntoView({block:'center'})}}
  wrap.cdiFull=cdiFull;cdiFull(true);
  $('.pc',d).innerHTML=tmp.innerHTML;
  var QX=$('.qsx',d),Q=[],groups=[],n=0;
  function addQ(g,o){n++;o.n=n;o.g=g;o.i=Q.filter(function(x){return x.g===g}).length;Q.push(o);return n}
  T.ex.forEach(function(ex,gi){
   var g={ex:ex,flag:false,first:n+1,qs:[]};groups.push(g);
   var gd=el('<div class="qg"><div class="qgh"><div class="qgt"></div><button class="fg" type="button" title="Flag for review">&#9873;</button></div><div class="qgi">'+(ex.head||'')+'</div><div class="qgb"></div></div>');
   QX.appendChild(gd);var gb=$('.qgb',gd);g.el=gd;
   if(ex.box)gb.appendChild(el('<div class="box">'+ex.box.map(function(w){return '<span>'+w+'</span>'}).join('')+'</div>'));
   if(ex.pre)gb.insertAdjacentHTML('beforeend',ex.pre);
   var t=ex.type;
   if(t==='choice'){
    ex.items.forEach(function(it,i){var q=addQ(g,{}),opts=it.o||ex.opts,row=el('<div class="qr"><span class="qn">'+q+'</span><div class="qt"></div></div>');$('.qt',row).innerHTML='<div>'+it.q.replace(/^\d+\s+/,'')+'</div>';
     var QQ=Q[Q.length-1];QQ.cdisp=function(){var cor=opts.filter(function(o){return o[0]===it.a})[0];return (it.o?cor[0]+' &ndash; ':'')+cor[1]};QQ.row=row;
     if(it.o&&it.o.length<=5){$('.qt',row).insertAdjacentHTML('beforeend',opts.map(function(o){return '<label class="mo"><input type="radio" name="q'+q+'" value="'+o[0]+'"><span><b>'+o[0]+'</b> '+o[1]+'</span></label>'}).join(''));QQ.get=function(){var c=$('input:checked',row);return c?c.value:''};QQ.ok=function(){return QQ.get()===it.a};QQ.udisp=function(){var v=QQ.get(),f=opts.filter(function(o){return o[0]===v})[0];return v?v+' &ndash; '+(f?f[1]:''):''}}
     else{var sel=el('<select><option value="">Choose&hellip;</option>'+opts.map(function(o){return '<option value="'+o[0]+'">'+(it.o?o[0]+' &ndash; ':'')+o[1]+'</option>'}).join('')+'</select>');row.appendChild(sel);QQ.get=function(){return sel.value};QQ.ok=function(){return sel.value===it.a};QQ.udisp=function(){var f=opts.filter(function(o){return o[0]===sel.value})[0];return sel.value?(f?(it.o?f[0]+' &ndash; ':'')+f[1]:sel.value):''}}
     gb.appendChild(row)})}
   else if(t==='classify'){
    var dnd=ex.opts.every(function(o){return /^[ivx]+$/i.test(o[0])})&&ex.opts.length>=ex.items.length;
    var armed=null,chips={};
    if(dnd){var pool=el('<div class="ch"></div>');ex.opts.forEach(function(o){var c=el('<div class="chip" draggable="true" data-k="'+o[0]+'"><b>'+o[0]+'</b><span>'+o[1].replace(/^[ivx]+\s*/i,'')+'</span></div>');chips[o[0]]=c;pool.appendChild(c);
      c.addEventListener('dragstart',function(e){e.dataTransfer.setData('text/plain',o[0])});
      c.addEventListener('click',function(){if(c.classList.contains('used'))return;$$('.chip.armed',pool).forEach(function(x){x.classList.remove('armed')});if(armed===o[0]){armed=null;return}armed=o[0];c.classList.add('armed')})});gb.appendChild(pool)}
    ex.items.forEach(function(it,i){var q=addQ(g,{}),QQ=Q[Q.length-1];
     var row=el('<div class="qr"><span class="qn">'+q+'</span><div class="qt"><b></b></div></div>');$('b',row).innerHTML=it[0].replace(/^\d+\s+/,'');QQ.row=row;QQ.cdisp=function(){return ex.opts.filter(function(p){return p[0]===it[1]})[0][1]};
     if(dnd){var dz=el('<div class="dz">Drag or click a heading here</div>');var val='';
      function place(k){if(val)chips[val].classList.remove('used');ex.items.forEach(function(x,j){});val=k;chips[k].classList.add('used');chips[k].classList.remove('armed');dz.innerHTML='<span class="pl"><b>'+k+'</b> '+ex.opts.filter(function(p){return p[0]===k})[0][1].replace(/^[ivx]+\s*/i,'').slice(0,46)+'<button type="button">&times;</button></span>';$('button',dz).onclick=function(e){e.stopPropagation();chips[val].classList.remove('used');val='';dz.innerHTML='Drag or click a heading here';upd()};upd()}
      dz.addEventListener('dragover',function(e){e.preventDefault();dz.classList.add('over')});dz.addEventListener('dragleave',function(){dz.classList.remove('over')});
      dz.addEventListener('drop',function(e){e.preventDefault();dz.classList.remove('over');var k=e.dataTransfer.getData('text/plain');if(k&&chips[k]&&!chips[k].classList.contains('used'))place(k)});
      dz.addEventListener('click',function(){if(armed&&chips[armed]&&!chips[armed].classList.contains('used')){var k=armed;armed=null;place(k)}});
      row.appendChild(dz);QQ.put=function(k){if(chips[k])place(k)};QQ.get=function(){return val};QQ.ok=function(){return val===it[1]};QQ.udisp=function(){return val?val+' &ndash; '+ex.opts.filter(function(p){return p[0]===val})[0][1].replace(/^[ivx]+\s*/i,''):''}}
     else{var s2=el('<select><option value="">&ndash;</option>'+ex.opts.map(function(p){return '<option value="'+p[0]+'">'+p[1]+'</option>'}).join('')+'</select>');row.appendChild(s2);QQ.get=function(){return s2.value};QQ.ok=function(){return s2.value===it[1]};QQ.udisp=function(){var f=ex.opts.filter(function(p){return p[0]===s2.value})[0];return f?f[1]:''}}
     gb.appendChild(row)})}
   else if(t==='gaps'||t==='form'){
        var items=ex.items;function shown(a){return a[0]+(a.length>1?' ('+a.slice(1,3).join(' / ')+')':'')}function fits(a,v){return !!v&&a.some(function(x){return norm(x)===norm(v)})}
    if(t==='gaps'){items.forEach(function(it){var row=el('<div class="qr"><div class="qt"></div></div>'),k=0,h=it.h.replace(/^\d+\s+/,'');var qd=$('.qt',row);
      h=h.replace(/\{\}/g,function(){var q=addQ(g,{}),QQ=Q[Q.length-1],at=k++;QQ.row=row;QQ.cdisp=function(){return shown(it.a[at])};
        QQ.get=function(){var i=$('input[data-q="'+q+'"]',row);return i?i.value.trim():''};QQ.ok=function(){return fits(it.a[at],QQ.get())};QQ.udisp=function(){return esc(QQ.get())};
        return '<span class="qn">'+q+'</span> <input type="text" data-q="'+q+'" autocomplete="off" autocapitalize="off" spellcheck="false">'});
      qd.innerHTML=h;gb.appendChild(row)})}
    else{var k2=0,fh=ex.html.replace(/\{\}/g,function(){var q=addQ(g,{}),QQ=Q[Q.length-1],at=k2++;QQ.cdisp=function(){return shown(ex.answers[at])};
        QQ.get=function(){var i=$('input[data-q="'+q+'"]',gb);return i?i.value.trim():''};QQ.ok=function(){return fits(ex.answers[at],QQ.get())};QQ.udisp=function(){return esc(QQ.get())};
        return '<span class="qn">'+q+'</span> <input type="text" data-q="'+q+'" style="min-width:'+((ex.widths&&ex.widths[q-g.first])||130)+'px" autocomplete="off" autocapitalize="off" spellcheck="false">'});
      var fd=el('<div class="qgf" style="line-height:2.3"></div>');fd.innerHTML=fh;gb.appendChild(fd);Q.filter(function(x){return x.g===g}).forEach(function(x){x.row=fd})}}
   else if(t==='pick'){
    var want=ex.need,L='ABCDEFGHIJ',pd=el('<div></div>');
    ex.items.forEach(function(x,i){pd.appendChild(el('<label class="mo"><input type="checkbox" value="'+i+'"><span><b>'+L[i]+'</b> '+x[0]+'</span></label>'))});gb.appendChild(pd);
    var slots=[];for(var s=0;s<want;s++){(function(s){var q=addQ(g,{}),QQ=Q[Q.length-1];QQ.row=pd;slots.push(QQ);
      function ticked(){return $$('input:checked',pd).map(function(c){return +c.value})}
      function good(){return ticked().filter(function(i){return ex.items[i][1]})}
      QQ.get=function(){return ticked().length>s?'x':''};QQ.ok=function(){return good().length>s};
      QQ.udisp=function(){return ticked().map(function(i){return L[i]}).join(', ')};
      QQ.cdisp=function(){return ex.items.map(function(x,i){return x[1]?L[i]:''}).filter(Boolean).join(', ')+' (any order)'}})(s)}
    $$('input',pd).forEach(function(c){c.addEventListener('change',function(){var k=$$('input:checked',pd).length;$$('input',pd).forEach(function(b){if(!b.checked)b.disabled=k>=want});upd()})})}
   g.last=n;
   var qt=$('.qgt',gd);qt.textContent=(g.last===g.first?'Question '+g.first:'Questions '+g.first+'\u2013'+g.last);
   $('.fg',gd).onclick=function(){g.flag=!g.flag;this.classList.toggle('on',g.flag);upd()}})
  var TOT=n;if(!lead)$('.pi',d).innerHTML='You should spend about 20 minutes on <b>Questions 1&ndash;'+TOT+'</b>, which are based on the Reading Passage.';
  $('.of',d).textContent='out of '+TOT;
  var nav=$('.fn',d);Q.forEach(function(q){var b=el('<button class="nb" type="button">'+q.n+'</button>');b.onclick=function(){go(q)};nav.appendChild(b);q.nb=b});
  function go(q){if(!d.classList.contains('sq')&&window.innerWidth<=820){var tb=$$('.pbar .tabs button',d)[1];if(tb)tb.click()}var t=q.row||q.g.el;t.scrollIntoView({behavior:'smooth',block:'center'})}
  function answered(q){return !!q.get()}
  function keep(){if(!quiet)on.keep({test:{f:$$('input,select',QX).map(function(x){return x.type==='checkbox'||x.type==='radio'?(x.checked?1:0):x.value}),h:Q.map(function(q){return q.put?q.get():''}),fl:groups.map(function(g){return g.flag?1:0}),left:left,secs:secs(),sub:done?1:0}})}
  function secs(){return Math.floor(((done?t1:Date.now())-t0)/1000)}
  function upd(){keep();Q.forEach(function(q){q.nb.classList.toggle('an',answered(q));q.nb.classList.toggle('fl',q.g.flag)})}
  d.addEventListener('input',upd);d.addEventListener('change',upd);
  /* header actions */
  var scale=1;
  $$('.ib',d).forEach(function(b){b.onclick=function(){var a=b.dataset.a;
   if(a==='d')d.classList.toggle('dark');
   else if(a==='+'){scale=Math.min(1.4,scale+.1);d.style.fontSize=(16*scale)+'px'}
   else if(a==='-'){scale=Math.max(.8,scale-.1);d.style.fontSize=(16*scale)+'px'}
   else if(a==='f')openRv();
   else if(a==='fs'){if(globalThis.document.fullscreenElement)globalThis.document.exitFullscreen();else if(d.requestFullscreen)d.requestFullscreen()}
   else if(a==='x'){cdiFull(false)}}});
  function openRv(){var g2=$('.rg',d);g2.innerHTML='';Q.forEach(function(q){var c=el('<button class="nb'+(answered(q)?' an':'')+(q.g.flag?' fl':'')+'" type="button">'+q.n+'</button>');c.onclick=function(){$('[data-m=rv]',d).style.display='none';go(q)};g2.appendChild(c)});$('[data-m=rv]',d).style.display='flex'}
  $('.rv',d).onclick=openRv;
  $$('[data-c]',d).forEach(function(b){b.onclick=function(){b.closest('.mdl').style.display='none'}});
  $('[data-r]',d).onclick=function(){document.documentElement.classList.remove('cdi-on');start();var b=$('.cdi-start button',stage);if(b)b.click()};
  /* timer */
  var left=old?old.left:1200,t0=Date.now()-(old?old.secs*1000:0),t1=0,tm=$('.tm',d),done=false;
  function tick(){var m=Math.floor(left/60),s=left%60;tm.textContent=(m<10?'0':'')+m+':'+(s<10?'0':'')+s;tm.classList.toggle('low',left<=180);if(left<=0){clearInterval(timerH);return}left--;if(left%10===0)keep()}
  
  /* submit */
  function band(p){return p>=.93?9:p>=.86?8.5:p>=.79?8:p>=.71?7.5:p>=.64?7:p>=.57?6.5:p>=.5?6:p>=.43?5.5:p>=.36?5:p>=.29?4.5:p>=.21?4:0}
  var asking=false;
  function submit(){if(done){$('[data-m=rs]',d).style.display='flex';return}
   if(T.ex.every(function(e){return (HAVE[e.id]||{}).all})){finish();return}
   if(asking)return;asking=true;var sub=$('.cdib',$('.ft',d)),was2=sub.textContent,w={};T.ex.forEach(function(e){w[e.id]='all'});sub.textContent='Checking…';
   on.ask(w).then(function(a){if(gone)return;asking=false;sub.textContent=was2;T.ex.forEach(function(e){fill(e,a[e.id]);HAVE[e.id].all=1});finish()},
    function(){if(gone)return;asking=false;sub.textContent=was2;alert('Your test could not be checked. Look at your internet connection and press Submit again. Your answers are saved.')})}
  function finish(){if(done)return;done=true;t1=Date.now();clearInterval(timerH);
   groups.forEach(function(g){var e=g.ex;if(e.type==='pick'){var bx=$$('input',g.el);e.items.forEach(function(x,i){note(e.id,i,bx[i].checked?'1':'0',bx[i].checked===!!x[1])})}else Q.forEach(function(q){if(q.g===g)note(e.id,q.i,q.get(),q.ok())})});
   var sc=0,al=$('.al',d);al.innerHTML='';
   Q.forEach(function(q){var ok=q.ok();if(ok)sc++;var u=q.udisp();al.appendChild(el('<div class="ai'+(ok?'':' no')+'"><span class="ck">'+(ok?'\u2713':'\u2717')+'</span><b>Question '+q.n+':</b> '+(u||'(not answered)')+'<small>Correct answer: '+q.cdisp()+'</small></div>'))});
   $('.big',d).textContent=sc;var p=sc/TOT;$('.bandx',d).textContent='Band: '+band(p).toFixed(1);$('.vd',d).textContent=p>=.92?'Excellent!':p>=.7?'Very good!':p>=.5?'Good effort!':'Keep practising!';
   var el2=secs();$('.ts',d).textContent=Math.floor(el2/60)+'m '+(el2%60)+'s';
   $$('input,select',d).forEach(function(x){x.disabled=true});$$('.chip,.dz',d).forEach(function(x){x.style.pointerEvents='none'});
   T.ex.forEach(function(e){mark(e.id)});$('[data-m=rs]',d).style.display='flex';$('h3',resume).textContent='Test finished';$('p',resume).textContent='Your score: '+sc+' out of '+TOT+'. '+$('.bandx',d).textContent+'.';$('.rs',resume).textContent='See your answers';keep()}
  $('.cdib',$('.ft',d)).onclick=function(){if(done){submit();return}if(confirm('Submit the test? You cannot change your answers afterwards.'))submit()};
  /* divider */
  var dv=$('.dv',d),ps=$('.ps',d),qs=$('.qsx',d),drag=false;
  dv.addEventListener('mousedown',function(){drag=true;dv.classList.add('dr');document.body.style.userSelect='none'});
  document.addEventListener('mouseup',function(){drag=false;dv.classList.remove('dr');document.body.style.userSelect=''});
  document.addEventListener('mousemove',function(e){if(!drag)return;var r=$('.bd',d).getBoundingClientRect(),p=(e.clientX-r.left)/r.width;if(p>.15&&p<.85){ps.style.flex='0 0 '+(p*100)+'%';qs.style.flex='0 0 '+((1-p)*100-1)+'%'}});
  /* highlighter */
  var hp=$('.hp',d),rng=null;
  ps.addEventListener('mouseup',function(){rng=marked(ps);if(rng){var r=rng.getBoundingClientRect(),o=document.documentElement.getBoundingClientRect();hp.style.left=(r.left-o.left)+'px';hp.style.top=Math.max(4,r.top-o.top-36)+'px';hp.style.display='flex'}else hp.style.display='none'});
  $$('button',hp).forEach(function(b,i){b.onmousedown=function(e){e.preventDefault()};b.onclick=function(){if(!rng)return;var sp=document.createElement('span');sp.className='hl'+(i+1);try{rng.surroundContents(sp)}catch(e){}hp.style.display='none';window.getSelection().removeAllRanges()}});
  if(old){$$('input,select',QX).forEach(function(x,i){var v=old.f[i];if(v===undefined)return;if(x.type==='checkbox'||x.type==='radio')x.checked=!!v;else x.value=v});
   Q.forEach(function(q,i){if(q.put&&old.h[i])q.put(old.h[i])});
   groups.forEach(function(g,i){g.flag=!!(old.fl||[])[i];$('.fg',g.el).classList.toggle('on',g.flag);
    if(g.ex.type==='pick'){var k=$$('input:checked',g.el).length,want=g.ex.need;$$('input',g.el).forEach(function(b){if(!b.checked)b.disabled=k>=want})}});
   if(old.sub){submit();t1=t0+old.secs*1000;$('.ts',d).textContent=Math.floor(old.secs/60)+'m '+(old.secs%60)+'s';$('[data-m=rs]',d).style.display='none'}
   cdiFull(false,true)}
  if(!done){tick();timerH=setInterval(tick,1000)}
  upd()}
 start();if(was.test)build(was.test)}

(function(){var P=$('#sT');if(!P||!U.test.ex.length)return;if(U.test.kind==='Reading'){cdiReading(P,U.test);return}if(U.test.pre)P.insertAdjacentHTML('beforeend',U.test.pre);(U.test.tt?[U.test.tt]:[]).forEach(function(t){P.insertAdjacentHTML('beforeend',callout('tt',t))});U.test.ex.forEach(function(ex){var e=buildEx(P,ex)})})();
function spl(N,t){var k=Math.max(1,Math.round(N/t)),b=Math.floor(N/k),r=N-b*k,a=[];for(var i=0;i<k;i++)a.push(b+(i<r?1:0));return a}
/* ===== Word matching ===== */
(function(){var W=words,host=$('#match');
 var mode='en',rounds=[],ri=0,doneR={};
 function shuffle(a){return a.slice().sort(function(){return Math.random()-.5})}
 function makeRounds(){var ws=shuffle(W),sizes=spl(ws.length,6),i=0;rounds=sizes.map(function(n){var r=ws.slice(i,i+n);i+=n;return r});ri=0;doneR={}}
 function derange(a){var r,tries=0;do{r=shuffle(a);tries++}while(tries<200&&r.some(function(x,i){return x===a[i]||(i>0&&r[i-1]===a[i-1]&&false)}));return r}
 var W_UZ={};W.forEach(function(w){W_UZ[w[1]]=w[6]});
 function kept(i){if(!quiet)on.keep({wm:{r:rounds.map(function(r){return r.map(function(w){return w[1]})}),i:i,m:mode,d:Object.keys(doneR)}})}
 function over(t){host.innerHTML='';var d=el('<div class="fb"><b class="ok">All '+W.length+' '+t+'. Excellent!</b> <button class="btn ghost sm">Play again</button></div>');$('button',d).onclick=function(){makeRounds();render()};host.appendChild(d)}
 function render(){kept(ri);
  var R=rounds[ri];host.innerHTML='';
  var top=el('<div class="mtop"><div class="seg"><button data-m="en">Word &harr; English meaning</button><button data-m="uz">Word &harr; O‘zbekcha</button></div><b>Round '+(ri+1)+' / '+rounds.length+'</b></div>');host.appendChild(top);
  $$('.seg button',top).forEach(function(b){b.classList.toggle('on',b.dataset.m===mode);b.onclick=function(){mode=b.dataset.m;render()}});
  var grid=el('<div class="mgrid"><div class="mcol"></div><div class="mcol"></div></div>');host.appendChild(grid);
  var L=grid.children[0],Rr=grid.children[1],sel=null,left=R.length;
  var txt=function(w){return mode==='en'?w[3]:W_UZ[w[1]]};
  R.forEach(function(w){var b=el('<button class="mi"></button>');b.textContent=w[1];b.dataset.w=w[1];L.appendChild(b)});
  derange(R).forEach(function(w){var b=el('<button class="mi d"></button>');b.textContent=txt(w);b.dataset.w=w[1];Rr.appendChild(b)});
  var info=el('<div class="fb" style="margin-top:8px"></div>');host.appendChild(info);
  function pick(b,side){if(b.disabled)return;
   if(side==='L'){$$('.mi',L).forEach(function(x){x.classList.remove('sel')});b.classList.add('sel');sel=b;return}
   if(!sel){info.textContent='First tap a word on the left.';return}
   if(sel.dataset.w===b.dataset.w){sel.classList.remove('sel');sel.classList.add('good');b.classList.add('good');sel.disabled=b.disabled=true;sel=null;left--;info.textContent='';
    if(!left){doneR[ri]=1;kept(Math.min(ri+1,rounds.length-1));var n=Object.keys(doneR).length;info.innerHTML='<b class="ok">Round complete!</b> ';
     if(ri<rounds.length-1){var nb=el('<button class="btn sm">Next round &rarr;</button>');nb.onclick=function(){ri++;render()};info.appendChild(nb)}
     else{info.innerHTML='<b class="ok">All '+W.length+' words matched. Excellent!</b> ';var ag=el('<button class="btn ghost sm">Play again</button>');ag.onclick=function(){makeRounds();render()};info.appendChild(ag)}
     if(n===rounds.length)mark('wm')}}
   else{b.classList.add('bad');var bb=b;setTimeout(function(){bb.classList.remove('bad')},700);info.textContent='Not quite – try again.'}}
  $$('.mi',L).forEach(function(b){b.onclick=function(){pick(b,'L')}});$$('.mi',Rr).forEach(function(b){b.onclick=function(){pick(b,'R')}})}
 var o=was.wm;if(o&&o.r&&o.r.reduce(function(a,x){return a+x.length},0)===W.length){var by={};W.forEach(function(w){by[w[1]]=w});rounds=o.r.map(function(x){return x.map(function(y){return by[y]})});ri=o.i;mode=o.m||'en';o.d.forEach(function(x){doneR[x]=1})}else makeRounds();render();if(o&&Object.keys(doneR).length===rounds.length)over('words matched')})();

/* ===== Sentence matching ===== */
(function(){var W=words,S=sent,host=$('#smatch');
 var rounds=[],ri=0,doneR={};
 function shuffle(a){return a.slice().sort(function(){return Math.random()-.5})}
 function derange(a){var r,t=0;do{r=shuffle(a);t++}while(t<200&&r.some(function(x,i){return x===a[i]}));return r}
 function makeRounds(){var ws=shuffle(W.map(function(w){return w[1]})),sizes=spl(ws.length,5),i=0;rounds=sizes.map(function(n){var r=ws.slice(i,i+n);i+=n;return r});ri=0;doneR={}}
 function kept(i){if(!quiet)on.keep({ws:{r:rounds,i:i,d:Object.keys(doneR)}})}
 function over(t){host.innerHTML='';var d=el('<div class="fb"><b class="ok">All '+W.length+' '+t+'. Excellent!</b> <button class="btn ghost sm">Play again</button></div>');$('button',d).onclick=function(){makeRounds();render()};host.appendChild(d)}
 function render(){kept(ri);var R=rounds[ri];host.innerHTML='';
  host.appendChild(el('<div class="mtop"><span class="mist">Read each sentence, then choose the word that completes it.</span><b>Round '+(ri+1)+' / '+rounds.length+'</b></div>'));
  var grid=el('<div class="sgrid"><div class="scol"></div><div class="wcol"></div></div>');host.appendChild(grid);
  var L=grid.children[0],Rr=grid.children[1],sel=null,left=R.length;
  R.forEach(function(w,i){var b=el('<button class="si"><span class="qn">'+(i+1)+'</span><span class="stx"></span></button>');b.dataset.w=w;var parts=S[w].split('___');$('.stx',b).innerHTML=esc(parts[0])+'<span class="gap">_______</span>'+esc(parts[1]);L.appendChild(b)});
  derange(R).forEach(function(w){var b=el('<button class="mi"></button>');b.textContent=w;b.dataset.w=w;Rr.appendChild(b)});
  var info=el('<div class="fb" style="margin-top:8px"></div>');host.appendChild(info);
  function pickS(b){if(b.disabled)return;$$('.si',L).forEach(function(x){x.classList.remove('sel')});b.classList.add('sel');sel=b}
  function pickW(b){if(b.disabled)return;if(!sel){info.textContent='First tap a sentence on the left.';return}
   if(sel.dataset.w===b.dataset.w){sel.classList.remove('sel');sel.classList.add('good');b.classList.add('good');var g=$('.gap',sel);g.textContent=b.dataset.w;g.classList.add('filled');sel.disabled=b.disabled=true;sel=null;left--;info.textContent='';
    if(!left){doneR[ri]=1;kept(Math.min(ri+1,rounds.length-1));var n=Object.keys(doneR).length;info.innerHTML='<b class="ok">Round complete!</b> ';
     if(ri<rounds.length-1){var nb=el('<button class="btn sm">Next round &rarr;</button>');nb.onclick=function(){ri++;render()};info.appendChild(nb)}
     else{info.innerHTML='<b class="ok">All '+W.length+' sentences completed. Excellent!</b> ';var ag=el('<button class="btn ghost sm">Play again</button>');ag.onclick=function(){makeRounds();render()};info.appendChild(ag)}
     if(n===rounds.length)mark('ws')}}
   else{b.classList.add('bad');setTimeout(function(){b.classList.remove('bad')},700);info.textContent='Not quite – read the sentence again and think about the meaning.'}}
  $$('.si',L).forEach(function(b){b.onclick=function(){pickS(b)}});$$('.mi',Rr).forEach(function(b){b.onclick=function(){pickW(b)}})}
 var o=was.ws;if(o&&o.r&&o.r.reduce(function(a,x){return a+x.length},0)===W.length){rounds=o.r;ri=o.i;o.d.forEach(function(x){doneR[x]=1})}else makeRounds();render();if(o&&Object.keys(doneR).length===rounds.length)over('sentences completed')})();

/* Wordlist */
(function(){var W=words,P=$('#s0');var idx=Math.min(was.card||0,W.length-1),seen={};
 var groups=[];W.forEach(function(w,i){if(groups.indexOf(w[0])<0)groups.push(w[0])});
 P.innerHTML='<div class="gtabs"></div><div class="cv"><div class="cvtop"><span class="cvg"></span><b class="cvn"></b></div><div class="fc big"></div><div class="cvbar"><i></i></div><div class="cvnav"><button class="btn ghost" id="cvp">&larr; Back</button><button class="btn ghost" id="cvf">&#8635; Flip</button><button class="btn" id="cvx">Next &rarr;</button></div><p class="lead" style="text-align:center;margin:8px 0 0;font-size:13px">Tap the card to flip it &middot; &larr; &rarr; keys also work</p></div>';
 var gt=$('.gtabs',P);groups.forEach(function(g){var b=el('<button class="gt"></button>');b.textContent=g;b.onclick=function(){idx=W.findIndex(function(w){return w[0]===g});draw()};gt.appendChild(b)});
 var fc=$('.fc',P);
 function draw(){var w=W[idx];seen[idx]=1;if(!quiet)on.keep({card:idx});
  fc.classList.remove('flip');
  fc.innerHTML='<div class="in"><div class="f"><div class="w">'+esc(w[1])+(w[5]?' <span title="In the book wordlist" style="color:var(--saffron)">&#9733;</span>':'')+'</div><div class="ph">'+esc(w[2])+'</div><button class="sp" title="Listen">&#128266; listen</button><div class="hint">tap to see the meaning</div></div><div class="b"><div class="bw">'+esc(w[1])+'</div><b>'+esc(w[3])+'</b><div class="uz">&#127482;&#127487; '+esc(w[6])+'</div>'+(w[4]?'<em>“'+esc(w[4])+'”</em>':'')+'</div></div>';
  $('.cvg',P).textContent=w[0];$('.cvn',P).textContent=(idx+1)+' / '+W.length;$('.cvbar i',P).style.width=Math.round((idx+1)/W.length*100)+'%';
  $$('.gt',P).forEach(function(b){b.classList.toggle('on',b.textContent===w[0])});
  $('#cvp',P).disabled=idx===0;$('#cvx',P).innerHTML=idx===W.length-1?'Finished &#10003;':'Next &rarr;'}
 fc.onclick=function(ev){if(ev.target.closest('.sp')){speakWord(W[idx][1]);return}fc.classList.toggle('flip')};
 function go(d){var n=idx+d;if(n<0)return;if(n>=W.length){$('#match').scrollIntoView({behavior:'smooth'});return}idx=n;draw()}
 $('#cvp',P).onclick=function(){go(-1)};$('#cvx',P).onclick=function(){go(1)};$('#cvf',P).onclick=function(){fc.classList.toggle('flip')};
 document.addEventListener('keydown',function(e){if(!$('#p0').classList.contains('on'))return;if(/INPUT|TEXTAREA|SELECT/.test((e.target.tagName||'')))return;if(e.key==='ArrowRight')go(1);else if(e.key==='ArrowLeft')go(-1);else if(e.key===' '){e.preventDefault();fc.classList.toggle('flip')}});
 draw();
})();

/* ===== the work in progress: what is in every box, and whether Check was pressed ===== */
function boxes(e){return $$('input,select,textarea',e).filter(function(x){return !x.closest('.player')})}
function look(e){var t={};$$('.tf',e).forEach(function(x){var b=$('.sel',x);if(b)t[x.dataset.i]=b.dataset.v});
 return {f:boxes(e).map(function(x){return x.type==='checkbox'?(x.checked?1:0):x.value}),t:t,c:e._c?1:0}}
var work=Object.assign({},was.ex);
function shoot(e){var k=look(e),id=e.id.slice(2);if(k.c||Object.keys(k.t).length||k.f.some(Boolean))work[id]=k;else work[id]=undefined;on.keep({ex:Object.assign({},work)})}
$$('.ex').forEach(function(e){
 var go=$('.sb .btn:not(.ghost)',e),k=work[e.id.slice(2)];
 if(k){boxes(e).forEach(function(x,i){if(k.f[i]===undefined)return;if(x.type==='checkbox')x.checked=!!k.f[i];else x.value=k.f[i];if(x.tagName==='TEXTAREA'&&x.oninput)x.oninput()});
  Object.keys(k.t||{}).forEach(function(i){var b=$$('.tf[data-i="'+i+'"] button',e).filter(function(x){return x.dataset.v===k.t[i]})[0];if(b)b.click()});
  if(k.c&&go){go.click();e._c=1}}
 e.addEventListener('input',function(ev){if(ev.target.closest('.player'))return;e._c=0;shoot(e)});
 e.addEventListener('click',function(ev){var b=ev.target.closest('button');if(!b||b.closest('.player'))return;
  if(b===go)e._c=1;else if(b.closest('.tf')||b.closest('.sb'))e._c=0;else return;shoot(e)})});
bar();show($('#'+(was.page||'p0'))?was.page||'p0':'p0');quiet=false;
return function stop(){gone=true;if(curPlay)curPlay();if(window.speechSynthesis)window.speechSynthesis.cancel()}
}
