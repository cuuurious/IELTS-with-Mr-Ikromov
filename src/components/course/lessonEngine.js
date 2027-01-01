/* eslint-disable */
/*
 * The script of the 20 Intensive IELTS lessons (2026-12-29). It used to sit inside every lesson file; all 20 files
 * had exactly the same one. LessonScreen.jsx draws the lesson and runs it in the small world of portEnv.js, so
 * `document`, `window` and `localStorage` here only reach the lesson.
 *   env.data           { DATA, LANG } of the lesson. Answers are empty until the server has received that part.
 *   env.lesson.submit  (part, payload) -> promise of the answers and explanations of that part
 */
export default function run(env) {
  const { document, window, localStorage, setTimeout, clearTimeout, setInterval, clearInterval } = env;
  const { DATA, LANG } = env.data;
(function(){
document.querySelectorAll('.exam').forEach(function(e){document.body.appendChild(e)});
var LS=window.localStorage,PFX='mri_pb'+DATA.lesson+'_';
function sg(k){try{return LS.getItem(PFX+k)}catch(e){return null}}
function ss(k,v){try{LS.setItem(PFX+k,v)}catch(e){}}
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
/* tabs */
var order=['start','listen','read','write','speak','ans'];
function show(id){if(id==='ans')setTimeout(function(){if(window.dash)dash()},0);order.forEach(function(k){$('#p_'+k).classList.toggle('on',k===id);$('#t_'+k).classList.toggle('on',k===id)});ss('tab',id);window.scrollTo({top:0})}
order.forEach(function(k){$('#t_'+k).onclick=function(){show(k)}});
$$('[data-go]').forEach(function(b){b.onclick=function(){show(b.dataset.go)}});
function norm(s){return (s||'').toLowerCase().replace(/[£$€]/g,'').replace(/\s*%|\bper cent\b/g,' percent').replace(/[’‘]/g,"'").replace(/(\d),(\d)/g,'$1$2').replace(/[-–—]/g,' ').replace(/[.,;:!?"“”]/g,'').replace(/\s+/g,' ').trim()}
/* persistence */
$$('[data-save]').forEach(function(el){
 var id=el.dataset.save,v=sg(id);
 if(v!==null){ if(el.type==='checkbox'||el.type==='radio') el.checked=(v==='1'); else el.value=v }
 var ev=(el.type==='checkbox'||el.type==='radio'||el.tagName==='SELECT')?'change':'input';
 el.addEventListener(ev,function(){
  if(el.type==='radio'){ $$('input[name="'+el.name+'"]').forEach(function(r){ss(r.dataset.save,r.checked?'1':'0')}) }
  else if(el.type==='checkbox'){ss(id,el.checked?'1':'0'); if(el.dataset.grp)limit2(el)} else ss(id,el.value);
  pal();
 });
});
function limit2(el){
 var g=el.dataset.grp,n=g.split('_').length,all=$$('input[data-grp="'+g+'"]:checked');
 if(all.length>n){el.checked=false;ss(el.dataset.save,'0')}
}
/* keys */
var K=DATA.key,EI=DATA.either,PARTS=DATA.parts;
function eitherGroup(t,q){var g=EI[t]||[];for(var i=0;i<g.length;i++)if(g[i].indexOf(q)>=0)return g[i];return null}
function ctrl(t,q){return $('input.gap[data-t="'+t+'"][data-q="'+q+'"]')||$('select[data-t="'+t+'"][data-q="'+q+'"]')}
function getA(t,q){var e=ctrl(t,q);if(e)return e.value;var r=$('input[type=radio][name="'+t+q+'"]:checked');return r?r.value:''}
function chkSel(t,g){return $$('input[type=checkbox][data-grp="'+t+g.join('_')+'"]:checked').map(function(c){return c.value})}
function isAns(t,q){var g=eitherGroup(t,q);if(g)return chkSel(t,g).length>(g.indexOf(q));return norm(getA(t,q))!==''}
function mark(t,q){
 var alts=(K[t][q]||[]).map(norm),g=eitherGroup(t,q);
 if(g){var sel=chkSel(t,g),set=g.map(function(x){return norm(K[t][x][0])});
  var hit=sel.filter(function(v){return set.indexOf(norm(v))>=0}).length;return g.indexOf(q)<hit}
 var a=norm(getA(t,q)),sq=function(x){return /\d/.test(x)?x.replace(/ /g,''):x};return a!==''&&alts.map(sq).indexOf(sq(a))>=0;
}
/* ---------- state ---------- */
var FIN={L:sg('fin_L')==='1',R:sg('fin_R')==='1'};
var CH={L:{},R:{}};try{var c0=JSON.parse(sg('checked')||'{}');CH.L=c0.L||{};CH.R=c0.R||{}}catch(e){}
function saveCH(){ss('checked',JSON.stringify(CH))}
/* ---------- modal ---------- */
function modalOpen(h){var m=$('#modal');$('.body',m).innerHTML=h;m.classList.add('on')}
$('#modal .cl').onclick=function(){$('#modal').classList.remove('on')};
$('#modal').onclick=function(e){if(e.target===this)this.classList.remove('on')};
/* ---------- marking decorations ---------- */
/* mistake-review gate (Lesson 1 pilot: DATA.revgate). Every answer has an Explanation button; wrong ones must be marked understood. */
function RG(){return !!DATA.revgate}
function rvK(t,q){return 'rv_'+t+'_'+q}
function wrongQs(t){var a=[];for(var q=1;q<=40;q++)if(!CH[t][q])a.push(q);return a}
function rvCnt(t){var w=wrongQs(t),d=0;w.forEach(function(q){if(sg(rvK(t,q))==='1')d++});return [d,w.length]}
function rvDone(t){var c=rvCnt(t);return c[0]===c[1]}
function isDone(t){return !!FIN[t]&&(!RG()||rvDone(t))}
function xwCls(t,q){return 'xi xw'+(CH[t][q]?' okq':(sg(rvK(t,q))==='1'?' rvd':''))}
function xwTxt(t,q){return (!CH[t][q]&&sg(rvK(t,q))==='1')?'Reviewed ✓':'Explanation'}
function relabel(){$$('.xw').forEach(function(b){b.className=xwCls(b.dataset.t,b.dataset.q)+'';b.textContent=xwTxt(b.dataset.t,b.dataset.q)})}
function updDone(t){var tb=$('#t_'+(t==='L'?'listen':'read'));if(tb)tb.classList.toggle('done',isDone(t));progress();if(window.dash)dash()}
function openExpl(t,q){
 var ok=!!CH[t][q],h=DATA.expl[t][q]||'';
 if(RG()&&FIN[t]&&!ok){var r=sg(rvK(t,q))==='1';h+='<div class="rvb" id="rvb"><span>Did you understand why this was your mistake?</span> '+(r?'<b class="rvok">✓ Reviewed</b>':'<button class="btn sm rvyes" id="rvyes" disabled>Read the explanation · <span id="rvsec">10</span> s</button>')+'</div>'}
 modalOpen(h);
 clearInterval(window._rvT);
 var y=$('#rvyes');if(y){var left=10;window._rvT=setInterval(function(){var m=$('#modal');if(!m.classList.contains('on')||!$('#rvyes')){clearInterval(window._rvT);return}left--;if(left>0){$('#rvsec').textContent=left}else{clearInterval(window._rvT);y.disabled=false;y.textContent='Yes, I understand ✓'}},1000)}
 if(y)y.onclick=function(){if(y.disabled)return;ss(rvK(t,q),'1');$('#rvb').innerHTML='<span>Did you understand why this was your mistake?</span> <b class="rvok">✓ Reviewed</b>';relabel();updDone(t)};
}
function decorate(t,q,ok){
 var key0=norm((K[t][q]||[''])[0]);
 $$('.ca[data-t="'+t+'"][data-q="'+q+'"],.xi[data-t="'+t+'"][data-q="'+q+'"]').forEach(function(x){x.remove()});
 var wrap=document.createElement('span'),g=eitherGroup(t,q);
 if(!ok&&!g){var c=document.createElement('span');c.className='ca';c.dataset.t=t;c.dataset.q=q;c.textContent='✔ '+(K[t][q]||[]).join(' / ');wrap.appendChild(c)}
 var b=document.createElement('button');b.className='xi';b.dataset.t=t;b.dataset.q=q;b.title='Explanation';b.textContent='i';
 if(RG()){b.className=xwCls(t,q).replace(/^xi xw/,'xi xw');b.textContent=xwTxt(t,q)}
 b.onclick=function(){openExpl(t,q)};wrap.appendChild(b);
 var e=ctrl(t,q),rs=$$('input[type=radio][name="'+t+q+'"]');
 if(e){e.classList.remove('ok','bad');e.classList.add(ok?'ok':'bad');e.insertAdjacentElement('afterend',wrap);return}
 if(rs.length){
  rs.forEach(function(r){var l=r.closest('label');l.classList.remove('ok','bad','show');
   if(r.checked)l.classList.add(ok?'ok':'bad');
   if(!ok&&norm(r.value)===key0)l.classList.add('show')});
  var mq=rs[0].closest('.mq');
  if(mq)mq.querySelector('.qt').appendChild(wrap);else rs[0].closest('.tfb').appendChild(wrap);return;
 }
 if(g){
  var hb=$('[data-grpbox="'+t+g.join('_')+'"]'),set=g.map(function(x){return norm(K[t][x][0])});
  $$('input[type=checkbox]',hb).forEach(function(c){var l=c.closest('label');l.classList.remove('ok','bad','show');
   if(c.checked)l.classList.add(set.indexOf(norm(c.value))>=0?'ok':'bad');
   else if(set.indexOf(norm(c.value))>=0)l.classList.add('show')});
  if(g.indexOf(q)===0){var sp=document.createElement('div');sp.className='ca';sp.dataset.t=t;sp.dataset.q=q;sp.textContent='Correct answers: '+set.map(function(x){return x.toUpperCase()}).join(' and ');hb.appendChild(sp)}
  hb.appendChild(b);
 }
}
function band(t,n){var T=t==='L'?[[39,9],[37,8.5],[35,8],[32,7.5],[30,7],[26,6.5],[23,6],[18,5.5],[16,5],[13,4.5],[10,4]]:[[39,9],[37,8.5],[35,8],[33,7.5],[30,7],[27,6.5],[23,6],[19,5.5],[15,5],[13,4.5],[10,4]];
 for(var i=0;i<T.length;i++)if(n>=T[i][0])return T[i][1];return 'below 4'}
function gradeAll(t){var n=0;for(var q=1;q<=40;q++){var ok=mark(t,q);CH[t][q]=ok;if(ok)n++;}saveCH();return n}
function applyMarks(t){$$('.exam[data-t="'+t+'"] input,.exam[data-t="'+t+'"] select').forEach(function(e){e.disabled=true});
 for(var q=1;q<=40;q++){decorate(t,q,CH[t][q]);var p=$('#exam_'+t+' .qp[data-q="'+q+'"]');if(p){p.classList.remove('has');p.classList.add(CH[t][q]?'ok':'bad')}}}
/* ---------- exam ---------- */
var EX={L:{part:0,rem:null,iv:null,open:false,fin:false},R:{part:0,rem:null,iv:null,open:false,fin:false}};
function exam(t){return $('#exam_'+t)}
function pal(){
 ['L','R'].forEach(function(t){var n=0,per=[];
  PARTS[t].forEach(function(p,i){var c=0;for(var q=p[0];q<=p[1];q++){var a=isAns(t,q);if(a)c++;var el=$('#exam_'+t+' .qp[data-q="'+q+'"]');if(el&&!FIN[t])el.classList.toggle('has',a)}
   var cn=$('#exam_'+t+' .np[data-i="'+i+'"] .cnt');if(cn)cn.textContent=c+' of '+(p[1]-p[0]+1);n+=c});
  var sm=$('#sum'+t+'a');if(sm)sm.textContent=n+' of 40 answered'})}
function setPart(t,i,qs){
 var ex=exam(t);EX[t].part=i;
 $$('.epanel',ex).forEach(function(p,k){p.classList.toggle('on',k===i)});
 $$('.np',ex).forEach(function(p,k){p.classList.toggle('on',k===i)});
 var pr=PARTS[t][i];$('.epbar b',ex).textContent='Part '+(i+1);$('.epbar span',ex).textContent=(t==='L'?'Listen and answer questions ':'Read the text and answer questions ')+pr[0]+'–'+pr[1]+'.';
 var cur=$('.qp.cur',ex);if(cur)cur.classList.remove('cur');
 if(qs){var p=$('.qp[data-q="'+qs+'"]',ex);if(p){p.classList.add('cur');var tg=$('#exam_'+t+' .epanel.on [data-q="'+qs+'"]');if(tg){var host=tg.closest('.mq,.st,.bu,td,p,div.bl,div.s')||tg;host.scrollIntoView({block:'center',behavior:'smooth'});if(tg.focus&&tg.tagName!=='LABEL')try{tg.focus({preventScroll:true})}catch(e){}}}}
 var act=$('.np.on',ex);if(act&&act.scrollIntoView)try{act.scrollIntoView({inline:'start',block:'nearest'})}catch(e){}
}
function fmtTimer(t){
 var r=EX[t].rem,el=$('#etm_'+t);if(!el)return;
 if(r>60)el.textContent=Math.ceil(r/60)+' minutes left';
 else if(r>0)el.textContent='less than a minute left';
 else el.textContent='time is over · '+(Math.floor(-r/60)+1)+' min extra';
 el.classList.toggle('low',r<=300);
}
function tick(t){if(EX[t].fin)return;EX[t].rem--;fmtTimer(t);if(EX[t].rem%10===0)ss('rem_'+t,String(EX[t].rem));if(t==='R'&&EX[t].rem<=0){submit('R')}}
function timerOn(t,on,quiet){
 var s=EX[t];clearInterval(s.iv);s.iv=null;var b=$('#etb_'+t),pz=$('#epause_'+t);
 if(on&&!s.fin){s.iv=setInterval(function(){tick(t)},1000);if(b)b.innerHTML='❚❚ Stop timer';if(pz)exam(t).classList.remove('paused')}
 else{if(b)b.innerHTML='▶ Start timer';if(pz&&!quiet&&!s.fin&&exam(t).classList.contains('on'))exam(t).classList.add('paused')}
}
function openExam(t,review){
 var ex=exam(t);ex.classList.add('on');document.body.classList.add('noscroll');EX[t].open=true;
 if(t==='R'&&!review&&!FIN.R){
  if(EX.R.rem===null){var r=sg('rem_R');EX.R.rem=r!==null&&r!==''?parseInt(r,10):3600}
  fmtTimer('R');timerOn('R',true);setPart('R',EX.R.part||0);
 }
 if(t==='R'&&(review||FIN.R)){setPart('R',0);$('#etm_R').textContent='Review';timerOn('R',false,true);$('#etb_R').style.display='none'}
 if(t==='L'&&!review&&!FIN.L){$('#eov_L').classList.add('on');setPart('L',EX.L.part||0)}
 if(t==='L'&&(review||FIN.L)){$('#eov_L').classList.remove('on');setPart('L',0)}
 if(review||FIN[t]){applyMarks(t);$('#esub_'+t).disabled=true;$('#ers_'+t).classList.remove('on')}
 pal();
}
function closeExam(t){
 var ex=exam(t);ex.classList.remove('on');document.body.classList.remove('noscroll');EX[t].open=false;
 timerOn(t,false,true);exam(t).classList.remove('paused');if(t==='R')ss('rem_R',String(EX.R.rem));
 if(t==='L'){$$('audio').forEach(function(a){a.pause()});clearInterval(EX.L.fi)}
 window.scrollTo({top:0});refreshLaunch();
}
function showResults(t){
 var n=0,per=[];PARTS[t].forEach(function(p,i){var c=0;for(var q=p[0];q<=p[1];q++)if(CH[t][q])c++;per.push(c);n+=c});
 var h='<div class="bx"><h2>'+(t==='L'?'Listening':'Reading')+' test finished</h2><div class="big">'+n+' / 40</div><p style="font-size:18px">Approximate band score: <b>'+band(t,n)+'</b> (Academic)</p><table><tr><th>Part</th><th>Questions</th><th>Score</th></tr>';
 PARTS[t].forEach(function(p,i){h+='<tr><td>Part '+(i+1)+'</td><td>'+p[0]+'–'+p[1]+'</td><td><b>'+per[i]+'</b> / '+(p[1]-p[0]+1)+'</td></tr>'});
 h+='</table><p>Press <b>Review answers</b> to see every answer in colour, the correct answer, and a full explanation (press the <b>Explanation</b> button next to an answer).</p><button class="btn" data-ac="rev">Review answers</button><button class="btn gh" data-ac="close">Back to the lesson</button><button class="btn gh" data-ac="again">Try again</button></div>';
 var r=$('#ers_'+t);r.innerHTML=h;r.classList.add('on');
 $('[data-ac=rev]',r).onclick=function(){r.classList.remove('on');applyMarks(t);if(t==='R'){setPart('R',0);}};
 $('[data-ac=close]',r).onclick=function(){closeExam(t)};
 $('[data-ac=again]',r).onclick=function(){resetT(t);closeExam(t);setTimeout(function(){openExam(t)},50)};
}
function submit(t){
 var s=EX[t];s.fin=true;timerOn(t,false,true);exam(t).classList.remove('paused');clearInterval(s.fi);
 if(t==='L'){$$('audio').forEach(function(a){a.pause()});$('#eov_L').classList.remove('on')}
 FIN[t]=true;ss('fin_'+t,'1');ss('rem_'+t,String(s.rem===null?'':s.rem));
 gradeAll(t);applyMarks(t);$('#esub_'+t).disabled=true;
 if(t==='R')$('#etb_R').style.display='none';
 showResults(t);dash();$('#t_'+(t==='L'?'listen':'read')).classList.toggle('done',isDone(t));progress();
}
function resetT(t){
 FIN[t]=false;CH[t]={};saveCH();ss('fin_'+t,'0');ss('rem_'+t,'');EX[t]={part:0,rem:null,iv:null,open:false,fin:false};
 $$('.exam[data-t="'+t+'"] input,.exam[data-t="'+t+'"] select').forEach(function(e){e.disabled=false;
  if(e.dataset.save){if(e.type==='checkbox'||e.type==='radio'){e.checked=false;ss(e.dataset.save,'0')}else{e.value='';ss(e.dataset.save,'')}}});
 $$('#exam_'+t+' .ok,#exam_'+t+' .bad,#exam_'+t+' .show').forEach(function(e){e.classList.remove('ok','bad','show')});
 $$('#exam_'+t+' .ca,#exam_'+t+' .xi').forEach(function(x){x.remove()});
 $$('#exam_'+t+' .qp').forEach(function(p){p.classList.remove('has','ok','bad')});
 $('#esub_'+t).disabled=false;if(t==='R')$('#etb_R').style.display='';
 $('#t_'+(t==='L'?'listen':'read')).classList.remove('done');
 if(t==='L'){$$('audio').forEach(function(a){a.pause();a.currentTime=0});EX.L.idx=0;EX.L.at=0;ss('au_L','');$('#eov_L').classList.add('on');$('#eov_L .bx').innerHTML=playBox()}
 pal();progress();refreshLaunch();
}
function refreshLaunch(){
 if(window.refreshW)window.refreshW();
 ['L','R'].forEach(function(t){
  var s=$('#sum'+t),rv=$('#rev'+t),st=$('#start'+t);if(!s)return;
  if(FIN[t]){var n=0;for(var q=1;q<=40;q++)if(CH[t][q])n++;s.innerHTML='<div class="note"><b>Last result: '+n+' / 40 · band '+band(t,n)+'</b></div>';rv.style.display='';st.textContent='Take the test again';st.dataset.again='1'}
  else{var a=0;for(var q=1;q<=40;q++)if(isAns(t,q))a++;s.innerHTML=a?'<div class="note">Test in progress: <b>'+a+' of 40</b> answered.'+'</div>':'';rv.style.display='none';st.textContent=a||(t==='R'&&sg('rem_R'))?'Continue the '+(t==='L'?'Listening':'Reading')+' test':'Start the '+(t==='L'?'Listening':'Reading')+' test';st.dataset.again=''}
 });
}
/* confirm */
function missingQ(t){var m=[];for(var q=1;q<=40;q++)if(!isAns(t,q))m.push(q);return m}
function gateMsg(t,auto){var m=missingQ(t);if(!m.length)return false;
 modalOpen('<h2>You cannot submit yet</h2><p>You must answer <b>every question</b> before you submit the '+(t==='L'?'Listening':'Reading')+' test. <b>'+m.length+'</b> still unanswered:</p><p style="font-weight:800;line-height:1.9">'+m.join(' · ')+'</p><p>Use the numbers at the bottom to go to each question. If you are not sure, give your best guess.</p>');return true}
function confirmSubmit(t){
 if(gateMsg(t,false))return;
 var n=0;for(var q=1;q<=40;q++)if(isAns(t,q))n++;
 var c=$('#econf_'+t);$('.cnum',c).textContent=n;c.classList.add('on');
}
['L','R'].forEach(function(t){
 var ex=exam(t);
 $('#esub_'+t).onclick=function(){confirmSubmit(t)};
 $('[data-no]',$('#econf_'+t)).onclick=function(){$('#econf_'+t).classList.remove('on')};
 $('[data-yes]',$('#econf_'+t)).onclick=function(){$('#econf_'+t).classList.remove('on');submit(t)};
 $('#eclose_'+t).onclick=function(){closeExam(t)};
 $('#fs_'+t).onclick=function(){var d=document.documentElement;if(!document.fullscreenElement){(ex.requestFullscreen||d.requestFullscreen||function(){}).call(ex)}else document.exitFullscreen()};
 $$('.np',ex).forEach(function(np,i){np.onclick=function(e){if(e.target.closest('.qp'))return;setPart(t,i)}});
 $$('.qp',ex).forEach(function(p){p.onclick=function(e){e.preventDefault();var q=+p.dataset.q;var i=PARTS[t].findIndex(function(r){return q>=r[0]&&q<=r[1]});setPart(t,i,q)}});
 $$('.epanel',ex).forEach(function(pn){var dv=$('.dv',pn),pp=$('.pp',pn);if(!dv)return;
  dv.onpointerdown=function(e){dv.setPointerCapture(e.pointerId);var mv=function(ev){var r=pn.getBoundingClientRect();var w=Math.min(Math.max(ev.clientX-r.left,220),r.width-260);pp.style.flex='0 0 '+w+'px'};var up=function(){dv.removeEventListener('pointermove',mv);dv.removeEventListener('pointerup',up)};dv.addEventListener('pointermove',mv);dv.addEventListener('pointerup',up)}});
 $$('.eswitch button',ex).forEach(function(b){b.onclick=function(){$$('.eswitch button',ex).forEach(function(x){x.classList.toggle('on',x===b)});$$('.epanel',ex).forEach(function(p){p.dataset.v=b.dataset.v})}});
 $$('.epanel',ex).forEach(function(p){p.dataset.v='p'});
 $('#start'+t).onclick=function(){
  if(this.dataset.again){resetT(t)}
  openExam(t);
 };
 $('#rev'+t).onclick=function(){openExam(t,true)};
});
/* reading timer button */
$('#etb_R').onclick=function(){timerOn('R',!EX.R.iv)};
$('#eres_R').onclick=function(){timerOn('R',true)};
/* highlight */
$$('.exam .pp').forEach(function(pp){
 pp.addEventListener('mouseup',function(e){
  if(e.target.tagName==='MARK'){var m=e.target,p=m.parentNode;while(m.firstChild)p.insertBefore(m.firstChild,m);p.removeChild(m);p.normalize();return}
  var sel=window.getSelection();if(!sel||sel.isCollapsed)return;var r=sel.getRangeAt(0);
  if(!pp.contains(r.commonAncestorContainer))return;
  try{var m=document.createElement('mark');m.className='hlt';r.surroundContents(m);sel.removeAllRanges()}catch(err){}
 });
});
/* ---------- listening audio engine ---------- */
var AU=$$('#exam_L audio'),pcOn=false;
/* 1 Jan 2027 (Jasur): a student who leaves the Listening test and comes back goes on from the same part and second
   (3 seconds earlier), not from the start of Part 1. au_L = "part:second", saved with the rest of the lesson. */
(function(){var v=(sg('au_L')||'').split(':');if(!FIN.L&&v.length===2&&+v[0]>=0){EX.L.idx=Math.min(+v[0],4);EX.L.at=+v[1]||0}})();
var auSaved=0;function saveAu(i,s){ss('au_L',i+':'+Math.floor(s||0))}
function playBox(){var i=EX.L.idx||0,f=function(x){x=Math.floor(x||0);return (x/60|0)+':'+('0'+x%60).slice(-2)};var back=i>3?'<p><b>The recording has finished.</b> Press Play to check your answers.</p>':(i||EX.L.at)&&!FIN.L?'<p><b>Welcome back.</b> The recording goes on from Part '+(i+1)+', '+f(Math.max(0,(EX.L.at||0)-3))+'.</p>':'';return '<div class="hp">🎧</div>'+back+'<p>You will be listening to an audio recording during this test. You will not be permitted to pause or rewind the audio while answering the questions.</p><p>To continue, click Play.</p><label><input type="checkbox" id="prac"> Practice mode: show audio controls (pause, replay, speed)</label><button class="btn" id="playgo">▶ Play</button>'}
function bindPlay(){var b=$('#playgo');if(!b)return;b.onclick=function(){
  pcOn=$('#prac')&&$('#prac').checked;$('#pcbar').classList.toggle('on',pcOn);
  $('#eov_L').classList.remove('on');var i=EX.L.idx||0;if(i>3){setPart('L',3);finalMin();return}setPart('L',i);AU[i].playbackRate=1;var at=Math.max(0,(EX.L.at||0)-3);EX.L.at=0;if(at){var go=function(){try{AU[i].currentTime=at}catch(e){}};if(AU[i].readyState>=1)go();else AU[i].addEventListener('loadedmetadata',go,{once:true})}var pr=AU[i].play();if(pr&&pr.catch)pr.catch(function(){});$('#eas').textContent='Audio · Part '+(i+1)+' of 4 · playing'}}
$('#eov_L .bx').innerHTML=playBox();bindPlay();
var obs=new MutationObserver(bindPlay);obs.observe($('#eov_L .bx'),{childList:true});
AU.forEach(function(a,i){
 a.addEventListener('ended',function(){
  if(i<3){EX.L.idx=i+1;saveAu(i+1,0);if(EX.L.open)setPart('L',i+1);AU[i+1].play()}
  else{EX.L.idx=4;saveAu(4,0);finalMin()}
 });
 a.addEventListener('timeupdate',function(){if(EX.L.idx===i&&!a.paused&&Date.now()-auSaved>2000){auSaved=Date.now();saveAu(i,a.currentTime)}var el=$('#eas');if(!el||EX.L.idx!==i)return;var f=function(x){x=Math.floor(x||0);return (x/60|0)+':'+('0'+x%60).slice(-2)};el.textContent='Audio · Part '+(i+1)+' of 4 · '+f(a.currentTime)+' / '+f(a.duration);var rg=$('#pcr');if(pcOn&&a.duration)rg.value=a.currentTime/a.duration*1000});
});
function finalMin(){
 var t=EX.L.left||120,el=$('#eas');clearInterval(EX.L.fi);
 EX.L.fi=setInterval(function(){t--;EX.L.left=t;el.textContent='You now have '+(t/60|0)+':'+('0'+t%60).slice(-2)+' to check your answers';if(t<=0){clearInterval(EX.L.fi);if(!FIN.L)submit('L')}},1000);
 el.textContent='You now have '+(t/60|0)+':'+('0'+t%60).slice(-2)+' to check your answers';
}
$('#pcp').onclick=function(){var a=AU[Math.min(EX.L.idx||0,3)];a.paused?a.play():a.pause()};
$$('#pcbar [data-s]').forEach(function(b){b.onclick=function(){var a=AU[Math.min(EX.L.idx||0,3)];a.currentTime=Math.max(0,a.currentTime+(+b.dataset.s))}});
$('#pcr').oninput=function(){var a=AU[Math.min(EX.L.idx||0,3)];if(a.duration)a.currentTime=this.value/1000*a.duration};
$('#pcs').onchange=function(){AU.forEach(function(a){a.playbackRate=+$('#pcs').value})};
/* ---------- progress ---------- */
function progress(){
 var d=0,tot=4;
 if(isDone('L'))d++;if(isDone('R'))d++;
 if(sg('fin_W')==='1'){d++;$('#t_write').classList.add('done')}
 if(sg('sp_fin')==='1'){d++;$('#t_speak').classList.add('done')}
 $('#pb').style.width=(d/tot*100)+'%';$('#pt').textContent=d+' / '+tot+' parts finished';
}
/* ---------- writing exam ---------- */
function wcount(s){return (s.match(/\S+/g)||[]).length}
var WX={part:0,rem:null,iv:null,open:false,started:sg('w_started')==='1',fin:sg('fin_W')==='1'};
var w1=$('#w1'),w2=$('#w2');
function wupd(){var a=wcount(w1.value),b=wcount(w2.value);
 $('#w1n').textContent=a;$('#w2n').textContent=b;$('#cnt1').textContent=a+' of 150 words';$('#cnt2').textContent=b+' of 250 words';
 $('#exam_W .np[data-i="0"]').classList.toggle('okw',a>=150);$('#exam_W .np[data-i="1"]').classList.toggle('okw',b>=250);
 var s=$('#sumW');if(s&&!WX.fin)s.innerHTML=(a||b)?'<div class="note">Test in progress: Task 1 <b>'+a+'</b> words · Task 2 <b>'+b+'</b> words.</div>':''}
[w1,w2].forEach(function(t){t.addEventListener('input',wupd)});
function wfmt(){var r=WX.rem,el=$('#etm_W'),x=Math.abs(r),m=Math.floor(x/60),s=x%60;el.textContent=(r<0?'-':'')+m+':'+('0'+s).slice(-2);el.classList.toggle('low',r<=300)}
function wtimer(on){clearInterval(WX.iv);WX.iv=null;if(on&&!WX.fin)WX.iv=setInterval(function(){WX.rem--;if(WX.rem%5===0)ss('rem_W',String(WX.rem));wfmt();if(WX.rem<=0){clearInterval(WX.iv);WX.iv=null;wtimeUp()}},1000)}
function wsetPart(i){WX.part=i;$$('#exam_W .wpn').forEach(function(p,k){p.classList.toggle('on',k===i)});$$('#exam_W .np').forEach(function(p,k){p.classList.toggle('on',k===i)});
 var pb=$('#exam_W .epbar');$('b',pb).textContent='Writing Task '+(i+1);$('span',pb).textContent=i?'You should spend about 40 minutes on this task. Write at least 250 words.':'You should spend about 20 minutes on this task. Write at least 150 words.';(i?w2:w1).focus&&0}
$$('#exam_W .np').forEach(function(np,i){np.onclick=function(){wsetPart(i)}});
function wopen(review){
 var ex=$('#exam_W');ex.classList.add('on');document.body.classList.add('noscroll');WX.open=true;wsetPart(0);wupd();
 if(WX.fin||review){$('#eov_W').classList.remove('on');wresults()}
 else if(WX.started){if(WX.rem===null){var r=sg('rem_W');WX.rem=r!==null&&r!==''?parseInt(r,10):3600}
  $('#wsth').textContent='Welcome back';$('#wstp').innerHTML='You have <b>'+Math.max(0,Math.ceil(WX.rem/60))+' minutes</b> left. Your writing was saved.';$('#wgo').textContent='Continue the test';$('#eov_W').classList.add('on');wfmt()}
 else{WX.rem=3600;wfmt();$('#eov_W').classList.add('on')}
}
$('#wgo').onclick=function(){$('#eov_W').classList.remove('on');if(!WX.started){WX.started=true;ss('w_started','1')}wfmt();wtimer(true);w1.focus()};
function wclose(){var ex=$('#exam_W');ex.classList.remove('on');document.body.classList.remove('noscroll');WX.open=false;wtimer(false);if(WX.rem!==null)ss('rem_W',String(WX.rem));window.scrollTo(0,0);refreshLaunch()}
$('#eclose_W').onclick=wclose;
function wlock(){w1.disabled=w2.disabled=true}
function wfinish(){WX.fin=true;ss('fin_W','1');wtimer(false);ss('rem_W',String(WX.rem));wlock();$('#esub_W').disabled=true;progress();wresults();dash()}
function wtimeUp(){WX.fin=true;ss('fin_W','1');wlock();$('#esub_W').disabled=true;ss('rem_W','0');progress();wresults(true)}
function wresults(timeup){
 var a=wcount(w1.value),b=wcount(w2.value),paras=w2.value.split(/\n/).filter(function(x){return x.trim()}).length,used=Math.round((3600-Math.max(WX.rem||0,0))/60);
 if(WX.rem!==null&&WX.rem<0)used=60+Math.ceil(-WX.rem/60);
 wlock();$('#esub_W').disabled=true;
 var h=(timeup?'<div class="note" style="grid-column:1/-1">Time is up. Your writing has been saved.</div>':'');
 function st(n,l,ok){return '<div class="stat '+(ok?'good':'warn')+'"><div class="n">'+n+'</div><div class="l">'+l+'</div></div>'}
 h+=st(a,'Task 1 words (minimum 150)',a>=150)+st(b,'Task 2 words (minimum 250)',b>=250)+st(paras,'Task 2 paragraphs (aim for 4)',paras>=4)+'<div class="stat"><div class="n">'+used+'</div><div class="l">minutes of writing time</div></div>';
 $('#wstats').innerHTML=h;$('#ers_W').classList.add('on');progress();$('#t_write').classList.add('done')}
$$('#ers_W [data-rv]').forEach(function(b){b.onclick=function(){var m=$('#'+b.dataset.rv);m.style.display=m.style.display==='block'?'none':'block'}});
$('#wdl').onclick=function(){var v='WRITING TASK 1\n\n'+w1.value+'\n\n\nWRITING TASK 2\n\n'+w2.value;var l=document.createElement('a');l.href=URL.createObjectURL(new Blob([v],{type:'text/plain'}));l.download='Writing_Lesson'+DATA.lesson+'.txt';l.click()};
$('#ers_W [data-ac=back]').onclick=wclose;
$('#ers_W [data-ac=edit]').onclick=function(){$('#ers_W').classList.remove('on')};
$('#ers_W [data-ac=again]').onclick=function(){
 WX={part:0,rem:null,iv:null,open:true,started:false,fin:false};ss('w_started','0');ss('fin_W','0');ss('rem_W','');
 ['pc_p1','pc_p2','pc_t1','pc_t2','pc_j1','pc_j2','pc_jl1','pc_jl2','pc_lv','pc_aw'].forEach(function(k){ss(k,'0')});
 [w1,w2].forEach(function(t){t.value='';t.disabled=false});ss('w1','');ss('w2','');$('#esub_W').disabled=false;$('#t_write').classList.remove('done');
 $$('#ers_W .mdl').forEach(function(m){m.style.display='none'});$('#ers_W').classList.remove('on');$('#wsth').textContent='Ready to write?';$('#wgo').textContent='Start the test';$('#wstp').textContent='The timer starts when you press Start. Task 1 needs at least 150 words and Task 2 at least 250 words.';
 WX.rem=3600;wfmt();wupd();wsetPart(0);$('#eov_W').classList.add('on');progress()};
function wgate(auto){var a=wcount(w1.value),b=wcount(w2.value);if(a>=150&&b>=250)return false;modalOpen('<h2>You cannot submit yet</h2><p>You must reach the minimum number of words in <b>both</b> tasks before you submit.'+(auto?' The time is over, but your writing stays open so you can finish.':'')+'</p><p>Task 1: <b>'+a+'</b> of 150 words'+(a>=150?' ✓':' — write '+(150-a)+' more')+'<br>Task 2: <b>'+b+'</b> of 250 words'+(b>=250?' ✓':' — write '+(250-b)+' more')+'</p><p>Try your best: develop your ideas, add examples and details.</p>');return true}
$('#esub_W').onclick=function(){if(wgate(false))return;$('#cw1').textContent=wcount(w1.value);$('#cw2').textContent=wcount(w2.value);$('#econf_W').classList.add('on')};
$('#econf_W [data-no]').onclick=function(){$('#econf_W').classList.remove('on')};
$('#econf_W [data-yes]').onclick=function(){$('#econf_W').classList.remove('on');wfinish()};
$('#startW').onclick=function(){wopen(false)};
$('#revW').onclick=function(){wopen(true)};
(function(){var s=$('#sumW'),r=$('#revW'),st=$('#startW');
 window.refreshW=function(){if(WX.fin){var a=wcount(w1.value),b=wcount(w2.value);s.innerHTML='<div class="note"><b>Submitted · Task 1 '+a+' words · Task 2 '+b+' words</b></div>';r.style.display='';st.textContent='Write again';st.onclick=function(){wopen(true);$('#ers_W [data-ac=again]').click()}}
  else{r.style.display='none';st.textContent=WX.started?'Continue the Writing test':'Start the Writing test';st.onclick=function(){wopen(false)};wupd()}}})();
if(WX.fin)wlock();wupd();
/* ---------- speaking ---------- */
$$('[data-sptimer]').forEach(function(b){var s=+b.dataset.sptimer,out=$(b.dataset.out),t=s,iv=null;
 function f(){out.textContent=(t/60|0)+':'+('0'+t%60).slice(-2)}f();
 b.onclick=function(){if(iv){clearInterval(iv);iv=null;t=s;f();b.textContent=b.dataset.label;return}
  b.textContent='■ Stop';iv=setInterval(function(){t--;f();if(t<=0){clearInterval(iv);iv=null;out.textContent='Time!';b.textContent=b.dataset.label;t=s}},1000)}});
/* ---- speaking recorder with audio + script ---- */
var SR=window.SpeechRecognition||window.webkitSpeechRecognition,IDB=null;
function idb(cb){if(IDB)return cb(IDB);try{var q=indexedDB.open('mri_pb_audio',1);q.onupgradeneeded=function(){q.result.createObjectStore('a')};q.onsuccess=function(){IDB=q.result;cb(IDB)};q.onerror=function(){cb(null)}}catch(e){cb(null)}}
function aPut(k,blob){idb(function(d){if(!d)return;try{d.transaction('a','readwrite').objectStore('a').put(blob,PFX+k)}catch(e){}})}
function aGet(k,cb){idb(function(d){if(!d)return cb(null);try{var g=d.transaction('a').objectStore('a').get(PFX+k);g.onsuccess=function(){cb(g.result||null)};g.onerror=function(){cb(null)}}catch(e){cb(null)}})}
function aDel(k){idb(function(d){if(d)try{d.transaction('a','readwrite').objectStore('a').delete(PFX+k)}catch(e){}})}
function recLabel(r){var pq=r.closest('.pq');if(pq)return 'Part 3 · '+$('.pqh',pq).textContent.replace(/^\s*Q?\d+\s*/,'Q'+(pq.parentNode&&Array.prototype.indexOf.call($$('.pq',pq.parentNode),pq)+1)+' ').trim();
 var e=r.previousElementSibling;while(e){var c=e.querySelector&&e.querySelector('.ct');if(c)return 'Part 2 · '+c.textContent;if(e.classList&&e.classList.contains('ct'))return 'Part 2 · '+e.textContent;e=e.previousElementSibling}return 'Answer'}
$$('.rec').forEach(function(r,ri){var b=$('.rb',r),au=$('audio',r),st=$('.rd1',r),tw=$('.trw',r),ta=$('.trs',r),tn=$('.trn',r),mr=null,ch=[],rc=null,final='',t0=0,on=false;
 function wc(){var n=(ta.value.match(/\S+/g)||[]).length;tn.textContent=n+' words';return n}
 var sv=sg('trs_'+ri);if(sv!==null){ta.value=sv;tw.style.display='block';wc()}
 ta.addEventListener('input',function(){ss('trs_'+ri,ta.value);wc()});
 if(sg('rec_'+ri)==='1')aGet('rec'+ri,function(bl){if(bl){au.src=URL.createObjectURL(bl);au.style.display='inline-block';b.textContent='● Record again';tw.style.display='block'}});
 function startSR(){if(!SR)return;try{rc=new SR();rc.lang='en-GB';rc.continuous=true;rc.interimResults=true;
  rc.onresult=function(e){var itm='';for(var i=e.resultIndex;i<e.results.length;i++){var x=e.results[i][0].transcript;if(e.results[i].isFinal)final+=x.trim()+' ';else itm+=x}ta.value=(final+itm).trim();wc()};
  rc.onend=function(){if(on){try{rc.start()}catch(e){}}};rc.onerror=function(){};rc.start()}catch(e){}}
 b.onclick=function(){
  if(mr&&mr.state==='recording'){on=false;try{rc&&rc.stop()}catch(e){}mr.stop();return}
  if(!navigator.mediaDevices||!window.MediaRecorder){st.textContent='Recording is not supported in this browser.';return}
  navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){
   ch=[];final='';ta.value='';mr=new MediaRecorder(s);mr.ondataavailable=function(e){ch.push(e.data)};
   mr.onstop=function(){s.getTracks().forEach(function(t){t.stop()});var bl=new Blob(ch,{type:mr.mimeType});au.src=URL.createObjectURL(bl);au.style.display='inline-block';b.textContent='● Record again';st.textContent='';
    aPut('rec'+ri,bl);ss('rec_'+ri,'1');ss('dur_'+ri,String(Math.round((Date.now()-t0)/1000)));ss('trs_'+ri,ta.value);tw.style.display='block';wc();
    if(!SR){st.textContent='Your browser cannot write the script automatically. Type it yourself below.'}progress()};
   t0=Date.now();on=true;tw.style.display='block';mr.start();startSR();b.textContent='■ Stop recording';st.textContent=SR?'● recording… your words appear below':'● recording…';
  }).catch(function(){st.textContent='Microphone access was blocked.'});
 }});
function spUnlock(){$$('.spm').forEach(function(m){m.style.display='block'});$('#splock').style.display='none';$('#spdone').style.display='block'}
if(sg('sp_fin')==='1')spUnlock();
function spMissing(){var m=[];$$('.rec').forEach(function(r,i){if(sg('rec_'+i)!=='1')m.push(recLabel(r))});return m}
function spCount(){var n=$$('.rec').length,m=spMissing().length,c=$('#spcount');if(c)c.textContent='Recorded '+(n-m)+' of '+n+' answers';var b=$('#spsub');if(b)b.classList.toggle('lk',m>0)}
spCount();setInterval(spCount,700);
$('#spsub').onclick=function(){var m=spMissing();if(m.length){modalOpen('<h2>Record every answer first</h2><p>The band 8 model answers open only after all '+$$('.rec').length+' recordings are done. Still to record ('+m.length+'):</p><ul style="text-align:left;margin:8px 0 0 18px">'+m.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>');return}modalOpen('<h2>Submit your speaking?</h2><p>All your answers are recorded. The band 8 model answers will open now.</p><button class="btn or" id="spy">Yes, submit</button> <button class="btn gh" id="spn">Not yet</button>');
 $('#spy').onclick=function(){ss('sp_fin','1');$('#modal').classList.remove('on');spUnlock();progress();dash();window.scrollTo({top:document.body.scrollHeight})};
 $('#spn').onclick=function(){$('#modal').classList.remove('on')}};

/* ---------- scores dashboard ---------- */
function esc(x){return String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function myAns(t,q){var g=eitherGroup(t,q);if(g)return chkSel(t,g).join(' + ');return getA(t,q)}
function corrAns(t,q){var g=eitherGroup(t,q);if(g)return g.map(function(x){return K[t][x][0]}).join(' + ');return (K[t][q]||[]).join(' / ')}
function bars(t){var h='';PARTS[t].forEach(function(p,i){var c=0,tot=p[1]-p[0]+1;for(var q=p[0];q<=p[1];q++)if(CH[t][q])c++;var pc=Math.round(c/tot*100);h+='<div class="br"><span>'+(t==='L'?'Section ':'Passage ')+(i+1)+'</span><div class="bt"><i style="width:'+pc+'%;background:'+(pc>=75?'#2e8b57':pc>=50?'#FFC83D':'#d9573b')+'"></i></div><b>'+c+' / '+tot+'</b></div>'});return h}
function tests(t){
 var nm=t==='L'?'Listening':'Reading',tab=t==='L'?'listen':'read';
 if(!FIN[t])return '<div class="dcard"><h3>'+(t==='L'?'🎧':'📖')+' '+nm+'</h3><p class="lk">Not submitted yet. Take the test and your score, mistakes and explanations will appear here.</p><button class="btn or sm" data-go2="'+tab+'">Go to the '+nm+' test</button></div>';
 var n=0,wr=0,un=0,rows='',wrongList='';
 for(var q=1;q<=40;q++){var ok=!!CH[t][q],an=isAns(t,q);if(ok)n++;else if(an)wr++;else un++;
  var mine=myAns(t,q);
  rows+='<tr class="'+(ok?'ok':'bad')+'" data-ok="'+(ok?1:0)+'"><td class="n">'+q+'</td><td>'+(an?esc(mine):'<i>no answer</i>')+'</td><td>'+esc(corrAns(t,q))+'</td><td>'+(ok?'✔':'✘')+'</td><td><button class="'+(RG()?xwCls(t,q):'xi')+'" data-t="'+t+'" data-q="'+q+'">'+(RG()?xwTxt(t,q):'i')+'</button></td></tr>';
  if(!ok)wrongList+=q+', '}
 var used='';if(t==='R'){var r=parseInt(sg('rem_R')||'0',10);var u=Math.round((3600-r)/60);used='<div class="stat"><div class="n">'+u+'</div><div class="l">minutes used</div></div>'}
 var h='<div class="dcard"><h3>'+(t==='L'?'🎧':'📖')+' '+nm+'</h3><div class="stats"><div class="stat good"><div class="n">'+n+' / 40</div><div class="l">correct</div></div><div class="stat"><div class="n">'+band(t,n)+'</div><div class="l">approximate band</div></div><div class="stat warn"><div class="n">'+wr+'</div><div class="l">wrong</div></div><div class="stat warn"><div class="n">'+un+'</div><div class="l">no answer</div></div>'+used+'</div>'+bars(t);
 h+=wrongList?'<p class="mk"><b>Questions to review:</b> '+wrongList.replace(/, $/,'')+'</p>'+(RG()?'<p class="mk rvs'+(rvDone(t)?' fin':'')+'">Mistake analysis: <b>'+rvCnt(t)[0]+' / '+rvCnt(t)[1]+'</b> reviewed. '+(rvDone(t)?'✓ Analysis complete.':'Open <b>Explanation</b> for each red question, read it, then press <b>Yes, I understand</b>. The test counts as complete only after that. Explanations of your correct answers are open too: check that you were right for the right reason.')+'</p>':''):'<p class="mk"><b>No mistakes. Excellent!</b></p>';
 h+='<label class="flt"><input type="checkbox" data-flt="'+t+'"> Show mistakes only</label><table class="dt" id="dt'+t+'"><tr><th>Q</th><th>Your answer</th><th>Correct answer</th><th></th><th>Why</th></tr>'+rows+'</table>';
 h+='<div class="row" style="margin-top:10px"><button class="btn gh sm" data-go2="'+tab+'">Review in the test screen</button>'+(t==='L'?'<button class="btn gh sm" id="showAud">Show audioscript</button>':'')+'</div>'+(t==='L'?'<div id="audhost"></div>':'')+'</div>';
 return h}
function dash(){
 var el=$('#dash');if(!el)return;
 var nL=0,nR=0;for(var q=1;q<=40;q++){if(CH.L[q])nL++;if(CH.R[q])nR++}
 var tiles='<div class="stats">';
 tiles+='<div class="stat'+(isDone('L')?' good':'')+'"><div class="n">'+(FIN.L?nL+' / 40':'–')+'</div><div class="l">Listening'+(FIN.L?' · band '+band('L',nL):'')+(FIN.L&&!isDone('L')?' · analyse mistakes '+rvCnt('L')[0]+'/'+rvCnt('L')[1]:'')+'</div></div>';
 tiles+='<div class="stat'+(isDone('R')?' good':'')+'"><div class="n">'+(FIN.R?nR+' / 40':'–')+'</div><div class="l">Reading'+(FIN.R?' · band '+band('R',nR):'')+(FIN.R&&!isDone('R')?' · analyse mistakes '+rvCnt('R')[0]+'/'+rvCnt('R')[1]:'')+'</div></div>';
 var a=wcount($('#w1').value),b=wcount($('#w2').value);
 tiles+='<div class="stat'+(WX.fin?' good':'')+'"><div class="n">'+(WX.fin?'✔':'–')+'</div><div class="l">Writing'+(WX.fin?' · '+a+' + '+b+' words':'')+'</div></div>';
 tiles+='<div class="stat'+(sg('sp_fin')==='1'?' good':'')+'"><div class="n">'+(sg('sp_fin')==='1'?'✔':'–')+'</div><div class="l">Speaking</div></div></div>';
 var avg='';if(FIN.L&&FIN.R){var bl=band('L',nL),br=band('R',nR);if(typeof bl==='number'&&typeof br==='number')avg='<p class="mk">Listening + Reading average: <b>'+(Math.round((bl+br)/2*2)/2).toFixed(1)+'</b> (estimate only)</p>'}
 var h=tiles+avg+tests('L')+tests('R');
 /* writing */
 if(!WX.fin)h+='<div class="dcard"><h3>✍️ Writing</h3><p class="lk">Not submitted yet. Your word counts, time and the band 9 models appear after you submit.</p><button class="btn or sm" data-go2="write">Go to the Writing test</button></div>';
 else{var paras=$('#w2').value.split(/\n/).filter(function(x){return x.trim()}).length,rm=parseInt(sg('rem_W')||'0',10),used=Math.round((3600-rm)/60);
  function bar(n,m){var p=Math.min(100,Math.round(n/m*100));return '<div class="bt"><i style="width:'+p+'%;background:'+(n>=m?'#2e8b57':'#d9573b')+'"></i></div>'}
  h+='<div class="dcard"><h3>✍️ Writing</h3><div class="br"><span>Task 1 · '+a+' / 150 words</span>'+bar(a,150)+'<b>'+(a>=150?'✔':'too short')+'</b></div><div class="br"><span>Task 2 · '+b+' / 250 words</span>'+bar(b,250)+'<b>'+(b>=250?'✔':'too short')+'</b></div><p class="mk">Task 2 paragraphs: <b>'+paras+'</b> (aim for 4) · Time used: <b>'+used+' min</b> of 60</p>'
  +'<details class="sec"><summary>My Task 1 answer</summary><div class="mine">'+esc($('#w1').value||'(empty)').replace(/\n/g,'<br>')+'</div></details><details class="sec"><summary>My Task 2 essay</summary><div class="mine">'+esc($('#w2').value||'(empty)').replace(/\n/g,'<br>')+'</div></details><button class="btn gh sm" data-go2="wres">Open the band 9 models</button></div>'}
 /* speaking */
 if(sg('sp_fin')!=='1')h+='<div class="dcard"><h3>🗣️ Speaking</h3><p class="lk">Not handed in yet. The examiner asks the questions out loud. The band 8 models open after you hand in.</p><button class="btn or sm" data-go2="speak">Go to Speaking</button></div>';
 else h+='<div class="dcard"><h3>🗣️ Speaking</h3><p class="mk">Handed in ✓ Your band, the feedback and the band 8 models are in the speaking test.</p><button class="btn gh sm" data-go2="speak">Open Speaking</button></div>';
 el.innerHTML=h;
 $$('[data-go2]',el).forEach(function(b){b.onclick=function(){var g=b.dataset.go2;if(g==='wres'){show('write');wopen(true)}else show(g)}});
 $$('.xi[data-t]',el).forEach(function(b){b.onclick=function(){openExpl(b.dataset.t,+b.dataset.q)}});
 $$('[data-flt]',el).forEach(function(c){c.onchange=function(){$('#dt'+c.dataset.flt).classList.toggle('only',c.checked)}});
 var sa=$('#showAud');if(sa)sa.onclick=function(){var hst=$('#audhost');if(hst.firstChild){hst.innerHTML='';sa.textContent='Show audioscript'}else{hst.innerHTML=$('#audscript').innerHTML;sa.textContent='Hide audioscript'}};
}
window.dash=dash;
/* ---------- init ---------- */
['L','R'].forEach(function(t){if(FIN[t]&&isDone(t)){$('#t_'+(t==='L'?'listen':'read')).classList.add('done')}});
if(FIN.R){var r0=sg('rem_R');EX.R.rem=r0?parseInt(r0,10):0;EX.R.fin=true}
if(FIN.L)EX.L.fin=true;
refreshLaunch();dash();
var t0=sg('tab');show(t0&&order.indexOf(t0)>=0?t0:'start');pal();progress();
document.addEventListener('keydown',function(e){if(e.key==='Escape'){var m=$('#modal');if(m.classList.contains('on'))m.classList.remove('on')}});
window.mriStatus=function(){var o={lesson:DATA.lesson,listening:{submitted:!!FIN.L},reading:{submitted:!!FIN.R},writing:{submitted:sg('fin_W')==='1'},speaking:{submitted:sg('sp_fin')==='1'}};['L','R'].forEach(function(t){var k=t==='L'?'listening':'reading';if(FIN[t]){var n=0;for(var q=1;q<=40;q++)if(CH[t][q])n++;o[k].score=n;o[k].mistakes=wrongQs(t);o[k].reviewed=wrongQs(t).filter(function(q){return sg(rvK(t,q))==='1'});o[k].analysisComplete=isDone(t)}});return o};

/* Safari <15.4 fallback for :has(input:checked) */
function tfSync(){var l=document.querySelectorAll('.tfb label');for(var i=0;i<l.length;i++){var c=l[i].querySelector('input');var on=!!(c&&c.checked);if(l[i].classList.contains('ck')!==on)l[i].classList.toggle('ck',on)}}
document.addEventListener('change',tfSync);setInterval(tfSync,400);tfSync();

/* ---------- handing in: the site marks the work, the page has no answers of its own ---------- */
(function(){
var busy={};
function ask(part,payload,done,fail){env.lesson.submit(part,payload).then(function(u){done(u||{})},function(e){fail(e&&e.message||'')})}
function sending(){modalOpen('<h2>Sending your answers…</h2><p>Please keep this page open.</p>')}
function closeModal(){$('#modal').classList.remove('on')}
function failed(msg,again){modalOpen('<h2>Your answers were not sent</h2><p>'+esc(msg||'Check your internet connection.')+'</p><p>Nothing is lost: your answers are still here.</p><button class="btn" id="pcagain">Send again</button>');$('#pcagain').onclick=again}
function answers(t){var o={};for(var q=1;q<=40;q++){var g=eitherGroup(t,q);o[q]=g?chkSel(t,g):getA(t,q)}return o}
function lmin(){var a=+(sg('pc_l0')||0);return a?Math.min(9999,Math.round((Date.now()-a)/60000)):0}
if(AU[0])AU[0].addEventListener('play',function(){if(!+(sg('pc_l0')||0))ss('pc_l0',String(Date.now()))});
var own='';
[[w1,'pc_p1'],[w2,'pc_p2']].forEach(function(x){
  function keep(){own=x[0].value.slice(x[0].selectionStart,x[0].selectionEnd)}
  x[0].addEventListener('copy',keep);x[0].addEventListener('cut',keep)});
/* 2027-01-01 (Jasur): students pasted AI essays. Pasting and dropping text into the test is blocked (moving
   their own words inside the essay still works), and the site counts what a teacher needs to judge the work:
   paste tries, chunks of 30+ letters that appear in one go (dictation, auto-typers) and leaving the test. */
var PA={w1:['pc_t1','pc_j1','pc_jl1'],w2:['pc_t2','pc_j2','pc_jl2']};
function bump(k,n){ss(k,String(+(sg(k)||0)+(n||1)))}
function noPaste(box,e,t){if(t&&own&&t.trim()===own.trim())return;e.preventDefault();bump(PA[box.id][0]);
 modalOpen('<h2>Pasting is turned off</h2><p>In this test you type your own answer, like in the real IELTS. Text copied from somewhere else cannot go in.</p><p>Your teacher sees how each essay was written.</p>')}
[w1,w2].forEach(function(b){var len=b.value.length;
 b.addEventListener('paste',function(e){var t='';try{t=e.clipboardData.getData('text')}catch(z){}noPaste(b,e,t)},true);
 b.addEventListener('drop',function(e){var t='';try{t=e.dataTransfer.getData('text')}catch(z){}noPaste(b,e,t)},true);
 b.addEventListener('beforeinput',function(e){if(/^insertFrom(Paste|Drop)/.test(e.inputType||'')){var t=e.data||'';try{t=t||e.dataTransfer.getData('text')}catch(z){}noPaste(b,e,t)}});
 b.addEventListener('input',function(e){var d=b.value.length-len;len=b.value.length;if(WX.iv&&d>=30&&!/^(insertFrom(Paste|Drop)|history)/.test(e.inputType||'')){bump(PA[b.id][1]);bump(PA[b.id][2],d)}})});
var away=0;
function gone(){if(!WX.open||!WX.iv||away)return;away=Date.now();bump('pc_lv')}
function back(){if(!away)return;bump('pc_aw',Math.round((Date.now()-away)/1000));away=0}
document.addEventListener('visibilitychange',function(e){var d=e.target||{};if(d.visibilityState==='hidden')gone();else back()});
window.addEventListener('blur',gone);window.addEventListener('focus',back);
var submit0=submit;
submit=function(t){
  if(busy[t]||FIN[t])return;busy[t]=true;
  var s=EX[t];clearInterval(s.iv);s.iv=null;clearInterval(s.fi);
  if(t==='L')$$('audio').forEach(function(a){a.pause()});
  function go(){sending();ask(t==='R'?'reading':'listening',{answers:answers(t),info:t==='R'?{minutes:Math.round((3600-Math.max(s.rem||0,0))/60)}:{practice:!!pcOn,minutes:lmin()}},function(u){
    DATA.key[t]=u.key;DATA.expl[t]=u.expl;
    LANG.forEach(function(b){var x=(u.lang||{})[b.id];if(x){b.words=x.words;b.grammar=x.grammar}});
    if(u.audscript)$('#audscript').innerHTML=u.audscript;
    busy[t]=false;closeModal();submit0(t)},function(m){busy[t]=false;failed(m,function(){busy[t]=true;go()})})}
  go()};
function sendW(after){
  if(busy.W)return;busy.W=true;wtimer(false);
  function go(){sending();ask('writing',{t1:w1.value,t2:w2.value,info:{paste1:+(sg('pc_p1')||0),paste2:+(sg('pc_p2')||0),tries1:+(sg('pc_t1')||0),tries2:+(sg('pc_t2')||0),jumps1:+(sg('pc_j1')||0),jumps2:+(sg('pc_j2')||0),jumpl1:+(sg('pc_jl1')||0),jumpl2:+(sg('pc_jl2')||0),leaves:+(sg('pc_lv')||0),away:+(sg('pc_aw')||0),minutes:Math.round((3600-Math.max(WX.rem||0,0))/60),late:WX.rem!==null&&WX.rem<=0}},function(u){
    if(u.m1)$('#m1').innerHTML=u.m1;if(u.m2)$('#m2').innerHTML=u.m2;
    busy.W=false;closeModal();after()},function(m){busy.W=false;failed(m,function(){busy.W=true;go()})})}
  go()}
var wfinish0=wfinish,wtimeUp0=wtimeUp;
wfinish=function(){sendW(wfinish0)};
wtimeUp=function(){ss('rem_W','0');if(wgate(true))return;sendW(wtimeUp0)};
var sp=$('#p_speak');if(sp){var d=document.createElement('div');d.className='note pcsp';d.innerHTML='<b>Speaking is a real test on the site.</b> The examiner asks each question out loud, you answer by microphone, and you get a band with feedback. The band 8 model answers open after you hand it in.<br><br><button class="btn" id="pcspeak">Open the Speaking test</button>';sp.appendChild(d);$('#pcspeak').onclick=function(){env.lesson.speaking()}}
})();
/* Only one part of the lesson, for normal homework: no tabs, no other parts, no lesson progress bar. */
if(env.lesson.part){show(env.lesson.part==='reading'?'read':'listen');show=function(){}}
})();

/* ---------- Language Box ---------- */
(function(){
if(typeof LANG==='undefined'||!LANG.length)return;
var ov=document.getElementById('lb_ov'),B=document.getElementById('lb_b'),cur=null,step='cards',idx=0,gi=0;
function K(s){return 'mri_pb'+DATA.lesson+'_lb_'+s}
function ld(k,d){try{var v=localStorage.getItem(K(k));return v?JSON.parse(v):d}catch(e){return d}}
function sv(k,v){try{localStorage.setItem(K(k),JSON.stringify(v))}catch(e){}}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
var TN={W:'Word',C:'Collocation',P:'Phrasal verb',I:'Idiom'};
function hl(ex,w){var e=esc(ex),base=w.replace(/\s*\(.*?\)/,'').split(' / ')[0].replace(/^be /,'');var cand=[base];var f=base.split(' ')[0];if(f.length>2)cand.push(f.length<=4?f:f.slice(0,f.length-2));
 for(var i=0;i<cand.length;i++){var c=cand[i].replace(/[.*+?^${}()|[\]\\]/g,'\\$&');var re=new RegExp('('+c+'\\w*)','i');if(re.test(e))return e.replace(re,'<mark>$1</mark>')}return e}
function stat(id){if(document.querySelector('[data-lb="'+id+'"]').classList.contains('lk'))return;var s=LANG.find(function(x){return x.id===id}),seen=ld(id+'_seen',[]),m=ld(id+'_m',null),el=document.getElementById('lbst_'+id);if(!el)return;
 var p=[];p.push(seen.length+'/'+s.words.length+' cards');if(m!==null)p.push('matching '+m+'%');el.textContent=seen.length?'✔ '+p.join(' · '):''}
function fin(k){try{return localStorage.getItem('mri_pb'+DATA.lesson+'_fin_'+k)==='1'}catch(e){return false}}
function lockState(){document.querySelectorAll('[data-lb]').forEach(function(b){var id=b.getAttribute('data-lb'),s=LANG.find(function(x){return x.id===id}),ok=fin(s.kind);b.classList.toggle('lk',!ok);b.setAttribute('aria-disabled',ok?'false':'true');var el=document.getElementById('lbst_'+id);if(!ok){el.textContent='🔒 Opens after you submit the '+(s.kind==='R'?'Reading':'Listening')+' test'}else stat(id)})}
LANG.forEach(function(s){stat(s.id)});lockState();setInterval(lockState,700);
document.body.addEventListener('click',function(e){var b=e.target.closest('[data-lb]');if(b){if(b.classList.contains('lk'))return;open(b.getAttribute('data-lb'))}});
function open(id){cur=LANG.find(function(x){return x.id===id});idx=0;gi=0;step='cards';document.getElementById('lb_t').textContent='Language Box · '+(cur.kind==='R'?'Reading ':'Listening ')+cur.title;document.getElementById('lb_s').textContent=cur.sub;ov.style.display='flex';document.body.style.overflow='hidden';render()}
function close(){ov.style.display='none';document.body.style.overflow='';stat(cur.id)}
document.getElementById('lb_close').onclick=close;
ov.querySelectorAll('[data-st]').forEach(function(b){b.onclick=function(){if(b.disabled)return;step=b.getAttribute('data-st');render()}});
function seen(){return ld(cur.id+'_seen',[])}
function render(){var all=seen().length>=cur.words.length;
 ov.querySelectorAll('[data-st]').forEach(function(b){var s=b.getAttribute('data-st');b.classList.toggle('on',s===step);b.disabled=(s==='match'&&!all)});
 ov.querySelector('[data-st=match]').title=all?'':'View all word cards first';
 if(step==='cards')cardsV();else if(step==='gram')gramV();else matchV();B.scrollTop=0}
function speakText(t){return t.replace(/\s*\(.*?\)/g,function(m){return /distance/.test(m)?' a distance':''}).replace(/ \/ /g,', ').replace(/\.\.\./g,'').replace(/\bsth\b/g,'something').replace(/\bsb\b/g,'somebody').replace(/\s+/g,' ').trim()}
function speak(t,rate){if(!window.speechSynthesis)return;try{speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(speakText(t));u.lang='en-GB';u.rate=rate||1;var vs=speechSynthesis.getVoices(),v=vs.filter(function(x){return /en[-_]GB/i.test(x.lang)})[0]||vs.filter(function(x){return /^en/i.test(x.lang)})[0];if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){}}
function cardsV(){var w=cur.words[idx],sn=seen();if(sn.indexOf(idx)<0){sn.push(idx);sv(cur.id+'_seen',sn)}
 var q=w.q?'<span class="badge Q">★ Affects an answer</span>':'';
 B.innerHTML='<div class="lbw"><div class="lbprog"><span>Card '+(idx+1)+' / '+cur.words.length+'</span><div class="bar"><i style="width:'+((idx+1)/cur.words.length*100)+'%"></i></div></div><div class="fc" id="fc"><div class="bd"><span class="badge '+w.t+'">'+TN[w.t]+'</span>'+q+'</div><div class="wd">'+esc(w.w)+'</div><div class="pr"><span class="ipa">'+esc(w.ipa)+'</span>'+(window.speechSynthesis?'<button class="spk" data-sp="1" title="Listen">🔊 Listen</button><button class="spk" data-sp="0.6" title="Slow">🐢 Slow</button>':'')+'</div><div class="hint">Tap the card to see the meaning</div><div class="bk"><div class="df">'+esc(w.d)+'</div><div class="tr"><div><b>UZ</b> '+esc(w.uz)+'</div><div><b>RU</b> '+esc(w.ru)+'</div></div><div class="ex">'+hl(w.ex,w.w)+'</div><div class="nt'+(w.q?' q':'')+'">'+esc(w.n)+'</div></div></div><div class="lbnav"><button class="btn gh" id="lbp"'+(idx?'':' disabled')+'>◀ Previous</button><button class="btn or" id="lbn">'+(idx<cur.words.length-1?'Next ▶':'Go to grammar ▶')+'</button></div></div>';
 var fc=document.getElementById('fc');fc.onclick=function(e){if(e.target.closest('.spk')){e.stopPropagation();speak(w.w,parseFloat(e.target.closest('.spk').getAttribute('data-sp')));return}fc.classList.toggle('fl')};
 document.getElementById('lbp').onclick=function(){idx--;cardsV()};
 document.getElementById('lbn').onclick=function(){if(idx<cur.words.length-1){idx++;cardsV()}else{step='gram';gi=0;render()}};
 var nsn=seen().length;ov.querySelector('[data-st=match]').disabled=nsn<cur.words.length}
function gramV(){var g=cur.grammar[gi];
 B.innerHTML='<div class="lbw"><div class="lbprog"><span>Rule '+(gi+1)+' / '+cur.grammar.length+'</span><div class="bar"><i style="width:'+((gi+1)/cur.grammar.length*100)+'%"></i></div></div><div class="gr"><h3>'+esc(g.h)+'</h3><p>'+esc(g.r)+'</p><div class="pat">'+esc(g.f)+'</div><div class="eg"><b>Band 8:</b> '+esc(g.ex)+'</div><div class="eg tx"><b>In the text:</b> '+esc(g.tx)+'</div><div class="yt">'+esc(g.my).replace('______','<input id="gin" autocomplete="off" autocapitalize="off">')+'</div><div class="fb" id="gfb"></div><button class="btn sm" id="gck">Check</button></div><div class="lbnav"><button class="btn gh" id="gp"'+(gi?'':' disabled')+'>◀ Previous</button><button class="btn or" id="gn">'+(gi<cur.grammar.length-1?'Next rule ▶':'Go to matching ▶')+'</button></div></div>';
 var inp=document.getElementById('gin'),fb=document.getElementById('gfb');
 function chk(){var v=inp.value.trim().toLowerCase().replace(/’/g,"'"),ok=g.a.toLowerCase().split(' / ').some(function(a){return a===v});inp.className=ok?'ok':'bad';fb.style.color=ok?'#14663a':'#c0392b';fb.textContent=ok?'✔ Correct!':'✘ Try again, or see the answer: '+g.a}
 document.getElementById('gck').onclick=chk;inp.addEventListener('keydown',function(e){if(e.key==='Enter')chk()});
 document.getElementById('gp').onclick=function(){gi--;gramV()};
 document.getElementById('gn').onclick=function(){if(gi<cur.grammar.length-1){gi++;gramV()}else{step='match';render()}}}
var M=null;
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function matchV(){var n=cur.words.length,rounds=Math.ceil(n/9),order=shuffle(cur.words.map(function(_,i){return i})),groups=[];
 for(var r=0;r<rounds;r++)groups.push(order.slice(Math.floor(r*n/rounds),Math.floor((r+1)*n/rounds)));
 M={groups:groups,r:0,first:0,total:0,sel:null};roundV()}
function roundV(){var ids=M.groups[M.r],terms=shuffle(ids),defs=shuffle(ids),done=0;
 B.innerHTML='<div class="lbw"><div class="lbprog"><span>Round '+(M.r+1)+' / '+M.groups.length+'</span><div class="bar"><i id="mpb" style="width:0"></i></div></div><p style="font-weight:700;margin:0 0 10px">Tap a word, then tap its meaning.</p><div class="mt"><div class="col" id="mc1">'+terms.map(function(i){return '<button class="mi" data-i="'+i+'">'+esc(cur.words[i].w)+'</button>'}).join('')+'</div><div class="col" id="mc2">'+defs.map(function(i){return '<button class="mi d" data-i="'+i+'">'+esc(cur.words[i].d)+'</button>'}).join('')+'</div></div></div>';
 var sel=null,missed={};
 B.querySelectorAll('.mi').forEach(function(b){b.onclick=function(){if(b.classList.contains('done'))return;var isT=b.parentNode.id==='mc1';
  if(isT){B.querySelectorAll('#mc1 .mi').forEach(function(x){x.classList.remove('sel')});b.classList.add('sel');sel=b;return}
  if(!sel)return;var a=sel.getAttribute('data-i'),c=b.getAttribute('data-i');
  if(a===c){sel.classList.remove('sel');sel.classList.add('done');b.classList.add('done');if(!missed[a])M.first++;M.total++;sel=null;done++;document.getElementById('mpb').style.width=(done/ids.length*100)+'%';if(done===ids.length)setTimeout(next,500)}
  else{missed[a]=1;b.classList.add('shake');setTimeout(function(){b.classList.remove('shake')},350)}}});
 function next(){if(M.r<M.groups.length-1){M.r++;roundV()}else resV()}}
function resV(){var n=cur.words.length,p=Math.round(M.first/n*100);sv(cur.id+'_m',Math.max(p,ld(cur.id+'_m',0)));
 B.innerHTML='<div class="lbw"><div class="lbres"><div class="bg">'+M.first+' / '+n+'</div><p style="font-size:20px;font-weight:800">matched correctly on the first try ('+p+'%)</p><p>'+(p>=80?'Excellent! You know this language well.':'Go back to the cards and try the matching again.')+'</p><div class="lbnav" style="justify-content:center"><button class="btn gh" id="rc">Back to the cards</button><button class="btn or" id="rm">Play again</button><button class="btn" id="rx">Finish</button></div></div></div>';
 document.getElementById('rc').onclick=function(){step='cards';idx=0;render()};document.getElementById('rm').onclick=matchV;document.getElementById('rx').onclick=close}
})();
}
