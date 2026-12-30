import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { markWriting, portContext, writingContext } from '../../lib/writingAi'
import PageFrame, { deleteDraft, forgetAutosave } from './PageFrame'
import { createPortal } from 'react-dom'
import { dropQueued, flushHandIns, isAuthError, isNetworkError, queueHandIn } from '../../lib/handinQueue'
import { fetchPage } from '../../lib/fetchPage'
import NativePage from '../practice/NativePage'
import PortedPage from '../practice/PortedPage'
import { forgetPort } from '../practice/portStore'
import { dropLessonDraft, flushLessonDraft, loadLessonDraft, sendLessonDraft } from '../../lib/lessonDraft'
import { NATIVE_RE, PORT_RE, SITE_PROJECT_URL, checkOnServer, clearNativeDraft, fetchExtras, workshopWordsSource, isAnswered, isLesson, lessonProgress, loadNativeDraft, nativeContent, questionNumbers, saveNativeDraft, serverCanMark, toServerAnswers } from '../../lib/nativePages'
import WritingFeedback from './WritingFeedback'
import { needsWorkshop, openWorkshop, saveWorkshopWords, useWorkshopGate, workshopDoneList } from '../../lib/workshopGate'

/*
 * One of Mr Ikromov's interactive HTML workshops set as homework
 * (2026-11-02). The file is shown inside the site in a sealed frame
 * (it can't reach the student's account). A small helper added to the
 * page picks up the score the workshop shows after "Submit" — e.g.
 * "Score: 14/18", "You got 14 out of 18" — and sends it here. A
 * workshop can also report it directly:
 *     parent.postMessage({ type: 'ielts-workshop-score', score: 14, max: 18 }, '*')
 * or call window.reportScore(14, 18). Pages with a #scoreBig box
 * (the thematic Reading book, 2026-11-05) are read from that box only,
 * so the workshop games' own scores never count. The student then presses
 * "Hand in". If no score is found, it is handed in as done (not for the server-checked pages, see SERVER_CHECKED).
 */

// Homework with a score is accepted from this percentage (2026-11-23).
// Shadowing pages stream their video from the project's storage. They were written with the
// first project's address; after the move to Frankfurt the site's own address is used instead.
const OLD_PROJECT_URL = 'https://grdfwleehlgoooizyowz.supabase.co'
export const PASS_PERCENT = 70

