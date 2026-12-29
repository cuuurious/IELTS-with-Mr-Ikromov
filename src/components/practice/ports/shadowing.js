/* eslint-disable */
// Made by tools/native-pages/ports.mjs from the shadowing pages. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
(function(){var v=document.getElementById("v");if(!v)return;
var note=document.createElement("div");note.style.cssText="display:none;padding:10px 14px;margin:0 0 8px;border-radius:10px;background:#ffd9d9;color:#6b0000;font:600 14px system-ui,sans-serif";v.parentNode.insertBefore(note,v);
v.addEventListener("error",function(){note.style.display="block";note.textContent="The video could not be loaded. Check your internet connection and open the page again."},{once:true});
v.src = DATA_.src;})();


(function(){
"use strict";
// [text, practiceStart, practiceEnd, fullStart, fullEnd, phrases]
const L = DATA_.L;
const KEY = DATA_.KEY;const SPEAKERS = DATA_.SPEAKERS;
const $=id=>document.getElementById(id);
const V=$("v");
let curR=null,lineOn=false,scene=false,idx=0,round=0,speed=1,token=0,done=new Array(L.length).fill(false),peek=false;
try{const s=JSON.parse(localStorage.getItem(KEY)||"null");if(Array.isArray(s)&&s.length===L.length)done=s;}catch(e){}
const rep=()=>{try{window.__ieltsExplicitScore=true;if(window.reportScore)window.reportScore(done.filter(Boolean).length,L.length);}catch(e){}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(done));}catch(e){}rep();};setTimeout(rep,0);
const recs={};let mr=null,stream=null,chunks=[],recI=-1;
const esc=s=>s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* ---- word timing ---- */
let WT=[],WS=[];   // WT: cumulative end fractions per word
function words(txt){return txt.split(/\s+/).filter(Boolean);}
function times(i){
  const l=L[i],sp=split(l[0]),w=words(sp[1]);
  const wt=w.map(function(x){const core=x.replace(/[^A-Za-z0-9']/g,"").length;return Math.max(2,core)+(/[,.;:?!…]$/.test(x)?2.2:0);});
  const tot=wt.reduce(function(a,b){return a+b},0);let c=0;return wt.map(function(x){c+=x;return c/tot;});
}
function span(i){const l=L[i];const sp=l[6]||[l[3],l[4]];return sp;}
function wordAt(i,t){
  const sp=span(i),f=(t-sp[0])/Math.max(.3,sp[1]-sp[0]);
  if(f<0)return -1;const w=times(i);for(let k=0;k<w.length;k++){if(f<=w[k])return k;}return w.length-1;
}
let lastW=-2;
function paint(k){}

/* ---- playback of one line (looping or once) ---- */
function stopAll(){token++;scene=false;lineOn=false;curR=null;V.pause();}
function playLine(i,loop,cb){
  scene=false;lineOn=true;curR=[Math.max(0,span(i)[0]-0.2),span(i)[1]+0.25];
  const my=++token,sp=span(i),s=Math.max(0,sp[0]-0.2),e=sp[1]+0.25;
  V.currentTime=s;V.playbackRate=speed;V.play().catch(function(){});
  (function tick(){
    if(my!==token)return;
    if(V.currentTime>=e||V.ended){
      if(loop){V.currentTime=s;paint(-1);V.play().catch(function(){});}
      else{V.pause();lineOn=false;if(cb)cb();return;}
    }
    paint(wordAt(i,V.currentTime));
    requestAnimationFrame(tick);
  })();
}
function playMine(i,cb){const r=recs[i];if(!r)return;const a=new Audio(r.url);a.onended=function(){if(cb)cb()};a.play().catch(function(){});}

/* ---- rendering ---- */
function split(t){for(let k=0;k<SPEAKERS.length;k++){const p=SPEAKERS[k]+": ";if(t.indexOf(p)===0)return [SPEAKERS[k],t.slice(p.length)];}return ["",t];}
function phraseParts(p){
  return p.split(/…|\.\.\.|\s\/\s|\([^)]*\)/).map(function(x){return x.replace(/\s*\+.*$/,"").replace(/[?.,!]+$/,"").replace(/^[?.,!\s]+/,"").trim();})
   .filter(function(x){return x.length>=2;}).map(function(x){
    const src=x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/\b(someone|somebody|something)\b/gi,"\\S+(?:\\s\\S+)?");
    return new RegExp("(^|[^A-Za-z0-9])("+src+")(?![A-Za-z0-9])","i");});
}
function findPhrase(re,text){const m=re.exec(text);return m?[m.index+m[1].length,m.index+m[1].length+m[2].length]:null;}
function hl(text,ph){
  const rng=[];
  ph.forEach(function(p,n){phraseParts(p[0]).forEach(function(re){const m=findPhrase(re,text);if(m)rng.push([m[0],m[1],n]);});});
  let out="",pos=0,aside=false;
  text.split(/(\s+)/).forEach(function(tok){
    if(/^\s+$/.test(tok)||tok===""){out+=tok;pos+=tok.length;return;}
    const s=pos,e=pos+tok.length;pos=e;
    if(tok.charAt(0)==="(")aside=true;
    const r=rng.filter(function(r){return s<r[1]&&e>r[0];})[0];
    out+='<span class="w'+(r?" ph":"")+(aside?" aside":"")+'"'+(r?' data-p="'+r[2]+'" style="cursor:pointer"':"")+'>'+esc(tok)+"</span>";
    if(/\)[^\w]*$/.test(tok))aside=false;
  });return out;
}
function render(){
  const l=L[idx];
  $("lno").textContent="Line "+(idx+1)+" of "+L.length;
  $("spk").style.display="none";
  const say=$("say");
  say.innerHTML=l[0].split("\n").map(split).map(function(p){return (p[0]?'<div class="spk" style="margin:6px 0 0">'+esc(p[0])+':</div>':'')+'<div class="ut">'+hl(p[1],l[5])+'</div>';}).join("");
  say.className="say"+(round===1&&!peek&&!scene?" blur":"");lastW=-2;
  document.querySelectorAll(".rd").forEach(function(b){b.classList.toggle("on",+b.dataset.r===round)});
  const hints = DATA_.hints;
  $("hint").textContent=hints[round];
  const a=$("acts");a.innerHTML="";
  const pb=document.createElement("button");pb.className="btn pri big";pb.textContent="▶ Play this line";
  pb.onclick=function(){playLine(idx,true)};a.appendChild(pb);
  const sb=document.createElement("button");sb.className="btn";sb.textContent="■ Stop";sb.onclick=stopAll;a.appendChild(sb);
  const r=$("racts");r.innerHTML="";
  const rb=document.createElement("button");rb.className="btn rec big"+(mr?" live":"");rb.textContent=mr?"■ Stop recording":"● Record line "+(idx+1);
  rb.onclick=function(){startRec(idx)};r.appendChild(rb);
  const hm=document.createElement("button");hm.className="btn";hm.textContent="👂 Hear the model";hm.onclick=function(){playLine(idx,false)};r.appendChild(hm);
  if(recs[idx]){
    const mn=document.createElement("button");mn.className="btn";mn.textContent="▶ Mine";mn.onclick=function(){playMine(idx)};r.appendChild(mn);
    const c=document.createElement("button");c.className="btn pri";c.textContent="▶ Model, then mine";
    c.onclick=function(){playLine(idx,false,function(){playMine(idx)})};r.appendChild(c);
  }
  $("got").textContent=done[idx]?"✓ Done":"✓ Got it";
  $("got").className="btn "+(done[idx]?"ok":"");
  $("got").style.background=done[idx]?"var(--sage)":"";$("got").style.color=done[idx]?"#fff":"";
  // dots
  const d=$("dots");d.innerHTML="";
  L.forEach(function(_,i){const b=document.createElement("button");b.className="dot"+(done[i]?" done":"")+(i===idx?" cur":"");b.textContent=i+1;b.onclick=function(){go(i)};d.appendChild(b);});
  // phrase cards for this line
  deck($("cards"),l[5]);showCheck();
  say.querySelectorAll(".w.ph").forEach(function(w){w.onclick=function(e){e.stopPropagation();$("cards")._set(+w.dataset.p);};});
  $("fin").classList.toggle("on",done.every(Boolean));
}
function card(p){
  const b=document.createElement("button");b.className="pc";
  b.innerHTML='<div class="in"><div class="f">'+esc(p[0])+'<small>tap to see the meaning</small></div><div class="b">'+esc(p[1])+'</div></div>';
  b.onclick=function(){b.classList.toggle("flip")};return b;
}
function deck(host,list){
  host.innerHTML="";if(!list.length)return;
  let k=0;const d=document.createElement("div");d.className="deck";
  const slot=document.createElement("div"),nav=document.createElement("div");nav.className="nav";
  const pv=document.createElement("button");pv.className="btn";pv.textContent="‹ Previous";
  const nx=document.createElement("button");nx.className="btn pri";nx.textContent="Next ›";
  const ct=document.createElement("b");
  function show(){slot.innerHTML="";slot.appendChild(card(list[k]));ct.textContent=(k+1)+" / "+list.length;pv.disabled=k===0;nx.disabled=k===list.length-1;}
  pv.onclick=function(){k--;show()};nx.onclick=function(){k++;show()};host._set=function(n){if(n>=0&&n<list.length){k=n;show();}};
  nav.appendChild(pv);nav.appendChild(ct);nav.appendChild(nx);d.appendChild(slot);d.appendChild(nav);host.appendChild(d);show();
}
function go(i){stopAll();stopRec();idx=Math.max(0,Math.min(L.length-1,i));round=0;peek=false;render();}
function bank(){const all=[];L.forEach(function(l){l[5].forEach(function(p){all.push(p);});});deck($("bank"),all);}

/* ---- recording + pronunciation check ---- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let sr=null,heard="",srDone=null,recT0=0,recTick=null,recAuto=null;
function norm(w){return w.toLowerCase().replace(/[’]/g,"'").replace(/[^a-z0-9']/g,"");}
function targetWords(i){
  let txt=L[i][0].split("\n").map(function(u){return split(u)[1];}).join(" ").replace(/\([^)]*\)/g," ");
  return txt.split(/\s+/).filter(Boolean);
}
function lev(a,b){const m=a.length,n=b.length,d=[];for(let i=0;i<=m;i++){d[i]=[i];}for(let j=1;j<=n;j++)d[0][j]=j;
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n];}
function compareWords(i,said){
  const tw=targetWords(i),T=tw.map(norm),H=said.split(/\s+/).map(norm).filter(Boolean);
  const m=T.length,n=H.length,d=[];for(let a=0;a<=m;a++){d[a]=new Array(n+1).fill(0);}
  for(let a=1;a<=m;a++)for(let b=1;b<=n;b++)d[a][b]=T[a-1]===H[b-1]?d[a-1][b-1]+1:Math.max(d[a-1][b],d[a][b-1]);
  const st=new Array(m).fill("no"),usedH=new Array(n).fill(false);
  let a=m,b=n;while(a>0&&b>0){if(T[a-1]===H[b-1]){st[a-1]="ok";usedH[b-1]=true;a--;b--;}else if(d[a-1][b]>=d[a][b-1])a--;else b--;}
  for(let k=0;k<m;k++){if(st[k]==="no"&&T[k].length>=4){for(let q=0;q<n;q++){if(!usedH[q]&&lev(T[k],H[q])<=2){st[k]="cl";usedH[q]=true;break;}}}}
  const ok=st.filter(function(x){return x==="ok"}).length,cl=st.filter(function(x){return x==="cl"}).length;
  return {words:tw,st:st,score:Math.round(100*(ok+cl*0.5)/Math.max(1,m))};
}
function checkHTML(i){
  const r=recs[i];if(!r)return"";
  let h='<div class="lno">Pronunciation check</div>';
  if(!r.supported){return h+'<p class="hd">Your voice is saved. Automatic word check needs Chrome or Edge. Press “Model, then mine” and compare the two by ear.</p>';}
  if(!r.heard){return h+'<p class="hd">We could not hear any words. Check your microphone and speak a little louder, then record again.</p>';}
  const c=compareWords(i,r.heard);r.score=c.score;
  const col=c.score>=85?"#13807c":c.score>=60?"#c27a10":"#b23a48";
  h+=' <span class="sc" style="background:'+col+'">'+c.score+'%</span><div class="tw">';
  c.words.forEach(function(w,k){h+='<span class="'+c.st[k]+'">'+esc(w)+'</span> ';});
  h+='</div><div class="leg"><span class="chk"><span class="ok">green</span> clear · <span class="cl">yellow</span> close, but not exact · <span class="no">red</span> missing or unclear</span></div>';
  h+='<p class="hd"><b>We heard:</b> “'+esc(r.heard)+'”</p>';
  const bad=c.words.filter(function(w,k){return c.st[k]==="no"}).map(function(w){return w.replace(/[^A-Za-z0-9']/g,"")}).filter(Boolean);
  if(bad.length)h+='<p class="hd"><b>Practise these words:</b> '+bad.map(function(w){return '<span class="no">'+esc(w)+'</span>'}).join(" ")+'</p>';
  else h+='<p class="hd"><b>Every word was clear. Well done!</b></p>';
  h+='<div class="row"><button class="btn ok" data-act="done">✓ Mark this line as done</button><button class="btn" data-act="again">↻ Record again</button></div>';
  return h;
}
function renderMine(){
  const keys=Object.keys(recs).map(Number).sort(function(a,b){return a-b});
  $("minecard").style.display=keys.length?"block":"none";
  const m=$("mine");m.innerHTML="";
  keys.forEach(function(i){
    const r=recs[i],it=document.createElement("div");it.className="it";
    it.innerHTML='<div class="n">Line '+(i+1)+'</div><div class="tx">'+(r.supported?(r.heard?'<b>'+(r.score!=null?r.score+'% · ':'')+'</b>“'+esc(r.heard)+'”':'nothing heard'):'saved (no automatic check in this browser)')+'</div>';
    const p=document.createElement("button");p.className="btn";p.textContent="▶ Mine";p.onclick=function(){playMine(i)};
    const g=document.createElement("button");g.className="btn";g.textContent="Open";g.onclick=function(){go(i)};
    it.appendChild(p);it.appendChild(g);m.appendChild(it);
  });
}
function showCheck(){
  const c=$("chk");
  if(recs[idx]){c.style.display="block";c.innerHTML=checkHTML(idx);
    c.querySelectorAll("button").forEach(function(b){b.onclick=function(){
      if(b.dataset.act==="done"){done[idx]=true;save();render();}
      else{startRec(idx);}
    };});
  }else{c.style.display="none";c.innerHTML="";}
}
async function startRec(i){
  if(mr){stopRec();return;}
  stopAll();
  const w=$("warn");w.style.display="none";
  try{
    if(!navigator.mediaDevices||!window.MediaRecorder)throw new Error("Recording is not supported in this browser.");
    if(!stream||!stream.getAudioTracks().some(function(k){return k.readyState==="live"}))
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});  /* asked once, then reused */
  }catch(e){w.style.display="block";w.textContent="Microphone is not available: "+(e.message||e.name)+". Allow microphone access in your browser.";return;}
  chunks=[];recI=i;heard="";
  var mt="";try{["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg;codecs=opus"].some(function(x){if(MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(x)){mt=x;return true}})}catch(e){}
  mr=mt?new MediaRecorder(stream,{mimeType:mt}):new MediaRecorder(stream);
  mr.ondataavailable=function(e){if(e.data.size)chunks.push(e.data)};
  let srEnded=!SR;
  function finish(){
    const i2=recI;if(i2<0)return;
    const blob=new Blob(chunks,{type:mr.mimeType||"audio/webm"});
    if(recs[i2])URL.revokeObjectURL(recs[i2].url);
    recs[i2]={url:URL.createObjectURL(blob),heard:heard.trim(),supported:!!SR};
    mr=null;recI=-1;
    render();renderMine();
  }
  mr.onstop=function(){ if(srEnded)finish(); else {srDone=finish;setTimeout(function(){if(srDone){const f=srDone;srDone=null;f();}},1800);} };
  if(SR){
    try{
      sr=new SR();sr.lang="en-US";sr.continuous=true;sr.interimResults=true;
      let finals="";
      sr.onresult=function(e){let interim="";for(let k=e.resultIndex;k<e.results.length;k++){const r=e.results[k];if(r.isFinal)finals+=r[0].transcript+" ";else interim+=r[0].transcript;}heard=finals+interim;};
      sr.onerror=function(){};
      sr.onend=function(){srEnded=true;sr=null;if(srDone){const f=srDone;srDone=null;f();}};
      sr.start();
    }catch(e){srEnded=true;sr=null;}
  }
  mr.start();
  recT0=Date.now();clearInterval(recTick);
  recTick=setInterval(function(){const s=Math.floor((Date.now()-recT0)/1000);$("recstat").textContent="● recording "+Math.floor(s/60)+":"+String(s%60).padStart(2,"0");},250);
  clearTimeout(recAuto);recAuto=setTimeout(stopRec,Math.max(12,(L[i][4]-L[i][3])+8)*1000);
  render();
}
function stopRec(){
  clearInterval(recTick);clearTimeout(recAuto);$("recstat").textContent="";
  if(mr&&mr.state!=="inactive")mr.stop();
  if(sr){try{sr.stop();}catch(e){}}
}

/* ---- events ---- */
document.querySelectorAll(".rd").forEach(function(b){b.onclick=function(){stopAll();stopRec();round=+b.dataset.r;peek=false;render();}});
$("say").onclick=function(){if(round===1){peek=!peek;render();}};
$("prev").onclick=function(){go(idx-1)};
$("next").onclick=function(){go(idx+1)};
$("got").onclick=function(){done[idx]=!done[idx];save();render();if(done[idx]&&idx<L.length-1)setTimeout(function(){go(idx+1)},350);};
document.querySelectorAll(".speed button").forEach(function(b){b.onclick=function(){speed=+b.dataset.s;V.playbackRate=speed;document.querySelectorAll(".speed button").forEach(function(x){x.classList.toggle("on",x===b)});}});
function runAll(){stopAll();V.currentTime=Math.max(0,L[0][3]-0.2);V.playbackRate=speed;V.play().catch(function(){});}
$("runall").onclick=runAll;$("runall2").onclick=runAll;
(function follow(){
  if(!V.paused&&!lineOn&&!V.seeking){
    const t=V.currentTime;let f=-1;
    for(let i=0;i<L.length;i++){
      if((t>=L[i][1]&&t<L[i][2])||(t>=L[i][3]-0.25&&t<=L[i][4]+0.3)){f=i;break;}
    }
    if(f>=0&&f!==idx&&!mr){idx=f;peek=false;render();}
  }
  requestAnimationFrame(follow);
})();
V.addEventListener("pause",function(){if(lineOn&&!V.ended){token++;lineOn=false;curR=null;}});
V.addEventListener("seeking",function(){if(lineOn&&curR&&(V.currentTime<curR[0]-0.6||V.currentTime>curR[1]+0.6)){token++;lineOn=false;curR=null;}});
bank();render();
})();
  })();
}