export const HELPER = `<script>(function(){
if(window.__IELTS_REPLAY){var sd=window.__IELTS_REPLAY>>>0;Math.random=function(){sd=(sd+1831565813)>>>0;var t=sd;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
try{window.localStorage.getItem('x')}catch(e){var mk=function(){var d={};return{getItem:function(k){return k in d?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}};try{Object.defineProperty(window,'localStorage',{value:mk()});Object.defineProperty(window,'sessionStorage',{value:mk()})}catch(_){}}
function qsNow(){var out=[];try{document.querySelectorAll('#answerReviewList .answer-item').forEach(function(el){var b=el.querySelector('b');var n=parseInt(((b&&b.textContent)||'').replace(/[^0-9]/g,''),10);if(n)out.push({n:n,ok:!el.classList.contains('wrong')})});if(!out.length)document.querySelectorAll('#res-details .res-row').forEach(function(el){var n=parseInt(((el.querySelector('.res-num')||{}).textContent||''),10);if(n)out.push({n:n,ok:el.classList.contains('is-correct')||el.classList.contains('is-right')})});if(!out.length&&Array.isArray(window._det))window._det.forEach(function(d){if(d&&d[3]!==null&&d[3]!==undefined)out.push({n:+d[0],ok:!!d[3]})})}catch(_){}return out.slice(0,80)}
var last='';function post(s,m,parts){s=+s;m=+m;if(!(m>0)||s<0||s>m)return;var qs=qsNow();var k=s+'/'+m+'|'+JSON.stringify(parts||[])+'|'+qs.length;if(k===last)return;last=k;parent.postMessage({type:'ielts-workshop-score',score:s,max:m,parts:parts||[],qs:qs},'*')}
window.reportScore=function(s,m){post(s,m,[])};
function t1(){return document.getElementById('answer')&&window.backToEdit&&document.getElementById('results')}function t1Res(){var r=t1();return r&&getComputedStyle(r).display!=='none'}function scan(){if(window.__ieltsExplicitScore)return;if(document.getElementById('essay')&&document.getElementById('workshopView'))return;if(t1())return;var sb=document.getElementById('scoreBig');if(sb){if(sb.offsetParent!==null){var tm=((sb.parentElement&&sb.parentElement.innerText)||'').match(/out\\s+of\\s+(\\d{1,3})/i);if(tm)post(parseInt(sb.textContent,10),+tm[1],[])}return}var rs=document.querySelector('.rcx-scorerow');if(rs){if(rs.offsetParent!==null){var bx=rs.querySelectorAll('.rcx-sbox .num');if(bx.length>1)post(parseInt(bx[0].textContent,10),parseInt(bx[1].textContent,10),[])}return}
var t=(document.body&&document.body.innerText)||'';var found=[];var m;
var re=/(score|result|correct|marks?|points?|you got|natija|ball|to'g'ri)[^0-9]{0,30}?(\\d{1,3})\\s*(?:\\/|out of|of|dan)\\s*(\\d{1,3})/ig;
while((m=re.exec(t)))found.push({s:+m[2],m:+m[3],at:m.index,label:t.slice(Math.max(0,m.index-30),m.index+m[0].length).replace(/\\s+/g,' ').trim()});
var re2=/(\\d{1,3})\\s*(?:\\/|out of|of)\\s*(\\d{1,3})\\s*(?:correct|right|points?|marks?)/ig;
while((m=re2.exec(t)))found.push({s:+m[1],m:+m[2],at:m.index,label:t.slice(Math.max(0,m.index-30),m.index+m[0].length).replace(/\\s+/g,' ').trim()});
var re3=/(\\d{1,3})\\s+out\\s+of\\s+(\\d{1,3})(?!\\s*(?:words|cards|pairs|questions answered))/ig;
while((m=re3.exec(t)))found.push({s:+m[1],m:+m[2],at:m.index,label:t.slice(Math.max(0,m.index-30),m.index+m[0].length).replace(/\\s+/g,' ').trim()});
found=found.filter(function(f){return f.m>0&&f.s>=0&&f.s<=f.m&&f.m<=200&&!/words|cards?\\b|pairs|card \\d/i.test(f.label)});if(!found.length)return;
var best=found[0];found.forEach(function(f){if(f.m>best.m||(f.m===best.m&&f.at>best.at))best=f});
var seen={};var parts=found.filter(function(f){var k=f.label;if(seen[k])return false;seen[k]=1;return true}).slice(0,8).map(function(f){return{score:f.s,max:f.m,label:f.label.slice(0,80)}});
post(best.s,best.m,parts)}
var pgLast='';function progTell(){var d=0,t=0,m,pt=document.getElementById('pt');if(pt&&(m=(pt.textContent||'').match(/(\\d+)\\s*\\/\\s*(\\d+)\\s*exercises/i))){d=+m[1];t=+m[2]}else{var hs=document.querySelectorAll('[data-ex]');hs.forEach(function(h){if(h.classList.contains('quick'))return;if(/^\\s*Extra\\b/i.test((h.textContent||'').slice(0,40)))return;t++;if(h.classList.contains('complete'))d++})}if(!t)return;var k=d+'/'+t;if(k===pgLast)return;pgLast=k;parent.postMessage({type:'ielts-progress',done:d,total:t},'*')}
var tt;function texts(){clearTimeout(tt);tt=setTimeout(function(){var out=[];document.querySelectorAll('textarea:not([data-noreport]),[contenteditable="true"]').forEach(function(el,i){var v=el.tagName==='TEXTAREA'?el.value:el.innerText;if(v&&v.trim().length>20)out.push({id:el.id||('box'+(i+1)),text:v.slice(0,20000)})});if(out.length)parent.postMessage({type:'ielts-workshop-text',texts:out},'*')},600)}
function ovOpen(){var cf=document.getElementById('confirm');if(t1()&&cf&&cf.classList.contains('show'))return true;if(t1Res())return true;var wv=document.getElementById('workshopView');if(wv&&!wv.classList.contains('hidden')&&document.getElementById('essay'))return true;var o=document.getElementById('ws-overlay');if(o&&getComputedStyle(o).display!=='none')return true;var ms=document.querySelectorAll('.modal-overlay');for(var i=0;i<ms.length;i++){if(getComputedStyle(ms[i]).display!=='none')return true}return false}
var mk=[];function marks(){if(!mk.length)return;if(!document.getElementById('ielts-mk-st')){var st=document.createElement('style');st.id='ielts-mk-st';st.textContent='.ielts-mk{box-shadow:0 0 0 3px #dc2626!important;border-radius:6px}'+mk.map(function(n){return '[data-q="'+n+'"]'}).join(',')+'{box-shadow:0 0 0 3px #dc2626!important;border-radius:6px}';document.head.appendChild(st)}document.querySelectorAll('.q-num,.footer__navbtn,.navbtn,.nb').forEach(function(el){var n=parseInt((el.textContent||'').replace(/[^0-9]/g,''),10);if(n&&mk.indexOf(n)>=0)el.classList.add('ielts-mk')})}
window.addEventListener('message',function(e){if(e.data&&e.data.type==='ielts-mark-questions'&&Array.isArray(e.data.nums)){mk=e.data.nums.map(Number).filter(function(n){return n>0&&n<200});var o=document.getElementById('ielts-mk-st');if(o)o.remove();marks()}});
var ws2Last='';function wsProg2(){if(!document.getElementById('wsOverlay'))return;var bs=document.querySelectorAll('.mtab.wk');if(!bs.length)return;var d=[];bs.forEach(function(b,i){var sm=b.querySelector('small');if(sm&&(sm.textContent||'').trim()==='100%')d.push('P'+(i+1))});var k=bs.length+'|'+d.join(',');if(k===ws2Last)return;ws2Last=k;parent.postMessage({type:'ielts-workshop-progress',total:bs.length,done:d},'*')}
var wsLast='';function wsProg(){if(!document.getElementById('ws-overlay'))return;var bs=document.querySelectorAll('#ws-tabs .ws-tab');var d=[];bs.forEach(function(b){if(b.querySelector('.ws-done'))d.push((b.textContent||'').replace(/\u2713/g,'').trim())});var k=bs.length+'|'+d.join(',');if(k===wsLast)return;wsLast=k;parent.postMessage({type:'ielts-workshop-progress',total:bs.length||0,done:d},'*')}
window.addEventListener('message',function(e){if(e.data&&e.data.type==='ielts-open-workshop'){try{if(window.openWorkshop){window.openWorkshop()}else{var wb=document.querySelectorAll('.mtab.wk'),wt=null;wb.forEach(function(b){var sm=b.querySelector('small');if(!wt&&!(sm&&(sm.textContent||'').trim()==='100%'))wt=b});if(wt)wt.click()}}catch(_){}}});
var ovLast=null;function ovTell(){var v=ovOpen();if(v!==ovLast){ovLast=v;parent.postMessage({type:'ielts-overlay',open:v},'*')}}
window.addEventListener('message',function(e){if(!e.data||e.data.type!=='ielts-close-overlay')return;if(t1()){var cf=document.getElementById('confirm');if(cf&&cf.classList.contains('show'))cf.classList.remove('show');else if(t1Res()&&window.backToEdit)window.backToEdit();setTimeout(ovTell,50);return}var hb=document.getElementById('hdrBack');var wv=document.getElementById('workshopView');if(hb&&wv&&!wv.classList.contains('hidden')){hb.click();setTimeout(ovTell,50);return}var x=document.getElementById('ws-x');var o=document.getElementById('ws-overlay');if(o&&getComputedStyle(o).display!=='none'){if(x)x.click();else o.style.display='none'}else{var ms=document.querySelectorAll('.modal-overlay');for(var i=0;i<ms.length;i++){if(getComputedStyle(ms[i]).display!=='none'){var c=ms[i].querySelector('.modal-close-btn');if(c)c.click();else ms[i].style.display='none'}}}setTimeout(ovTell,50)});
// Russian under the Uzbek on the Workshop word cards (2026-11-07; the site sends the words).
var RU=null,ruT=0;
function ruApply(){if(!RU)return;if(!document.getElementById('ielts-ru-st')){var st=document.createElement('style');st.id='ielts-ru-st';st.textContent='.ielts-ru{display:block;font-size:.74em;font-weight:700;color:#55607a;margin-top:3px;line-height:1.3}.ielts-ru b{font-size:.75em;font-weight:800;letter-spacing:.04em;background:rgba(85,96,122,.14);border-radius:5px;padding:0 4px;margin-right:5px}';document.head.appendChild(st)}
 document.querySelectorAll('.ws-uz,.ws-uzb').forEach(function(el){if(el.querySelector('.ielts-ru'))return;var t=(el.textContent||'').trim();var r=RU[t];if(!r)return;var s=document.createElement('span');s.className='ielts-ru';s.setAttribute('lang','ru');s.innerHTML='<b>RU</b>';s.appendChild(document.createTextNode(r));el.appendChild(s)})}
window.addEventListener('message',function(e){if(e.data&&e.data.type==='ielts-ru'&&e.data.map&&typeof e.data.map==='object'){RU=e.data.map;ruApply();new MutationObserver(function(){clearTimeout(ruT);ruT=setTimeout(ruApply,60)}).observe(document.body,{childList:true,subtree:true})}});
// Before the page's own Submit: which questions are still empty, tap to go there (2026-11-07).
function preSubmit(){
var R=function(){try{if(typeof isAnswered==='function'){var L=typeof ALLQ!=='undefined'?ALLQ:(typeof allQuestions!=='undefined'?allQuestions:null);if(L)return {list:L.slice(),ok:function(n){return isAnswered(n)},go:function(n){try{scrollToQuestion(n)}catch(_){}}}}
 if(typeof answered==='function'&&typeof TEST!=='undefined'&&TEST.key){var l=[];for(var k in TEST.key)if(+k)l.push(+k);return {list:l,ok:function(n){return answered(n)},go:function(n){try{goTo(n)}catch(_){}}}}}catch(_){}return null};
var ask=typeof askSubmit==='function'?askSubmit:null,pass=false;
if(!R())return;
try{parent.postMessage({type:'ielts-has-submit'},'*')}catch(_){}
var st=document.createElement('style');st.textContent='#ielts-pre{position:fixed;inset:0;z-index:2147483500;background:rgba(15,22,38,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,Segoe UI,sans-serif}#ielts-pre .bx{background:#fff;color:#17213a;border-radius:20px;max-width:440px;width:100%;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.3)}#ielts-pre h3{margin:0 0 4px;font-size:20px}#ielts-pre p{margin:0 0 12px;color:#4a5570;font-size:15px}#ielts-pre .ns{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 16px;max-height:180px;overflow:auto}#ielts-pre .ns button{min-width:42px;height:38px;border-radius:12px;border:1.5px solid #f2b8c0;background:#fdecef;color:#b23a48;font-weight:800;font-size:15px;cursor:pointer}#ielts-pre .row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}#ielts-pre .b1,#ielts-pre .b2{border:0;border-radius:14px;padding:11px 18px;font-weight:800;font-size:15px;cursor:pointer}#ielts-pre .b1{background:#2456b0;color:#fff}#ielts-pre .b2{background:#efede6;color:#17213a}';document.head.appendChild(st);
function sheet(info,el){var empty=info.list.filter(function(n){return !info.ok(n)}),tot=info.list.length;
 var o=document.createElement('div');o.id='ielts-pre';
 o.innerHTML='<div class="bx" role="dialog" aria-modal="true"><h3>'+(tot-empty.length)+' of '+tot+' answered</h3><p>'+(empty.length===1?'1 question is still empty. Tap it to go there.':empty.length+' questions are still empty. Tap a number to go there.')+'</p><div class="ns">'+empty.map(function(n){return '<button data-n="'+n+'">'+n+'</button>'}).join('')+'</div><div class="row"><button class="b2" data-x="submit">Submit anyway</button><button class="b1" data-x="back">Keep working</button></div></div>';
 document.body.appendChild(o);
 o.addEventListener('click',function(e){var b=e.target.closest('button');if(!b&&e.target===o){o.remove();return}if(!b)return;
  if(b.dataset.n){o.remove();info.go(+b.dataset.n);return}
  if(b.dataset.x==='back'){o.remove();return}
  if(b.dataset.x==='submit'){o.remove();pass=true;
   if(ask&&typeof doSubmit==='function'){try{doSubmit()}catch(_){}pass=false;return}
   var c=window.confirm;window.confirm=function(){return true};try{el.click()}finally{window.confirm=c;pass=false}}})}
document.addEventListener('click',function(e){if(pass)return;var el=e.target.closest&&e.target.closest('button,[role=button],a,div');if(!el)return;
 var hit=el.id==='deliver-button'||(ask&&(el.onclick===ask||el.onclick===window.askSubmit));if(!hit)return;
 if((typeof submitted!=='undefined'&&submitted)||(typeof resultsShown!=='undefined'&&resultsShown))return;
 var info=R();if(!info)return;var empty=info.list.filter(function(n){return !info.ok(n)});if(!empty.length)return;
 e.preventDefault();e.stopImmediatePropagation();sheet(info,el)},true)}
// Listening pages: highlight words, like the real computer test (2026-11-07).
function hlSetup(){
if(!document.querySelector('audio'))return;
if(typeof window.applyHL==='function'||typeof window.applyHighlight==='function'||document.getElementById('ielts-hlmenu'))return;
var st=document.createElement('style');st.textContent='mark.ielts-hl{background:#ffe14d;color:inherit;border-radius:2px;padding:0;cursor:pointer}#ielts-hlmenu{position:fixed;z-index:2147483600;display:none;gap:4px;background:#1f2340;border-radius:10px;padding:4px;box-shadow:0 6px 18px rgba(0,0,0,.25);transform:translateX(-50%)}#ielts-hlmenu button{border:0;background:transparent;color:#fff;font:600 14px system-ui,sans-serif;padding:7px 12px;border-radius:7px;cursor:pointer}#ielts-hlmenu button:hover{background:rgba(255,255,255,.15)}';document.head.appendChild(st);
var menu=document.createElement('div');menu.id='ielts-hlmenu';document.body.appendChild(menu);
var store=[],busy=false,pending=null;
function skip(n){var e=n.parentNode;while(e&&e!==document.body){var t=e.nodeName;if(t==='SCRIPT'||t==='STYLE'||t==='TEXTAREA'||t==='SELECT'||t==='OPTION'||t==='BUTTON'||t==='AUDIO'||e.id==='ielts-hlmenu')return true;e=e.parentNode}return false}
function nodes(){var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),a=[],n,pos=0;while((n=w.nextNode())){if(skip(n))continue;a.push({n:n,s:pos});pos+=n.nodeValue.length}return {list:a,text:a.map(function(x){return x.n.nodeValue}).join('')}}
function offset(all,node,off){if(node.nodeType!==3){var k=node.childNodes[off];if(k){var w=document.createTreeWalker(k,NodeFilter.SHOW_TEXT,null),f=k.nodeType===3?k:w.nextNode();if(f){node=f;off=0}}else{var w2=document.createTreeWalker(node,NodeFilter.SHOW_TEXT,null),l=null,x;while((x=w2.nextNode()))l=x;if(l){node=l;off=l.nodeValue.length}}}
 for(var i=0;i<all.list.length;i++)if(all.list[i].n===node)return all.list[i].s+off;return -1}
function unwrap(){var ms=document.querySelectorAll('mark.ielts-hl');for(var i=0;i<ms.length;i++){var m=ms[i],p=m.parentNode;if(!p)continue;while(m.firstChild)p.insertBefore(m.firstChild,m);p.removeChild(m);p.normalize()}}
function apply(){busy=true;try{unwrap();
 store.forEach(function(h,hi){var all=nodes();var at=all.text.indexOf(h.pre+h.t+h.post);var s=at>=0?at+h.pre.length:-1;
  if(s<0){var best=-1,i=all.text.indexOf(h.t);while(i>=0){if(best<0||Math.abs(i-h.s)<Math.abs(best-h.s))best=i;i=all.text.indexOf(h.t,i+1)}s=best}
  if(s<0)return;h.s=s;var e=s+h.t.length;
  all.list.forEach(function(x){var a=Math.max(s,x.s),b=Math.min(e,x.s+x.n.nodeValue.length);if(a>=b)return;
   var n=x.n;if(!n.parentNode)return;var ra=a-x.s,rb=b-x.s,mid=ra>0?n.splitText(ra):n;if(rb-ra<mid.nodeValue.length)mid.splitText(rb-ra);
   var m=document.createElement('mark');m.className='ielts-hl';m.setAttribute('data-h',hi);mid.parentNode.insertBefore(m,mid);m.appendChild(mid)})})}catch(_){}
 setTimeout(function(){busy=false},0)}
function hide(){menu.style.display='none';pending=null}
function show(x,y,below,html){menu.innerHTML=html;menu.style.display='flex';menu.style.left=Math.max(70,Math.min(innerWidth-70,x))+'px';menu.style.top=(below?y+8:Math.max(4,y-48))+'px'}
var t=0;
function onSel(){clearTimeout(t);t=setTimeout(function(){var s=getSelection();if(!s||s.isCollapsed||!s.rangeCount)return;var r=s.getRangeAt(0);var txt=r.toString();if(!txt.trim()||txt.length>600)return;
 var a=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentNode;if(a&&a.closest&&a.closest('input,textarea,select,#ielts-hlmenu'))return;
 var all=nodes(),s0=offset(all,r.startContainer,r.startOffset),e0=offset(all,r.endContainer,r.endOffset);if(s0<0||e0<=s0)return;
 pending={s:s0,t:all.text.slice(s0,e0),pre:all.text.slice(Math.max(0,s0-24),s0),post:all.text.slice(e0,e0+24)};
 var b=r.getBoundingClientRect(),touch=matchMedia&&matchMedia('(pointer: coarse)').matches;
 show(b.left+b.width/2,touch?b.bottom:b.top,touch,'<button data-hl="add">Highlight</button>')},300)}
document.addEventListener('selectionchange',onSel);document.addEventListener('mouseup',onSel);
menu.addEventListener('mousedown',function(e){e.preventDefault()});
menu.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var k=b.getAttribute('data-hl');
 if(k==='add'&&pending){store.push(pending);try{getSelection().removeAllRanges()}catch(_){}apply()}
 else if(k==='del'){store.splice(+b.getAttribute('data-i'),1);apply()}
 else if(k==='clear'){store=[];apply()}
 hide()});
document.addEventListener('click',function(e){var m=e.target.closest&&e.target.closest('mark.ielts-hl');if(m){var s=getSelection();if(s&&!s.isCollapsed)return;var r=m.getBoundingClientRect();show(r.left+r.width/2,r.top,false,'<button data-hl="del" data-i="'+m.getAttribute('data-h')+'">Remove highlight</button><button data-hl="clear">Clear all</button>');return}
 if(!(e.target.closest&&e.target.closest('#ielts-hlmenu')))setTimeout(function(){var s=getSelection();if(!s||s.isCollapsed)hide()},0)});
document.addEventListener('scroll',function(){if(menu.style.display!=='none'&&!pending)hide()},true);
var mt=0;new MutationObserver(function(){if(busy||!store.length)return;clearTimeout(mt);mt=setTimeout(function(){apply()},120)}).observe(document.body,{childList:true,subtree:true,characterData:true})}
function small(){return window.innerWidth<760}
function wsPhone(){if(document.getElementById('ielts-wsph'))return;var st=document.createElement('style');st.id='ielts-wsph';st.textContent='@media (max-width:759px){#wsOverlay.open{position:fixed!important;top:0!important;left:0!important;right:0!important;bottom:0!important;height:auto!important;max-height:none!important;z-index:2147483000;display:block!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch}#wsOverlay.open .ws-body{flex:none!important;overflow:visible!important;height:auto!important;min-height:0}#wsOverlay .ws-top{position:sticky;top:0;z-index:6;background:#fff;padding:8px 10px!important;display:flex!important;flex-wrap:wrap;align-items:center;gap:6px 8px;box-shadow:0 4px 10px -8px rgba(0,0,0,.35)}body.dark #wsOverlay .ws-top{background:#111827}#wsOverlay .ws-back{height:34px;padding:0 10px!important;font-size:.85rem!important;margin:0!important}#wsOverlay .ws-title{flex:1 1 0;min-width:0;font-size:1rem!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0!important}#wsOverlay .ws-title small{display:none!important}#wsOverlay .ws-tabs{flex:1 1 100%;display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;overflow-x:auto;gap:6px!important;margin:0!important;padding:0 0 2px!important}#wsOverlay .ws-tab{flex:0 0 auto!important;width:auto!important;min-width:0!important;padding:6px 12px!important;font-size:.85rem!important;white-space:nowrap}#wsOverlay .ws-paused{display:none!important}#wsOverlay .ws-intro{font-size:.9rem!important;line-height:1.45;padding:10px 12px!important;margin-bottom:10px!important}#ws-overlay #ws-tabs{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto;gap:6px!important;padding:8px 10px!important}#ws-overlay #ws-tabs .ws-tab{flex:0 0 auto!important;white-space:nowrap;padding:6px 12px!important;font-size:.85rem!important}#ws-overlay .ws-help{font-size:.9rem!important;line-height:1.45}.ws-bank{position:sticky!important;top:0;z-index:5;max-height:30vh;overflow-y:auto!important;background:#fff!important;box-shadow:0 8px 14px -10px rgba(0,0,0,.4)}.ws-bank .ws-chip{font-size:.9rem!important;padding:4px 10px!important;margin:3px!important}body.ielts-m .navbar>.ngroup,body.ielts-m .ngroup{min-width:0!important;flex:0 0 calc(100vw - 24px)!important;max-width:calc(100vw - 24px)!important;box-sizing:border-box}body.ielts-m .ngroup .ngt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}body.ielts-m .ngroup .nbtns{flex-wrap:wrap}}';document.head.appendChild(st);var nb=document.querySelector('.navbar');var cur=document.querySelector('.ngroup.cur');if(small()&&nb&&cur)try{nb.scrollLeft=cur.offsetLeft-8}catch(_){}}
function fitTables(){if(!small())return;document.querySelectorAll('table').forEach(function(t){if(t.getAttribute('data-ielts-fit'))return;var p=t.parentElement;if(!p)return;if(t.scrollWidth<=p.clientWidth+2)return;t.setAttribute('data-ielts-fit','1');var w=document.createElement('div');w.className='ielts-swipe';w.style.cssText='overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%;margin:0 0 .5rem';var h=document.createElement('div');h.textContent='Swipe the table sideways \u2192';h.style.cssText='font-size:11px;font-weight:700;color:#92400e;margin:2px 0 4px';p.insertBefore(h,t);p.insertBefore(w,t);w.appendChild(t);var cols=0;t.querySelectorAll('tr').forEach(function(r){cols=Math.max(cols,r.children.length)});t.style.width='auto';t.style.minWidth=Math.min(Math.max(cols,2)*150,900)+'px';t.style.fontSize='.86rem';t.querySelectorAll('th,td').forEach(function(c){c.style.padding='.35rem .45rem'})})}
function writingPhone(){if(!(window.innerWidth<480)||!(document.getElementById('essay')||t1())||!document.querySelector('.header .brand'))return;var st=document.createElement('style');st.textContent='.header .brand{display:none}.header{padding:0 12px}';document.head.appendChild(st)}
function t1Tabs(){var pc=document.querySelector('.panels-container');if(!t1()||!pc||document.getElementById('ielts-mtabs'))return;var st=document.createElement('style');st.textContent='body.ielts-t1 .left-panel{border:0!important}body.ielts-t1.ielts-w .left-panel{display:none!important}body.ielts-t1:not(.ielts-w) .right-panel{display:none!important}#ielts-mtabs{display:flex;gap:6px;padding:8px 20px;position:sticky;top:60px;z-index:5;background:#fff;border-bottom:1px solid #e5e7eb}#ielts-mtabs button{flex:1;height:40px;border-radius:10px;border:1.5px solid #d97706;background:#fff;color:#92400e;font-weight:800;font-size:.95rem}#ielts-mtabs button.on{background:#d97706;color:#fff}';document.head.appendChild(st);document.body.classList.add('ielts-t1');var bar=document.createElement('div');bar.id='ielts-mtabs';var a=document.createElement('button');a.type='button';a.textContent='Graphic';var b=document.createElement('button');b.type='button';b.textContent='Write';bar.appendChild(a);bar.appendChild(b);pc.parentNode.insertBefore(bar,pc);var tp=document.querySelector('.task-prompt strong');if(tp)tp.textContent='Study the task below, then press Write to write your report.';function show(w){document.body.classList.toggle('ielts-w',w);a.className=w?'':'on';b.className=w?'on':''}a.onclick=function(){show(false)};b.onclick=function(){show(true);setTimeout(function(){var t=document.getElementById('answer');if(t)t.focus()},50)};show(false)}
function mobile(){try{writingPhone()}catch(_){}if(!small())return;try{t1Tabs()}catch(_){};var tc=document.querySelector('.test-container')||(document.querySelector('.part .passage-container')&&document.querySelector('.main'));if(!tc||!document.querySelector('.passage-container')||!document.querySelector('.questions-container')||document.getElementById('ielts-mtabs'))return;
var st=document.createElement('style');st.textContent='body.ielts-m{height:100vh;height:100dvh}body.ielts-m .header{padding:.4rem .75rem}body.ielts-m .header__candidate{display:none}body.ielts-m .header__timer{padding:.2rem .7rem;font-size:.95rem}body.ielts-m .test-container{flex-direction:column;height:auto!important;flex:1;min-height:0}body.ielts-m .divider{display:none!important}body.ielts-m .passage-container,body.ielts-m .questions-container{flex:1 1 auto!important;width:100%!important;max-width:none!important;min-height:0}body.ielts-m.ielts-q .passage-container{display:none!important}body.ielts-m:not(.ielts-q) .questions-container{display:none!important}body.ielts-m .footer{flex-wrap:wrap;gap:.4rem;padding:.45rem .6rem}body.ielts-m .footer__navwrap{flex:1 1 100%;flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px}body.ielts-m .footer__navbtn{flex:0 0 auto}body.ielts-m .part.active{flex-direction:column}body.ielts-m .navbar{display:flex!important;overflow-x:auto;gap:.4rem;padding:.4rem .6rem}body.ielts-m .navbar>*{flex:0 0 auto;min-width:150px}body.ielts-m .navpart{flex-wrap:nowrap;flex:0 0 auto}body.ielts-m .navbtn{flex:0 0 auto}body.ielts-m .header__right{gap:.4rem}#ielts-mtabs{display:flex;gap:6px;padding:6px 8px;background:#fff;border-bottom:1px solid #e5e7eb;flex-shrink:0}#ielts-mtabs button{flex:1;height:38px;border-radius:10px;border:1.5px solid #d97706;background:#fff;color:#92400e;font-weight:800;font-size:.95rem}#ielts-mtabs button.on{background:#d97706;color:#fff}body.ielts-m.inws #ielts-mtabs,body.ielts-m.inws #mainTabs{display:none!important}body.ielts-m.inws .ws-overlay.open{overflow-y:auto!important;-webkit-overflow-scrolling:touch}body.ielts-m.inws .ws-overlay.open .ws-top{flex-shrink:0}body.ielts-m.inws .ws-overlay.open .ws-body{flex:none!important;overflow:visible!important;min-height:0}';
document.head.appendChild(st);document.body.classList.add('ielts-m');var bar=document.createElement('div');bar.id='ielts-mtabs';var a=document.createElement('button');a.type='button';a.textContent='Passage';var b=document.createElement('button');b.type='button';b.textContent='Questions';bar.appendChild(a);bar.appendChild(b);tc.parentNode.insertBefore(bar,tc);
function show(q){document.body.classList.toggle('ielts-q',q);a.className=q?'':'on';b.className=q?'on':'';setTimeout(function(){try{fitTables()}catch(_){}},30)}a.onclick=function(){show(false)};b.onclick=function(){show(true)};show(false);
var siv=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(){try{if(this.closest&&this.closest('.passage-container')&&document.body.classList.contains('ielts-q'))show(false)}catch(_){}return siv.apply(this,arguments)};
document.addEventListener('click',function(e){var t=e.target;if(t&&t.closest&&(t.closest('.footer__navbtn')||t.closest('.footer .navbtn')))show(true)},true)}
/* AUTOSAVE (2026-11-09): a phone may reload the page while the student is in another app or tab, and every answer was lost. The page cannot keep anything itself, so it sends its answers (and which Workshop step is open) to the site, and gets them back when it opens again. */
var asOn=false,asT=0;function asFields(root){if(!root)return[];return Array.prototype.slice.call(root.querySelectorAll('input,select,textarea')).filter(function(el){var t=(el.type||'').toLowerCase();return t!=='hidden'&&t!=='file'&&t!=='button'&&t!=='submit'&&t!=='reset'&&t!=='range'&&!el.closest('#ielts-pre')&&!el.hasAttribute('data-noreport')})}
function asOv(){return document.getElementById('ws-overlay')||document.getElementById('wsOverlay')}
function asSig(el){return el.tagName+'|'+(el.type||'')+'|'+(el.name||el.id||el.getAttribute('data-q')||'')}
function asVal(el){var t=(el.type||'').toLowerCase();return(t==='radio'||t==='checkbox')?(el.checked?1:0):String(el.value||'').slice(0,5000)}
function asPack(list){return list.map(function(el){return[asSig(el),asVal(el)]})}
function asSnap(){var ov=asOv();var main=asFields(document).filter(function(el){return!ov||!ov.contains(el)});var o={v:1,f:asPack(main)};if(RP&&rLog.length)o.r=rLog;if(ov&&ov.offsetWidth>0){var tabs=Array.prototype.slice.call(document.querySelectorAll('#ws-tabs .ws-tab'));var on=-1;tabs.forEach(function(b,i){if(b.classList.contains('on'))on=i});o.ws={tab:on,f:asPack(asFields(ov))}}return o}
function asHas(o){var any=function(a){return a.some(function(x){return x[1]!==''&&x[1]!==0})};return any(o.f)||Boolean(o.ws)||Boolean(o.r&&o.r.length)}
function asSave(){if(!asOn)return;try{var o=asSnap();parent.postMessage({type:'ielts-autosave',data:asHas(o)?JSON.stringify(o):''},'*')}catch(_){}}
function asLater(){if(!asOn)return;clearTimeout(asT);asT=setTimeout(asSave,700)}
function asPut(list,saved){var n=0;list.forEach(function(el,i){var s=saved[i];if(!s||s[0]!==asSig(el))return;var t=(el.type||'').toLowerCase(),v=s[1];if(t==='radio'){if(v===1&&!el.checked){el.click();n++}}else if(t==='checkbox'){if(Boolean(v)!==el.checked){el.click();n++}}else if(typeof v==='string'&&v!==''&&el.value!==v){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));n++}});return n}
function asToast(){var t=document.createElement('div');t.textContent='Your answers were brought back.';t.setAttribute('style','position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483000;background:#17213a;color:#fff;font:700 14px/1.3 system-ui,sans-serif;padding:10px 16px;border-radius:14px;box-shadow:0 6px 20px rgba(0,0,0,.25)');document.body.appendChild(t);setTimeout(function(){t.remove()},3200)}
function asRestore(raw){var o=null;try{o=raw?JSON.parse(raw):null}catch(_){}if(!o||o.v!==1){asOn=true;return}if(RP&&o.r&&o.r.length){if(rLog.length)return;rLog=o.r.slice();setTimeout(function(){rPlay(o.r.slice(),function(){try{asPut(asFields(document),o.f||[])}catch(_){}asOn=true;asToast()})},450);return}setTimeout(function(){var n=0;try{n+=asPut(asFields(document).filter(function(el){var ov=asOv();return!ov||!ov.contains(el)}),o.f||[])}catch(_){}if(!o.ws){asOn=true;if(n)asToast();return}try{if(window.openWorkshop)window.openWorkshop();else{var b=document.getElementById('wsBtn');if(b)b.click()}}catch(_){}setTimeout(function(){try{var tabs=document.querySelectorAll('#ws-tabs .ws-tab');if(o.ws.tab>=0&&tabs[o.ws.tab]&&!tabs[o.ws.tab].classList.contains('on'))tabs[o.ws.tab].click()}catch(_){}setTimeout(function(){try{n+=asPut(asFields(asOv()),o.ws.f||[])}catch(_){}asOn=true;asToast()},300)},300)},450)}
window.addEventListener('message',function(e){if(e.data&&e.data.type==='ielts-autosave-state')asRestore(e.data.data)});
setTimeout(function(){asOn=true},6000);
document.addEventListener('input',asLater,true);document.addEventListener('change',asLater,true);document.addEventListener('click',asLater,true);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')asSave()});window.addEventListener('pagehide',asSave);
/* REPLAY (2026-12-07): Grammar and Vocabulary pages keep their progress (right answers, tries, points, the page you are on) only inside the page, so a reload wiped everything the form fields could not hold. For these pages the site gives the page the same "random" order every time for this student, and the page notes each tap, typed answer and drag. When the student comes back they are played again, quickly, and the page is exactly where it was. */
var RP=window.__IELTS_REPLAY,rLog=[],rBusy=false,rCur=null,RMAX=3000;
function rSkip(n){return n.nodeType!==1||n.id==='ielts-hlmenu'||n.id==='ielts-pre'||n.id==='ielts-au'||n.id==='ielts-mtabs'||n.id==='ielts-replay'||(n.classList&&(n.classList.contains('ielts-hl')||n.classList.contains('confetti')||n.classList.contains('xp-pop')||n.classList.contains('toast')))}
function rKids(p){var o=[],c=p.children;for(var i=0;i<c.length;i++){if(!rSkip(c[i]))o.push(c[i])}return o}
function rPath(el){var a=[];while(el&&el!==document.body){var p=el.parentNode;if(!p||p.nodeType!==1)return null;var i=rKids(p).indexOf(el);if(i<0)return null;a.unshift(i);el=p}return el===document.body?a.join('.'):null}
function rFind(s){if(typeof s!=='string')return null;var el=document.body,a=s===''?[]:s.split('.');for(var i=0;i<a.length;i++){var n=rKids(el)[+a[i]];if(!n)return null;el=n}return el}
function rTarget(e){var t=e.target;while(t&&t!==document.body&&t.nodeType===1&&rSkip(t))t=t.parentNode;return t&&t.nodeType===1?t:null}
function rUi(t){return Boolean(t.closest&&t.closest('#ielts-hlmenu,#ielts-au,#ielts-pre,#ielts-replay'))}
function rClk(t){for(var n=t;n&&n!==document.body&&n.nodeType===1;n=n.parentNode){if(n.matches&&n.matches('a,button,input,select,textarea,summary,[onclick],[role=button],[tabindex]'))return true;try{if(getComputedStyle(n).cursor==='pointer')return true}catch(_){}}return false}
var rT0=0;
function rAdd(x){if(rLog.length>=RMAX)return;var nw=Date.now();x[4]=rT0?Math.min(nw-rT0,600000):0;rT0=nw;rLog.push(x);rCur=x;setTimeout(function(){if(rCur===x)rCur=null},0);asLater()}
function rOk(e){return RP&&!rBusy&&asOn&&e.isTrusted}
if(RP){
document.addEventListener('click',function(e){if(!rOk(e))return;var t=rTarget(e);if(!t||rUi(t)||(t.closest&&t.closest('label')&&t.tagName!=='INPUT'))return;if(!rClk(t))return;var p=rPath(t);if(p===null)return;rAdd(['c',p,t.tagName.toLowerCase(),0])},true);
document.addEventListener('input',function(e){if(!rOk(e))return;var t=e.target;if(!t||!/^(INPUT|TEXTAREA)$/.test(t.tagName)||rUi(t))return;var ty=(t.type||'').toLowerCase();if(ty==='radio'||ty==='checkbox'||ty==='file'||ty==='range'||ty==='hidden')return;var p=rPath(t);if(p===null)return;var v=String(t.value||'').slice(0,5000),l=rLog[rLog.length-1];if(l&&l[0]==='i'&&l[1]===p){l[3]=v;asLater();return}rAdd(['i',p,t.tagName.toLowerCase(),v])},true);
document.addEventListener('change',function(e){if(!rOk(e))return;var t=e.target;if(!t||!/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||rUi(t))return;var ty=(t.type||'').toLowerCase();if(ty==='radio'||ty==='checkbox'||ty==='file'||ty==='range'||ty==='hidden')return;var p=rPath(t);if(p===null)return;rAdd(['g',p,t.tagName.toLowerCase(),String(t.value||'').slice(0,5000)])},true);
document.addEventListener('keydown',function(e){if(!rOk(e)||e.repeat)return;var k=e.key;if(k!=='Enter'&&k!=='ArrowLeft'&&k!=='ArrowRight'&&k!==' ')return;var t=e.target&&e.target.nodeType===1?e.target:document.body;if(rUi(t)||(k==='Enter'&&t.tagName!=='INPUT'&&t.tagName!=='BODY')||(k===' '&&/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName)))return;var p=rPath(t);if(p===null)return;rAdd(['k',p,t.tagName.toLowerCase(),k])},true);
document.addEventListener('dragstart',function(e){if(!rOk(e))return;var t=rTarget(e);if(!t||rUi(t))return;var p=rPath(t);if(p===null)return;rAdd(['d',p,t.tagName.toLowerCase(),''])},true);
document.addEventListener('drop',function(e){if(!rOk(e))return;var t=rTarget(e);if(!t||rUi(t))return;var p=rPath(t);if(p===null)return;rAdd(['p',p,t.tagName.toLowerCase(),''])},true);
/* A link to a place on the same page that the page does not handle itself would load the whole site inside the frame and blank the lesson. */
document.addEventListener('click',function(e){if(e.defaultPrevented||!e.isTrusted)return;var a=e.target&&e.target.closest?e.target.closest('a[href^="#"]'):null;if(!a)return;e.preventDefault();var id=(a.getAttribute('href')||'').slice(1),t=id?document.getElementById(id):null;if(t&&t.scrollIntoView){try{t.scrollIntoView({behavior:'smooth',block:'start'})}catch(_){}}},false);
/* A tap that only started a sound or the microphone is not played again. */
var rPlay0=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(rCur&&rCur[0]==='c')rCur[3]=1;return rPlay0.apply(this,arguments)};
try{if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){var rGum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=function(){if(rCur&&rCur[0]==='c')rCur[3]=1;return rGum.apply(null,arguments)}}}catch(_){}
try{if(window.speechSynthesis){var rSp=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=function(u){if(rCur&&rCur[0]==='c')rCur[3]=1;return rSp(u)}}}catch(_){}
}
function rPlay(log,done){
var rst=window.setTimeout,rct=window.clearTimeout,i=0,dt=null,ov=null,stubs=[],vt=0,vq=[],vn=0;rBusy=true;
try{ov=document.createElement('div');ov.id='ielts-replay';ov.setAttribute('style','position:fixed;inset:0;z-index:2147483002;background:rgba(255,255,255,.72);display:flex;align-items:center;justify-content:center;font:800 15px/1.3 system-ui,sans-serif;color:#17213a;cursor:progress');ov.textContent='Bringing your answers back…';document.body.appendChild(ov)}catch(_){}
window.setTimeout=function(f,d){var a=[].slice.call(arguments,2);var id=++vn+1e9;vq.push({t:vt+Math.max(0,+d||0),id:id,f:f,a:a});return id};window.clearTimeout=function(id){for(var q=0;q<vq.length;q++)if(vq[q].id===id){vq.splice(q,1);return}try{rct(id)}catch(_){}};
function adv(to){for(;;){var b=-1;for(var q=0;q<vq.length;q++){if(vq[q].t<=to&&(b<0||vq[q].t<vq[b].t||(vq[q].t===vq[b].t&&vq[q].id<vq[b].id)))b=q}if(b<0)break;var it=vq.splice(b,1)[0];vt=Math.max(vt,it.t);try{if(typeof it.f==='function')it.f.apply(window,it.a)}catch(_){}}vt=Math.max(vt,to)}
var ofc=HTMLElement.prototype.focus;HTMLElement.prototype.focus=function(){var el=this;try{ofc.apply(el,arguments)}catch(_){}try{if(!document.hasFocus())el.dispatchEvent(new FocusEvent('focus'))}catch(_){}};
var mp=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){var a=this;rst(function(){try{a.dispatchEvent(new Event('ended'))}catch(_){}},0);return Promise.resolve()};
try{if(window.speechSynthesis){speechSynthesis.speak=function(u){rst(function(){try{if(u.onend)u.onend({})}catch(_){}},0)};stubs.push(function(){delete speechSynthesis.speak})}}catch(_){}
try{if(navigator.mediaDevices){navigator.mediaDevices.getUserMedia=function(){return new Promise(function(){})};stubs.push(function(){delete navigator.mediaDevices.getUserMedia})}}catch(_){}
function fin(){adv(vt+3000);window.setTimeout=rst;window.clearTimeout=rct;HTMLElement.prototype.focus=ofc;vq.forEach(function(it){rst(function(){try{if(typeof it.f==='function')it.f.apply(window,it.a)}catch(_){}},Math.max(0,it.t-vt))});rT0=Date.now();HTMLMediaElement.prototype.play=mp;stubs.forEach(function(f){try{f()}catch(_){}});try{if(ov)ov.remove()}catch(_){}rBusy=false;done()}
function one(s){if(!s||(s[0]==='c'&&s[3]))return false;var t=rFind(s[1]);if(!t||t.tagName.toLowerCase()!==s[2])return false;var k=s[0];
if(/^(input|textarea|select)$/.test(s[2])&&(k==='c'||k==='i'||k==='g'||k==='k')){try{t.focus({preventScroll:true})}catch(_){}}
if(k==='c'){if(t.click)t.click();else t.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window}));return true}
if(k==='i'||k==='g'){if(t.value!==s[3])t.value=s[3];t.dispatchEvent(new Event(k==='i'?'input':'change',{bubbles:true}));return true}
if(k==='k'){t.dispatchEvent(new KeyboardEvent('keydown',{key:s[3],bubbles:true,cancelable:true}));return true}
if(k==='d'){try{dt=new DataTransfer()}catch(_){dt=null}t.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt}));return true}
if(k==='p'){if(!dt){try{dt=new DataTransfer()}catch(_){}}['dragenter','dragover','drop'].forEach(function(n){t.dispatchEvent(new DragEvent(n,{bubbles:true,cancelable:true,dataTransfer:dt}))});return true}
return false}
function step(){var n=0;while(i<log.length){var s=log[i++];try{adv(vt+Math.min(+(s&&s[4])||0,600000));one(s)}catch(_){}n++;if(!s||s[0]!=='i'&&s[0]!=='g')break;if(n>40)break}if(i>=log.length){rst(fin,30);return}rst(step,2)}
rst(step,0)}
document.addEventListener('input',texts,true);
document.addEventListener('click',function(){setTimeout(scan,500);setTimeout(scan,1500);setTimeout(function(){try{progTell()}catch(_){}},600);texts();setTimeout(ovTell,80);setTimeout(wsProg,120)},true);
document.addEventListener('DOMContentLoaded',function(){try{parent.postMessage({type:'ielts-ready'},'*')}catch(_){}try{mobile()}catch(_){}try{wsPhone()}catch(_){}try{hlSetup()}catch(_){}try{preSubmit()}catch(_){}try{fitTables()}catch(_){}try{new MutationObserver(function(){clearTimeout(window.__ielts_t);window.__ielts_t=setTimeout(function(){scan();try{progTell()}catch(_){}try{fitTables()}catch(_){}try{wsProg()}catch(_){}try{wsProg2()}catch(_){}try{marks()}catch(_){}},400)}).observe(document.body,{subtree:true,childList:true,characterData:true})}catch(_){}});
document.addEventListener('drop',function(e){var el=e.target;if(!el||el.tagName!=='INPUT'||!el.classList.contains('gap'))return;var d='';try{d=e.dataTransfer.getData('text/plain')||''}catch(_){}var p=d.split('|');if(p.length!==2||p[0].charAt(0)!=='g'||!p[1])return;e.preventDefault();e.stopPropagation();el.value=p[1];el.dispatchEvent(new Event('input',{bubbles:true}));try{el.focus()}catch(_){}},true);
var chipSel=null;document.addEventListener('click',function(e){var t=e.target;var c=t&&t.closest&&t.closest('.chip');if(c&&c.dataset&&c.dataset.id){chipSel=c.dataset.id;return}if(chipSel&&t&&t.tagName==='INPUT'&&t.classList.contains('gap')&&!t.value){t.value=chipSel;t.dispatchEvent(new Event('input',{bubbles:true}))}chipSel=null},true);
/* AUDIO SAFETY NET (2026-11-09): some phones and in-app browsers (Telegram, Instagram) refuse to start audio inside the page, or lose it on a weak connection, and the student just hears nothing. Now a refused start shows a big "Tap to play the audio" button (a fresh tap is what those browsers need), a file that will not load says so with a Try again button, and both are reported to the site. */
/* 2026-11-10: when the audio fails on the site's own address, the 2nd and 3rd tries load the same file from a second network (jsDelivr, which serves the public GitHub copy of the site), so a student whose connection can't reach the main host still hears it. */
var AU_MIRROR='https://cdn.jsdelivr.net/gh/cuuurious/ielts-with-mr-ikromov@main/public/';var auPlay=HTMLMediaElement.prototype.play;function auTell(kind,a,err){try{parent.postMessage({type:'ielts-audio-problem',kind:kind,name:String(err&&err.name||''),msg:String(err&&err.message||'').slice(0,160),src:String(a&&(a.currentSrc||a.src)||'').split('?')[0].slice(-80)},'*')}catch(_){}}
function auBox(a,text,btn){var o=document.getElementById('ielts-au');if(o)o.remove();o=document.createElement('div');o.id='ielts-au';o.setAttribute('style','position:fixed;inset:0;z-index:2147483001;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(15,22,38,.55)');var c=document.createElement('div');c.setAttribute('style','max-width:340px;width:100%;background:#fff;border-radius:20px;padding:22px;text-align:center;font:600 15px/1.45 system-ui,sans-serif;color:#17213a;box-shadow:0 18px 40px rgba(0,0,0,.25)');var p=document.createElement('p');p.textContent=text;p.setAttribute('style','margin:0 0 16px');var b=document.createElement('button');b.type='button';b.textContent=btn;b.setAttribute('style','width:100%;height:52px;border:0;border-radius:14px;background:#2456b0;color:#fff;font:800 16px system-ui,sans-serif;cursor:pointer');b.onclick=function(){o.remove();if(a.error){a.removeAttribute('data-ielts-retry');a.load()}var r;try{r=auPlay.call(a)}catch(e){r=Promise.reject(e)}if(r&&r.catch)r.catch(function(e){if(e&&e.name!=='AbortError')auBox(a,'The audio still could not start. Check your internet, or open the site in Chrome or Safari instead of Telegram.','Try again')})};c.appendChild(p);c.appendChild(b);o.appendChild(c);document.body.appendChild(o)}
/* 2026-12-23: most audio "errors" (165 of 212 in 30 days) were a tap on Play while the file had just failed and the tries below were still running: the student got "Your browser stopped the audio" although a moment later the file loaded. Now that case waits for the next try and starts the audio by itself; only a real refusal or the last failed try shows a box and is reported. */
function auWait(a){var o=document.getElementById('ielts-au');if(o)o.remove();o=document.createElement('div');o.id='ielts-au';o.setAttribute('style','position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483001;background:#17213a;color:#fff;border-radius:14px;padding:12px 18px;font:700 14px/1.3 system-ui,sans-serif;box-shadow:0 10px 24px rgba(0,0,0,.25)');o.textContent='Loading the audio again…';document.body.appendChild(o);a.addEventListener('canplay',function(){var w=document.getElementById('ielts-au');if(w&&w.textContent==='Loading the audio again…')w.remove();var r;try{r=auPlay.call(a)}catch(e){r=Promise.reject(e)}if(r&&r.catch)r.catch(function(e){if(!e||e.name==='AbortError')return;auTell('start',a,e);auBox(a,'Your browser stopped the audio from starting.','▶ Tap to play the audio')})},{once:true})}
HTMLMediaElement.prototype.play=function(){var a=this,r;try{r=auPlay.apply(a,arguments)}catch(e){r=Promise.reject(e)}if(r&&r.catch&&a.tagName==='AUDIO'){r.catch(function(e){if(!e||e.name==='AbortError')return;if(e.name==='NotSupportedError'&&+(a.getAttribute('data-ielts-retry')||0)<3){auWait(a);return}auTell('start',a,e);auBox(a,'Your browser stopped the audio from starting.','▶ Tap to play the audio')})}return r};
document.addEventListener('error',function(e){var a=e.target;if(!a||a.tagName!=='AUDIO')return;if(+(a.getAttribute('data-ielts-retry')||0)>=3){auTell('load',a,a.error&&{name:'MediaError '+a.error.code,message:a.error.message||''});auBox(a,'The audio could not load. Check your internet connection, then try again.','Try again')}},true);
document.addEventListener('error',function(e){var a=e.target;if(!a||a.tagName!=='AUDIO')return;var n=+(a.getAttribute('data-ielts-retry')||0);var src=a.currentSrc||a.src;if(n>=3||!src)return;a.setAttribute('data-ielts-retry',String(n+1));setTimeout(function(){var base=src.split('?')[0],pi=base.indexOf('/practice/');a.src=(n>=1&&pi>0&&base.indexOf(AU_MIRROR)<0?AU_MIRROR+base.slice(pi+1):base)+'?r='+(n+1);a.addEventListener('loadedmetadata',function(){var st=document.getElementById('audiostat');if(st&&/No audio/.test(st.textContent)){st.textContent='Audio ready';var sb=document.getElementById('start');if(sb&&a.paused&&!a.currentTime)sb.style.display=''}},{once:true});a.load()},1500*(n+1))},true);
})();</script>`

// Which questions were right / wrong, as the page reported them (2026-11-05).
export function cleanQs(qs) {
  return Array.isArray(qs)
    ? qs
        .slice(0, 80)
        .map((q) => ({ n: Number(q?.n), ok: Boolean(q?.ok) }))
        .filter((q) => Number.isInteger(q.n) && q.n > 0 && q.n < 200)
    : []
}

export function withHelper(html, replaySeed = 0) {
  // The thematic pages load their logo from an outside emoji site, which
  // often fails and shows a broken picture: use the school's own logo.
  html = html.replace(/https:\/\/em-content\.zobj\.net\/[^"')\s]+/g, '/mrikromov.jpg')
  const helper = replaySeed ? `<script>window.__IELTS_REPLAY=${Number(replaySeed) >>> 0}</script>${HELPER}` : HELPER
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => `${m}${helper}`)
  return helper + html
}

// Pages whose hand-in is checked by the server (anti-cheat, 2026-12-19, migration_150): the server writes the start
// time, enforces the minimum time and the pass mark, and marks the answers where it has the keys.
export const SERVER_CHECKED = /\/practice\/(grammar|vocabulary|vocabulary-advanced|listening|listening-pretest|reading|reading-single|reading-full)\//

export default function HtmlTask({ task, studentId, onClose, onChanged }) {
  // An extra task of Intensive IELTS (2026-12-19, migration_149): the same page, but handed in to
  // pcourse_extras instead of homework.
  const isExtra = Boolean(task.extra)
  const [html, setHtml] = useState(null)
  const rawRef = useRef('') // the page as it came, for the AI's task details
  const [fb, setFb] = useState(null) // writing: { id, results } of the latest hand-in
  const [showFb, setShowFb] = useState(false)
  const [error, setError] = useState('')
  const [score, setScore] = useState(null)
  const [texts, setTexts] = useState([]) // typed answers (Writing pages)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(null)
  const [hasSubmit, setHasSubmit] = useState(false) // the page has its own Submit
  const [ask, setAsk] = useState(false) // 'Hand in without Submit?' sheet
  // Until migration_150 is run on the database the new functions do not exist: then the page keeps the old
  // hand-in route, so pushing this code before the SQL breaks nothing (2026-12-19).
  const [legacy, setLegacy] = useState(false)
  const serverChecked = !legacy && !task.extra && SERVER_CHECKED.test(task.html_url || '')
  const [progress, setProgress] = useState(null) // Grammar / Vocabulary: { done, total } exercises finished
  const [opened, setOpened] = useState(!serverChecked) // the server has written the start time
  // The start time is written by the server, not by this page: it cannot be skipped or forged.
  useEffect(() => {
    if (!serverChecked || !task.id) return undefined
    let cancelled = false
    supabase.rpc('homework_open_page', { p_task_id: task.id }).then(({ error: e2 }) => {
      if (cancelled) return
      if (e2 && (e2.code === 'PGRST202' || /could not find the function/i.test(e2.message || ''))) {
        setLegacy(true)
        setOpened(true)
      } else if (e2) setError(e2.message)
      else setOpened(true)
    })
    return () => {
      cancelled = true
    }
  }, [serverChecked, task.id])
  const [receipt, setReceipt] = useState(null) // { at, score, max, attempt_no, pending }
  // The site's own screen for this page (2026-12-19): 'checking' | 'on' | 'off'. 'on' only when the page has
  // site content AND the server can mark it; otherwise the old HTML page is shown as before.
  const draftId = task.extra ? null : task.id
  const nativeCandidate = NATIVE_RE.test(task.html_url || '')
  const portCandidate = PORT_RE.test(task.html_url || '')
  const [port, setPort] = useState(null) // a page with its own script (Writing, lessons, Shadowing)
  const portBack = useRef(null)
  const [nativeState, setNativeState] = useState(nativeCandidate || portCandidate ? 'checking' : 'off')
  const [native, setNative] = useState(null)
  const [nativeAns, setNativeAns] = useState({})
  const [nativeReview, setNativeReview] = useState(null)
  const [tooLow, setTooLow] = useState(false) // a lesson handed in under the pass mark
  const [tryNo, setTryNo] = useState(0)
  useEffect(() => {
    if (nativeState !== 'checking') return undefined
    if (portCandidate) {
      let live = true
      nativeContent(task.html_url).then((content) => {
        if (!live) return
        if (content?.kind === 'port') setPort(content)
        setNativeState(content?.kind === 'port' ? 'on' : 'off')
      })
      return () => {
        live = false
      }
    }
    if (!serverChecked && !isExtra) {
      setNativeState('off')
      return undefined
    }
    if (!opened) return undefined
    let cancelled = false
    Promise.all([nativeContent(task.html_url), serverCanMark(task.html_url)]).then(async ([content, can]) => {
      // Lessons take days: the newest copy of the work wins, from this device or from another one.
      const saved = content && can && isLesson(content) && draftId ? await loadLessonDraft(studentId, task.html_url, draftId) : loadNativeDraft(studentId, task.html_url)
      if (cancelled) return
      if (content && can) {
        rawRef.current = workshopWordsSource(content) // Workshop words -> My words, as with the old pages
        setNative(content)
        setNativeAns(saved)
        setNativeState('on')
      } else setNativeState('off')
    })
    return () => {
      cancelled = true
    }
  }, [nativeState, portCandidate, serverChecked, isExtra, opened, task.html_url, studentId, draftId])
  const onNativeAns = (next) => {
    setNativeAns(next)
    saveNativeDraft(studentId, task.html_url, next)
    if (draftId && isLesson(native)) sendLessonDraft(draftId, next)
  }
  useEffect(() => () => flushLessonDraft(), [])
  // Shadowing Studio pages: the student records their voice, so the frame
  // is given the microphone (these pages are our own files).
  const isShadow = /\/practice\/shadowing\//.test(task.html_url || '')
  // Full Reading tests keep their own progress (answers, timer, flagged questions, the
  // part you are on) in the page's storage. In the sealed frame that storage was lost on
  // leaving, so these site-made pages get real storage, one copy per student (2026-11-24).
  const isFullReading = /\/practice\/reading-full\//.test(task.html_url || '')
  // Any of our own pages that records the voice (vocabulary speaking tasks...) also gets the
  // microphone; without it the sealed frame blocked the microphone even when the phone
  // had allowed it (2026-11-25).
  const [pageMic, setPageMic] = useState(false)
  const gate = useWorkshopGate(task.html_url, studentId, needsWorkshop(task.html_url, html) || !!native?.workshop)
  useEffect(() => {
    if (gate.on && gate.complete) setError((e) => (/Workshop/.test(e) ? '' : e))
    // The Workshop's words go into the student's own list (My words).
    if (gate.on && gate.complete && rawRef.current) saveWorkshopWords(supabase, { url: task.html_url, html: rawRef.current, title: task.title, studentId })
  }, [gate.on, gate.complete, task.html_url, task.title, studentId])

  useEffect(() => {
    if (nativeState !== 'off') return undefined // the site's own screen, or still deciding
    let cancelled = false
    fetchPage(task.html_url)
      .then((text) => {
        if (cancelled) return
        rawRef.current = text
        // Grammar and Vocabulary pages: the same "random" order every time for this student, so the
        // site can play their taps back when they return (see REPLAY in HELPER).
        let replaySeed = 0
        if (/\/practice\/(grammar|vocabulary|vocabulary-advanced)\//.test(task.html_url || '')) {
          const key = `${studentId || 'me'}|${task.html_url}`
          let h = 5381
          for (let i = 0; i < key.length; i += 1) h = ((h << 5) + h + key.charCodeAt(i)) | 0
          replaySeed = (h >>> 0) || 1
        }
        setPageMic(/^\/practice\//.test(task.html_url || '') && /getUserMedia|SpeechRecognition/.test(text))
        // Shadowing pages keep their progress per student on shared devices.
        setHtml(withHelper(isShadow ? text.replace('const KEY="', `const KEY="u${studentId || 'me'}_`).replaceAll(OLD_PROJECT_URL, SITE_PROJECT_URL) : isFullReading ? text.replace("const STORE = 'ikromov-reading-test-'", `const STORE = 'u${studentId || 'me'}_ikromov-reading-test-'`) : text, replaySeed))
      })
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [task.html_url, isShadow, isFullReading, studentId, nativeState])

  useEffect(() => {
    const onMessage = (e) => onPageMessage.current(e.data)
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])
  const onPageMessage = useRef((d) => {
      if (d && d.type === 'ielts-workshop-score' && Number(d.max) > 0) setScore({ score: Number(d.score), max: Number(d.max), parts: Array.isArray(d.parts) ? d.parts.slice(0, 8) : [], qs: cleanQs(d.qs) })
      if (d && d.type === 'ielts-has-submit') setHasSubmit(true)
      if (d && d.type === 'ielts-progress' && Number(d.total) > 0) setProgress({ done: Math.min(Number(d.done) || 0, Number(d.total)), total: Number(d.total) })
      if (d && d.type === 'ielts-workshop-text' && Array.isArray(d.texts)) setTexts(d.texts.slice(0, 4).map((t) => ({ id: String(t.id || '').slice(0, 40), text: String(t.text || '').slice(0, 20000) })))
  })

  // Writing pages (Task 1 / Task 2 essays): no score, the essay itself is
  // what is handed in (2026-11-05). The AI marks it after hand-in.
  const isWriting = /\/writing\//.test(task.html_url || '')

  // The last AI feedback on this task, if any.
  useEffect(() => {
    if (!isWriting || !task.id || !studentId) return undefined
    let cancelled = false
    if (isExtra) {
      supabase
        .from('pcourse_extras')
        .select('id, results')
        .eq('id', task.id)
        .maybeSingle()
        .then(({ data }) => {
          if (!cancelled && (data?.results?.ai || data?.results?.teacher)) setFb({ id: data.id, results: data.results })
        })
      return () => {
        cancelled = true
      }
    }
    supabase
      .from('homework_attempts')
      .select('id, results, submitted_at')
      .eq('task_id', task.id)
      .eq('user_id', studentId)
      .not('submitted_at', 'is', null)
      .order('submitted_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        const last = data?.[0]
        if (!cancelled && (last?.results?.ai || last?.results?.teacher)) setFb({ id: last.id, results: last.results })
      })
    return () => {
      cancelled = true
    }
  }, [isWriting, isExtra, task.id, studentId])

  // While the AI is marking, look again every few seconds.
  const fbStatus = fb?.results?.ai?.status
  useEffect(() => {
    if (fbStatus !== 'processing' || !fb?.id) return undefined
    const t = setInterval(async () => {
      const { data } = await supabase.from(isExtra ? 'pcourse_extras' : 'homework_attempts').select('id, results').eq('id', fb.id).maybeSingle()
      if (data?.results?.ai && data.results.ai.status !== 'processing') {
        setFb({ id: data.id, results: data.results })
        onChanged?.()
      }
    }, 6000)
    return () => clearInterval(t)
  }, [fbStatus, fb?.id, onChanged, isExtra])

  // The teacher's AI-feedback switch for this task (migration 136). Unknown
  // or not set up yet counts as ON, so nothing changes before the migration.
  const aiOnRef = useRef(null)
  const [aiOn, setAiOn] = useState(null)
  useEffect(() => {
    if (!isWriting || !task.id || isExtra) return undefined // extras always get AI feedback
    let cancelled = false
    supabase
      .from('homework_tasks')
      .select('ai_feedback')
      .eq('id', task.id)
      .maybeSingle()
      .then(({ data, error: e }) => {
        const on = e || !data ? true : data.ai_feedback !== false
        aiOnRef.current = on
        if (!cancelled) setAiOn(on)
      })
    return () => {
      cancelled = true
    }
  }, [isWriting, isExtra, task.id])

  const runMarking = async (attemptId, results) => {
    const ctx = port ? await portContext(port) : writingContext(rawRef.current, task.html_url)
    setFb({ id: attemptId, results: { ...results, ai: { status: 'processing', task: ctx.task } } })
    setShowFb(true)
    const res = await markWriting(attemptId, ctx, isExtra)
    setFb((cur) => (cur?.id === attemptId ? { id: attemptId, results: { ...results, ai: res.ai || { status: 'error', error: res.error, task: ctx.task } } } : cur))
    onChanged?.()
  }

  // Hand-in from the site's own screen: only the answers are sent; the server marks them (2026-12-19).
  const handInNative = async () => {
    // Reading: the Workshop's word parts come first (the parts that show answers open after the hand-in).
    if (!gate.complete) {
      setError(`Finish the Workshop's word parts first (${gate.label}). Then hand in.`)
      openWorkshop()
      return
    }
    const lesson = isLesson(native) ? lessonProgress(native, nativeAns) : null
    if (lesson && lesson.done < lesson.total) {
      setError(`${lesson.done} of ${lesson.total} exercises finished. Finish every exercise, then hand in.`)
      return
    }
    setSaving(true)
    setError('')
    const args = { p_task_id: task.id, p_score: null, p_max: null, p_details: { answers: toServerAnswers(native, nativeAns), screen: 'site', ...(lesson ? { progress: lesson } : {}) } }
    // An extra task of the course is marked by the server too, but handed in to pcourse_extras (migration 191).
    const { data, error: rpcError } = await (isExtra
      ? supabase.rpc('pcourse_submit_extra_answers', { p_extra: task.id, p_answers: args.p_details.answers })
      : supabase.rpc('submit_homework_score2', args)
    ).then(
      (r) => r,
      (err) => ({ data: null, error: err })
    )
    setSaving(false)
    if (rpcError) {
      if (isExtra && isNetworkError(rpcError)) {
        setError('No connection. Your work is still here: press Hand in again when the internet is back.')
        return
      }
      if (!isExtra && (isNetworkError(rpcError) || isAuthError(rpcError))) {
        queueHandIn(args, 'submit_homework_score2')
        setDone({ attempt_no: 1, pending: true })
        setReceipt({ at: new Date(), score: null, max: null, pending: true })
        return
      }
      setError(rpcError.message)
      // In a lesson the first answers count, so a low score can only change with a new start.
      setTooLow(Boolean(lesson) && /accepted from \d+%/.test(rpcError.message || ''))
      return
    }
    dropQueued(task.id)
    clearNativeDraft(studentId, task.html_url)
    if (lesson) dropLessonDraft(draftId)
    const row = Array.isArray(data) ? data[0] : data
    setDone(row || { attempt_no: 1 })
    setReceipt({ at: new Date(), score: row?.score ?? null, max: row?.max_score ?? null, attempt_no: row?.attempt_no || 1 })
    checkOnServer(task.html_url, args.p_details.answers).then(setNativeReview, () => {})
    if (!isExtra) supabase.rpc('homework_open_page', { p_task_id: task.id }).then(() => {}, () => {}) // a retake starts its own clock
    flushHandIns()
    onChanged?.()
  }
  const retryNative = () => {
    setNativeReview(null)
    setNativeAns({})
    setDone(null)
    if (tooLow) {
      clearNativeDraft(studentId, task.html_url)
      dropLessonDraft(draftId)
      setTooLow(false)
      setError('')
      setTryNo((n) => n + 1)
    }
  }

  const handIn = async (force = false) => {
    if (native) return handInNative()
    // Pages checked by the server: no hand-in without the page's own score (2026-12-19).
    if (serverChecked && !opened) {
      setError('The page is still opening. Wait a moment, or reload the page, then hand in.')
      return
    }
    if (serverChecked && progress && progress.done < progress.total) {
      setError(`${progress.done} of ${progress.total} exercises finished. Finish every exercise, then hand in.`)
      return
    }
    if (serverChecked && !score && !progress && hasSubmit) {
      setError("Press the page's own Submit button first, so your answers are checked. Then hand in.")
      return
    }
    // The page's own Submit not pressed yet: nothing is checked (2026-11-07).
    if (!serverChecked && !force && !score && !isWriting && hasSubmit) {
      setAsk(true)
      return
    }
    setAsk(false)
    // Thematic Reading: the Workshop must be finished first (2026-11-05).
    if (!gate.complete) {
      setError(`Finish all parts of the Workshop first (${gate.label}). Then hand in.`)
      openWorkshop()
      return
    }
    // A score under the pass mark is not accepted: try again (2026-11-23).
    if (!isWriting && score && score.max > 0 && Math.round((score.score / score.max) * 100) < PASS_PERCENT) {
      setError(`You scored ${Math.round((score.score / score.max) * 100)}%. Homework is accepted from ${PASS_PERCENT}%. Look at your mistakes, try the page again and hand in when you reach ${PASS_PERCENT}%.`)
      return
    }
    setSaving(true)
    setError('')
    const args = {
      p_task_id: task.id,
      // Writing has no score: the teacher marks the essay itself.
      p_score: score && !isWriting ? score.score : null,
      p_max: score && !isWriting ? score.max : null,
      p_details: texts.length || score?.parts?.length || score?.qs?.length || progress
        ? { texts, parts: isWriting ? [] : score?.parts || [], qs: isWriting ? [] : score?.qs || [], ...(progress ? { progress } : {}) }
        : null,
    }
    const rpcName = serverChecked ? 'submit_homework_score2' : 'submit_homework_score'
    const { data, error: rpcError } = await (isExtra
      ? supabase.rpc('pcourse_submit_extra', { p_extra: task.id, p_score: args.p_score, p_max: args.p_max, p_details: args.p_details })
      : supabase.rpc(rpcName, args)
    ).then(
      (r) => r,
      (err) => ({ data: null, error: err })
    )
    setSaving(false)
    if (rpcError) {
      if (isExtra && isNetworkError(rpcError)) {
        setError('No connection. Your work is still here: press Hand in again when the internet is back.')
        return
      }
      // No internet: keep it on this device and send it later (2026-11-07).
      if ((isNetworkError(rpcError) || isAuthError(rpcError)) && !isWriting) {
        queueHandIn(args, rpcName)
        setDone({ attempt_no: 1, pending: true })
        setReceipt({ at: new Date(), score: score?.score ?? null, max: score?.max ?? null, pending: true })
        return
      }
      setError(rpcError.message)
      return
    }
    dropQueued(task.id)
    if (port) forgetPort(studentId, port) // handed in: the next try starts clean
    else forgetAutosave(studentId, html)
    deleteDraft(task.id)
    if (isFullReading) {
      try {
        const pre = `u${studentId || 'me'}_ikromov-reading-test-`
        // The Workshop ticks (-workshop) and the display choices stay: a retake never asks for the Workshop again.
        Object.keys(localStorage).filter((k) => k.startsWith(pre) && !/-(workshop|dark|fs)$/.test(k)).forEach((k) => localStorage.removeItem(k))
      } catch { /* storage blocked */ }
    }
    const row = Array.isArray(data) ? data[0] : data
    setDone(row || { attempt_no: 1 })
    if (!isWriting) setReceipt({ at: new Date(), score: score?.score ?? null, max: score?.max ?? null, attempt_no: row?.attempt_no || 1 })
    if (serverChecked) supabase.rpc('homework_open_page', { p_task_id: task.id }).then(() => {}, () => {}) // a retake starts its own clock
    flushHandIns()
    onChanged?.()
    // Writing: the AI marks the essay (about a minute).
    const essayWords = texts.length ? texts[0].text.trim().split(/\s+/).filter(Boolean).length : 0
    if (isWriting && row?.id && essayWords >= 20 && aiOnRef.current !== false) runMarking(row.id, { texts })
  }

  const words = texts.length ? texts[0].text.trim().split(/\s+/).filter(Boolean).length : 0
  const nativeTotal = native ? questionNumbers(native).length : 0
  const nativeDone = native ? questionNumbers(native).filter((q) => isAnswered(native, nativeAns, q)).length : 0
  const status = native && !done && gate.on && !gate.complete
    ? `${gate.label} — finish the Workshop's word parts, then hand in.`
    : isLesson(native) && !done
    ? `${lessonProgress(native, nativeAns).done} of ${lessonProgress(native, nativeAns).total} exercises finished. Finish every exercise, then hand in. Your first answers count.`
    : native && !done
    ? `${nativeDone} of ${nativeTotal} answered — press Hand in when you finish. Your answers are marked by the site.`
    : native && nativeReview
    ? isLesson(native) ? `${nativeReview.score} / ${nativeReview.max} right first time.` : `${nativeReview.score} / ${nativeReview.max} — look at your answers below.`
    : done?.pending
    ? 'Saved on this device — it is sent as soon as the internet is back.'
    : done
    ? isWriting && aiOn === false
      ? 'Handed in. Your teacher will read your essay and send feedback.'
      : done.attempt_no === 1
      ? 'Handed in. Your first try counts.'
      : 'Handed in as a retake. Your first try still counts.'
    : isWriting
      ? words
        ? `${words} words — press Hand in when you finish. Your essay is sent with it.`
        : 'Write your essay in the page, then press Hand in.'
      : serverChecked && progress && progress.done < progress.total
      ? `${progress.done} of ${progress.total} exercises finished — finish every exercise, then hand in.`
      : gate.on && !gate.complete
        ? `${gate.label} — finish every Workshop part, then hand in.${score ? ' Your score is waiting.' : ''}`
        : score && score.max > 0 && Math.round((score.score / score.max) * 100) < PASS_PERCENT
        ? `Score ${Math.round((score.score / score.max) * 100)}% — homework is accepted from ${PASS_PERCENT}%. Try the page again.`
        : score
        ? 'Score found. Hand it in when you are happy.'
        : texts.length
          ? `${words} words written. Hand it in when you finish.`
          : 'Press the page’s own Submit — your score appears here.'

  // Leaving with an essay that was never handed in loses it.
  const leave = () => {
    if (isWriting && words > 0 && !done && !window.confirm(port ? 'Your essay is not handed in yet. It is saved, so you can come back and finish it. Leave now?' : 'Your essay is not handed in yet. Leave and lose it?')) return false
    onClose?.()
    return true
  }

  return (
    <>
    <PageFrame
      title={task.title || 'Practice page'}
      kicker={isExtra ? 'Extra task' : 'Homework'}
      html={native || port ? null : html}
      bodyBack={port ? portBack : null}
      mic={isShadow || isFullReading || pageMic}
      draftId={isExtra ? null : task.id}
      error={error}
      onClose={leave}
      score={native ? (nativeReview ? { score: nativeReview.score, max: nativeReview.max } : null) : isWriting ? null : score}
      badge={isWriting ? `${words}w` : null}
      status={showFb ? 'AI feedback on your hand-in' : status}
      cover={showFb && fb ? <FeedbackCover fb={fb} onBack={() => setShowFb(false)} onRetry={() => runMarking(fb.id, fb.results)} /> : null}
      onCloseCover={() => setShowFb(false)}
      body={native ? <NativePage key={tryNo} content={native} answers={nativeAns} onChange={onNativeAns} review={nativeReview} locked={saving || (!!done && !nativeReview)} workshopDone={workshopDoneList(task.html_url, studentId)} loadExtras={() => fetchExtras(task.html_url, toServerAnswers(native, nativeAns))} /> : port ? <PortedPage content={port} studentId={studentId} draftId={isExtra ? null : task.id} onMessage={onPageMessage.current} locked={!!done} back={portBack} /> : null}
      action={
        <>
          {fb && !showFb && (
            <button
              type="button"
              onClick={() => setShowFb(true)}
              className="focus-ring h-10 shrink-0 rounded-[12px] bg-white/15 px-3 text-sm font-extrabold text-white hover:bg-white/25"
            >
              {(() => {
                const b = fb.results?.teacher?.band ?? (fb.results?.ai?.status === 'done' ? fb.results.ai.overall_band : null)
                return b != null ? `Feedback · ${Number(b).toFixed(1)}` : 'Feedback'
              })()}
            </button>
          )}
          {gate.on && !showFb && (
            <button
              type="button"
              onClick={openWorkshop}
              title="Every Workshop part must be finished before you hand in"
              className={`focus-ring h-10 shrink-0 rounded-[12px] px-3 text-sm font-extrabold ${gate.complete ? 'bg-white/15 text-white' : 'bg-white text-[#9a5b12]'} hover:brightness-105`}
            >
              {gate.complete ? '✓ Workshop' : (<><span className="sm:hidden">Workshop</span><span className="hidden sm:inline">{gate.label}</span></>)}
            </button>
          )}
          {showFb ? (
            <button type="button" onClick={() => setShowFb(false)} className="focus-ring h-10 shrink-0 rounded-[12px] bg-saffron px-3.5 text-sm font-extrabold text-[#17213a] hover:brightness-105 sm:px-5">
              Back to essay
            </button>
          ) : (
            <button
              type="button"
              onClick={() => (native && (nativeReview || tooLow) ? retryNative() : handIn())}
              disabled={saving || (!html && !native && !port)}
              title={status}
              className="focus-ring h-10 shrink-0 rounded-[12px] bg-saffron px-3.5 text-sm font-extrabold text-[#17213a] hover:brightness-105 disabled:opacity-50 sm:px-5"
            >
              {saving ? 'Handing in…' : native && nativeReview ? 'Try again' : tooLow ? 'Start again' : done ? '✓ Hand in again' : 'Hand in'}
            </button>
          )}
        </>
      }
    />
    {ask && (
      <Sheet
        title="Press Submit in the page first"
        text="You haven't pressed the page's own Submit yet, so your answers are not checked and no score is sent. Press Submit at the bottom of the page, then Hand in."
        main="Go back to the page"
        onMain={() => setAsk(false)}
        other="Hand in without a score"
        onOther={() => handIn(true)}
      />
    )}
    {receipt && (
      <Sheet
        tone={receipt.pending ? 'amber' : 'good'}
        title={receipt.pending ? 'Saved on this device' : receipt.max ? '✓ All answers saved' : '✓ Handed in'}
        text={
          receipt.pending
            ? 'The internet dropped, so your work is kept on this phone/computer. It is sent automatically when the internet is back — keep the site open or open it again later.'
            : `${receipt.score != null && receipt.max ? `Score ${receipt.score} / ${receipt.max}. ` : ''}Received at ${receipt.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. ${receipt.attempt_no > 1 ? 'This was a retake — your first try still counts.' : 'Your teacher can see it now.'}`
        }
        main={isExtra ? 'Back to the course' : 'Back to homework'}
        onMain={() => {
          setReceipt(null)
          leave()
        }}
        other="Stay on the page"
        onOther={() => setReceipt(null)}
      />
    )}
    </>
  )
}

// A small card over the page: hand-in receipt / Submit reminder (2026-11-07).
function Sheet({ title, text, main, onMain, other, onOther, tone }) {
  return createPortal(
    <div className="fixed inset-0 z-[10050] flex items-center justify-center p-4" style={{ background: 'rgba(15, 22, 38, 0.55)' }} role="dialog" aria-modal="true">
      <div className="w-full max-w-[440px] rounded-[20px] bg-panel p-5 text-paper shadow-xl">
        <p className={`font-brand text-[19px] font-semibold ${tone === 'good' ? 'text-sage' : tone === 'amber' ? 'text-amber' : 'text-paper'}`}>{title}</p>
        <p className="mt-2 text-[15px] font-semibold leading-relaxed text-paper-dim">{text}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {other && (
            <button type="button" onClick={onOther} className="focus-ring h-11 rounded-[14px] bg-panel-2 px-4 text-sm font-extrabold text-paper">
              {other}
            </button>
          )}
          <button type="button" onClick={onMain} className="focus-ring h-11 rounded-[14px] bg-brass px-4 text-sm font-extrabold text-onbrass">
            {main}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

// The AI feedback over the writing page (Back returns to the essay).
function FeedbackCover({ fb, onBack, onRetry }) {
  const ai = fb.results?.ai
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5 sm:py-8">
      <WritingFeedback results={fb.results} />
      {ai?.status === 'error' && (
        <button type="button" onClick={onRetry} className="focus-ring h-11 self-start rounded-[14px] bg-writing px-5 text-sm font-extrabold text-white">
          Try marking again
        </button>
      )}
      <button type="button" onClick={onBack} className="focus-ring h-11 self-center rounded-[14px] bg-panel px-5 text-sm font-extrabold text-paper hover:bg-panel-2">
        Back to the essay
      </button>
    </div>
  )
}
