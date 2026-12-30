
/* Lesson engine v2 – game-style exercises: instant feedback, XP, streak, levels, stars, confetti, hints.
   Unit types: gap, pick, choice, tiles, match, memory. Also: timelines, tabs, tense helper, dice cards. */
/* eslint-disable */
/*
 * The Grammar lessons' own exercise engine, moved into the site (2026-12-29). It is the lesson pages' script, kept
 * as it was so every exercise behaves the same. Changes:
 *   - it runs inside one element of the site (a shadow root), so its styles and ids never touch the site;
 *   - every checked answer goes into a log. The log is saved while the student works and played back when they
 *     return, and the FIRST answer to each question is what the server marks (the lesson has always scored
 *     "right first time");
 *   - reaching the end of an exercise is counted from the same log;
 *   - the page holds no answers: ask() sends each answer to the server, which says whether it is right.
 */
export function mountGrammar(root, scroller, { ex: EX, dice, log: savedLog, page: savedPage, text: savedText, onLog, onPage, onText, onAsk, onReview, known }) {
  var LOG = [], REPLAY = false, KEYOF = new Map(), ALIVE = true;
  function saveLog(){ if(!REPLAY && onLog) onLog(LOG.slice()); }

  function plain(s){ return String(s).toLowerCase().replace(/[’‘`´]/g,"'").replace(/[.,!?;:]/g,"").replace(/\s+/g," ").trim(); }

  /* ---------- helpers ---------- */
  function el(tag, cls, html){ var e=document.createElement(tag); if(cls) e.className=cls; if(html!==undefined) e.innerHTML=html; return e; }
  function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
  function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

  /* ---------- game state ---------- */
  var HUD = {xp:0, streak:0, sound:false, won:false};
  var UNIT = {};              // 'e1#0' -> unit
  var S = {};                 // exercise id -> {units, xp, celebrated, host, res, stars}
  var LEVELS = [["Rookie",0],["Explorer",20],["Skilled",40],["Expert",65],["Grammar Master",90]];

  /* ---------- sound (off by default) ---------- */
  var AC=null;
  function tone(freq,dur,type,when,vol){
    if(!HUD.sound || REPLAY) return;
    try{
      AC = AC || new (window.AudioContext||window.webkitAudioContext)();
      var o=AC.createOscillator(), g=AC.createGain(), t0=AC.currentTime+(when||0);
      o.type=type||"sine"; o.frequency.value=freq;
      g.gain.setValueAtTime(vol||0.08,t0); g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
      o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0+dur+0.02);
    }catch(e){}
  }
  function beep(kind){
    if(kind==="ok"){ tone(660,.12,"sine",0); tone(880,.16,"sine",.1); }
    else if(kind==="bad"){ tone(200,.18,"triangle",0,.07); }
    else if(kind==="win"){ [523,659,784,1047].forEach(function(f,i){ tone(f,.2,"sine",i*.11); }); }
    else if(kind==="flip"){ tone(440,.05,"sine",0,.04); }
  }

  /* ---------- confetti ---------- */
  function confetti(big){
    if(REPLAY) return;
    var n = big? 120 : 46, box=el("div","confetti"), cols=["#e6a33a","#12a5a3","#2456b0","#1e3f8f","#1f9d63","#f0b04a"];
    for(var i=0;i<n;i++){
      var p=el("i"); p.style.left=(Math.random()*100)+"%"; p.style.background=cols[i%cols.length];
      p.style.setProperty("--dx",(Math.random()*160-80)+"px"); p.style.animationDelay=(Math.random()*.4)+"s";
      p.style.animationDuration=(1.4+Math.random()*1.2)+"s"; p.style.width=(6+Math.random()*7)+"px"; p.style.height=(8+Math.random()*9)+"px";
      box.appendChild(p);
    }
    root.appendChild(box); setTimeout(function(){ if(box.parentNode) box.parentNode.removeChild(box); },3200);
  }
  function xpPop(n){
    if(REPLAY) return;
    var h=root.getElementById("xpNum"); if(!h) return;
    var p=el("span","xp-pop","+"+n); h.parentNode.appendChild(p); setTimeout(function(){ if(p.parentNode) p.parentNode.removeChild(p); },900);
  }

  /* ---------- the right answers of the mistakes: the server gives them when they may be seen ---------- */
  var RIGHT={}, NOTE="";
  function getRight(){
    var keys=[]; Object.keys(S).forEach(function(id){ S[id].units.forEach(function(u){ if(u.meta && !RIGHT[u.key] && (!u.ok || u.tries>0)) keys.push(u.key); }); });
    if(!keys.length) return;
    onReview(keys).then(function(r){ if(!ALIVE) return; NOTE=""; Object.assign(RIGHT,r); updateAll(); },
      function(e){ if(!ALIVE) return; NOTE=/hand in/.test(e.message)? e.message : "The correct answers could not be loaded. Look at your internet connection and open the review again."; updateAll(); });
  }

  /* ---------- the server marks: done({ ok, a: the accepted form, e: explanation }) ---------- */
  function ask(u,val,done){
    if(REPLAY){ done(REPLAY); return; }
    if(u.busy) return;
    var turn=u.turn=(u.turn||0)+1; u.busy=true;
    onAsk(u.key,val).then(function(v){ if(!ALIVE || u.turn!==turn) return; u.busy=false; done(v); },
      function(){ if(!ALIVE || u.turn!==turn) return; u.busy=false; if(u.unasked) u.unasked(); toast("Your answer could not be checked. Look at your internet connection and try again."); });
  }

  /* ---------- scoring ---------- */
  function exStats(id){
    var s=S[id], ok=0, first=0, done=0, shown=0;
    s.units.forEach(function(u){ if(u.ok) ok++; if(u.ok && u.tries===0) first++; if(u.ok||u.shown) done++; if(u.shown) shown++; });
    return {ok:ok, first:first, done:done, shown:shown, total:s.units.length};
  }
  function starsFor(st){ if(st.shown) return 0; var p=st.first/st.total; return p>=1?3: p>=.7?2: p>=.4?1:0; }
  function starStr(n){ return "★★★".slice(0,n)+"☆☆☆".slice(0,3-n); }

  function report(id,u,ok,val){
    if(u.ok||u.shown) return;
    LOG.push([u.key, val, ok?1:0]);
    if(ok){
      u.ok=true;
      var gain;
      if(u.tries===0){ HUD.streak++; gain=10+Math.min(5,HUD.streak-1); } else { HUD.streak=0; gain=5; }
      u.xp=gain; S[id].xp+=gain; HUD.xp+=gain; xpPop(gain); beep("ok");
    } else { u.tries++; HUD.streak=0; beep("bad"); }
    refresh(id); saveLog();
  }

  function refresh(id){
    var s=S[id], st=exStats(id);
    if(s.res){
      var txt = st.shown? "answers shown" : (st.ok+" / "+st.total);
      if(!st.shown && st.done===st.total) txt += "  "+starStr(starsFor(st));
      s.res.textContent=txt; s.res.className="ex-result"+((!st.shown&&st.ok===st.total)?" perfect":"");
    }
    s.host.classList.toggle("complete", st.done===st.total && !st.shown);
    if(st.ok===st.total && !st.shown && !s.celebrated){ s.celebrated=true; confetti(false); beep("win"); }
    updateAll();
  }

  function label(ex){ return ex.quick?"Quick check": ex.extra?"Extra "+ex.n : "Exercise "+ex.n; }
  var RATE={gap:15,pick:8,choice:12,tiles:30,match:12,memory:15};
  function exSecs(id){ var ex=EX[id], st=S[id]; var n=st?st.units.length:0; return n*(ex.wide?45:(RATE[ex.type]||15)); }
  function minsTxt(sec){ var m=Math.round(sec/60); return m<1?"under 1 min":"about "+m+" min"; }
  var pagesHook=null;
  var ORD=null;
  function order(id){ if(!ORD){ ORD={}; [].slice.call(root.querySelectorAll("[data-ex]")).forEach(function(h,i){ ORD[h.getAttribute("data-ex")]=i; }); } return ORD[id]; }
  function lessonTotals(){
    var ok=0,t=0; Object.keys(S).forEach(function(id){ if(EX[id].extra) return; var st=exStats(id); t+=st.total; ok+=st.ok; });
    return {ok:ok,t:t,pct:t?Math.round(100*ok/t):0};
  }
  function updateAll(){
    var L=lessonTotals();
    var q=function(i){ return root.getElementById(i); };
    if(q("scoreNum")) q("scoreNum").textContent=L.ok+" / "+L.t;
    if(q("scoreBar")) q("scoreBar").style.width=L.pct+"%";
    if(q("xpNum")) q("xpNum").textContent=HUD.xp;
    if(q("streakNum")) q("streakNum").textContent=HUD.streak;
    var qs=q("streakBox"); if(qs) qs.classList.toggle("hot",HUD.streak>=3);
    var li=0; LEVELS.forEach(function(l,i){ if(L.pct>=l[1]) li=i; });
    var nxt=LEVELS[li+1], cur=LEVELS[li];
    if(q("lvName")) q("lvName").textContent=cur[0];
    if(q("lvBar")) q("lvBar").style.width=(nxt? Math.round(100*(L.pct-cur[1])/(nxt[1]-cur[1])) : 100)+"%";
    var sum=q("summaryBody");
    if(sum){
      var rows="";
      var xo=0,xt=0;
      Object.keys(S).map(function(id){return id;}).sort(function(a,b){return order(a)-order(b);}).forEach(function(id){
        var st=exStats(id), ex=EX[id], c;
        if(ex.extra){ xo+=st.ok; xt+=st.total; return; }
        if(st.shown) c="answers shown"; else if(!st.ok && !st.done) c="–"; else c=st.ok+" / "+st.total;
        var stars=(!st.shown && st.done===st.total)? starStr(starsFor(st)) : "";
        rows += "<tr><td>"+label(ex)+"</td><td>"+esc(ex.title)+"</td><td class='st'>"+stars+"</td><td class='num'>"+c+"</td></tr>";
      });
      if(xt && xo) rows += "<tr><td>Extra</td><td>More practice (optional) — all exercises you tried</td><td class='st'></td><td class='num'>"+xo+" / "+xt+"</td></tr>";
      sum.innerHTML=rows;
      var tot=q("summaryTotal"); if(tot) tot.textContent=L.ok+" / "+L.t+"  ("+L.pct+"%)";
      var xs=q("summaryXP"); if(xs) xs.textContent=HUD.xp+" XP · "+cur[0];
    }
    var rv=q("reviewBody");
    if(rv){
      var html="";
      Object.keys(S).sort(function(a,b){return order(a)-order(b);}).forEach(function(id){
        var miss=S[id].units.filter(function(u){ return u.meta && (!u.ok || u.tries>0); });
        if(!miss.length) return;
        html+="<h4>"+label(EX[id])+" · "+esc(EX[id].title)+"</h4><ul>";
        miss.forEach(function(u){ var a=RIGHT[u.key]; html+="<li><span>"+esc(u.meta.q)+"</span>"+(a? " → <b>"+esc(u.meta.o? u.meta.o[+a.a]+(a.e?"  ("+a.e+")":"") : a.a)+"</b>" : "")+"</li>"; });
        html+="</ul>";
      });
      rv.innerHTML=(NOTE&&html?"<p>"+esc(NOTE)+"</p>":"")+html||"<p>Nothing to review yet — or you got everything right first time. 🎉</p>";
    }
    if(L.t && L.ok===L.t && !HUD.won){ HUD.won=true; confetti(true); beep("win"); }
    if(pagesHook) pagesHook();
  }

  /* ---------- exercise builder ---------- */
  function build(id, host){
    var ex = EX[id]; if(!ex) return;
    var units=[]; S[id]={units:units, xp:0, celebrated:false, host:host, res:null};
    host.classList.add("ex-card"); host.id="ex-"+id; if(ex.quick) host.classList.add("quick");
    var head=el("div","ex-head");
    head.appendChild(el("span","ex-num",label(ex)));
    head.appendChild(el("h4","ex-title",esc(ex.title)));
    host.appendChild(head);
    host.appendChild(el("p","ex-ins",esc(ex.ins)));
    var hint=null;
    if(ex.tip){ hint=el("div","hintbox","<b>💡 Hint</b> "+esc(ex.tip)); host.appendChild(hint); }

    var body=el("div","ex-body"); host.appendChild(body);
    var ctx={ex:ex,id:id,units:units,body:body,host:host,inputs:[],lastInput:null};
    var T=ex.type;
    if(T==="gap") buildGap(ctx);
    else if(T==="pick") buildPick(ctx);
    else if(T==="choice") buildChoice(ctx);
    else if(T==="tiles") buildTiles(ctx);
    else if(T==="match") buildMatch(ctx);
    else if(T==="memory") buildMemory(ctx);

    units.forEach(function(u,i){ u.key=id+"#"+i; UNIT[u.key]=u; });
    var bar=el("div","ex-bar");
    var bCheck=el("button","btn btn-primary","Check all"), bHint=el("button","btn btn-ghost","💡 Hint"),
        bReset=el("button","btn btn-ghost","↺ Try again");
    var res=el("span","ex-result",""); S[id].res=res;
    if(T!=="match" && T!=="memory") bar.appendChild(bCheck);
    if(hint) bar.appendChild(bHint);
    bar.appendChild(bReset); bar.appendChild(res);
    host.appendChild(bar);

    bCheck.onclick=function(){ units.forEach(function(u){ if(!u.ok&&!u.shown) u.check(true); }); };
    bHint.onclick=function(){ hint.classList.toggle("on"); };
    bReset.onclick=function(){
      HUD.xp=Math.max(0,HUD.xp-S[id].xp); S[id].xp=0; S[id].celebrated=false;
      units.forEach(function(u){ u.ok=false; u.shown=false; u.tries=0; u.xp=0; u.busy=false; u.turn=(u.turn||0)+1; u.reset(); });
      if(ctx.afterReset) ctx.afterReset();
      LOG=LOG.filter(function(e){ return e[0].split("#")[0]!==id; });
      refresh(id); saveLog();
    };
    S[id].reset=bReset.onclick;
  }
  function newUnit(){ return {ok:false,shown:false,tries:0,xp:0}; }

  /* ---------- gap: type the answer; Enter or leaving the box checks it ---------- */
  function buildGap(ctx){
    var ex=ctx.ex, id=ctx.id, units=ctx.units;
    var single = ex.items.length===1 && ex.items[0].w.length>1;
    if(ex.box){
      var chips=el("div","bank");
      ex.box.split("·").forEach(function(w){
        w=w.trim(); var c=el("button","bank-chip",esc(w)); c.type="button";
        c.addEventListener("mousedown",function(e){ e.preventDefault(); });
        c.onclick=function(){
          var t=ctx.lastInput;
          if(!t || t.disabled){ t=ctx.inputs.filter(function(i){return !i.disabled && !i.value;})[0] || ctx.inputs.filter(function(i){return !i.disabled;})[0]; }
          if(t){ t.value=w; t.dispatchEvent(new Event("input")); t.focus(); t._u.check(); }
        };
        chips.appendChild(c);
      });
      ctx.body.appendChild(chips);
    }
    var list=el("div", single?"ex-par":"ex-list"); ctx.body.appendChild(list);
    ex.items.forEach(function(it,idx){
      var row=el("div","ex-item");
      if(!single) row.appendChild(el("span","ex-no",(idx+1)+"."));
      var line=el("span","ex-line"), parts=it.t.split("___"), k=0;
      parts.forEach(function(p,i){
        p.split("\n").forEach(function(seg,si){ if(si>0) line.appendChild(document.createElement("br")); line.appendChild(document.createTextNode(seg)); });
        if(i<parts.length-1){
          var inp=document.createElement("input");
          inp.type="text"; inp.autocomplete="off"; inp.autocapitalize="off"; inp.spellcheck=false; inp.className="gap";
          inp.size=Math.max(6,Math.min(22,it.w[i]+3)); if(ex.wide){ inp.className="gap wide"; inp.size=60; }
          line.appendChild(inp); ctx.inputs.push(inp);
          var u=newUnit(); inp._u=u;
          u.check=function(bulk){
            if(u.ok||u.shown) return;
            if(!inp.value.trim()){ if(bulk){ inp.classList.add("nudge"); setTimeout(function(){inp.classList.remove("nudge");},600);} return; }
            var typed=inp.value.trim().slice(0,200);
            if(u.busy || u.last===typed) return; // the same wrong answer again
            inp.classList.remove("bad"); inp.classList.add("asking");
            u.unasked=function(){ inp.classList.remove("asking"); };
            ask(u,typed,function(v){
              inp.classList.remove("asking"); u.last=typed;
              if(v.ok){ inp.classList.add("ok"); inp.disabled=true; }
              else if(inp.value.trim().slice(0,200)===typed) inp.classList.add("bad");
              report(id,u,v.ok,v.ok?v.a:typed);
              if(v.ok && u.next){ u.next(); }
              u.next=null;
              if(!v.ok && inp.value.trim() && inp.value.trim().slice(0,200)!==typed && root.activeElement!==inp) u.check();
            });
          };
          u.act=function(v){ inp.value=v; u.check(); };
          u.reset=function(){ inp.value=""; inp.disabled=false; u.last=null; u.next=null; inp.classList.remove("ok","bad","asking"); };
          u.meta={q:it.t.replace(/___/g,"…")}; if(single) u.meta.q="Gap "+(ctx.inputs.length);
          units.push(u);
          (function(inp,u){
            inp.addEventListener("keydown",function(e){
              if(e.key==="Enter"){ e.preventDefault();
                u.next=function(){ if(root.activeElement!==inp && root.activeElement) return;
                  var all=ctx.inputs, at=all.indexOf(inp), nx=all.slice(at+1).concat(all.slice(0,at)).filter(function(x){return !x.disabled;})[0]; if(nx) nx.focus(); };
                u.check(); }
            });
            inp.addEventListener("input",function(){ inp.classList.remove("bad"); });
            inp.addEventListener("change",function(){ u.check(); });
            inp.addEventListener("focus",function(){ ctx.lastInput=inp; });
          })(inp,u);
        }
      });
      row.appendChild(line); list.appendChild(row);
    });
    function units_(){ return units; }
    units_();
  }

  /* The order the answer buttons are shown in (2026-12-29): most right answers were written first, so tapping the first
     button was enough. The order is mixed, but always the same for one question. Yes / No stays as it is, and the saved
     answer is still the original one. */
  function mixed(opts,seed){
    var order=opts.map(function(_,i){return i;});
    if(/^(yes|no|true|false|right|wrong|correct|incorrect)$/i.test(String(opts[0]).trim())) return order;
    var h=2166136261; (seed+"|"+opts.join("|")).split("").forEach(function(c){ h=Math.imul(h^c.charCodeAt(0),16777619)>>>0; });
    for(var i=order.length-1;i>0;i--){ h=Math.imul(h^(h>>>15),2246822519)>>>0; h=(h^(h>>>13))>>>0; var j=h%(i+1), t=order[i]; order[i]=order[j]; order[j]=t; }
    return order;
  }

  /* ---------- pick: tap the right word inside the sentence ---------- */
  function buildPick(ctx){
    var ex=ctx.ex, id=ctx.id, list=el("div","ex-list"); ctx.body.appendChild(list);
    ex.items.forEach(function(it,idx){
      var row=el("div","ex-item"); row.appendChild(el("span","ex-no",(idx+1)+"."));
      var line=el("span","ex-line"), parts=it.t.split("___"), grp=el("span","pickgrp"), btns=[], u=newUnit();
      line.appendChild(document.createTextNode(parts[0])); line.appendChild(grp); line.appendChild(document.createTextNode(parts.slice(1).join(" ______ ")));
      it.o.forEach(function(o){
        var b=el("button","pick",esc(o)); b.type="button";
        b.onclick=function(){
          if(u.ok||u.shown||b.disabled) return;
          if(u.busy) return;
          b.classList.add("asking"); u.unasked=function(){ b.classList.remove("asking"); };
          ask(u,o,function(v){
            b.classList.remove("asking");
            if(v.ok){ b.classList.add("ok"); btns.forEach(function(x){ x.disabled=true; }); }
            else { b.classList.add("bad"); b.disabled=true; }
            report(id,u,v.ok,o);
          });
        };
        btns.push(b);
      });
      mixed(it.o,it.t).forEach(function(i){ grp.appendChild(btns[i]); });
      u.act=function(v){ var i=it.o.indexOf(v); if(i>-1) btns[i].click(); };
      u.check=function(bulk){ /* nothing to evaluate: picks are checked instantly */ if(bulk && !u.ok && !u.shown){ grp.classList.add("nudge"); setTimeout(function(){grp.classList.remove("nudge");},600);} };
      u.reset=function(){ btns.forEach(function(b){ b.disabled=false; b.className="pick"; }); };
      u.meta={q:it.t.replace(/___/g,"…")};
      ctx.units.push(u); row.appendChild(line); list.appendChild(row);
    });
  }

  /* ---------- choice: A / B / C buttons with an explanation ---------- */
  function buildChoice(ctx){
    var ex=ctx.ex, id=ctx.id, list=el("div","ex-list"); ctx.body.appendChild(list);
    ex.items.forEach(function(it,idx){
      var row=el("div","ex-item choice"), q=el("div","ch-q"), u=newUnit();
      q.appendChild(el("span","ex-no",(idx+1)+"."));
      q.appendChild(el("span","ex-line", /^\d+$/.test(it.q)? "" : esc(it.q).replace(/___/g,"<span class='blank'>……</span>")));
      row.appendChild(q);
      var opts=el("div","ch-opts"), btns=[];
      var expl=el("div","ch-expl","");
      var order=mixed(it.o,it.q);
      it.o.forEach(function(o,i){
        var b=el("button","ch-opt","<span class='ch-letter'>"+"ABC"[order.indexOf(i)]+"</span><span class='ch-text'>"+esc(o)+"</span>"); b.type="button";
        b.onclick=function(){
          if(u.ok||u.shown||b.disabled) return;
          if(u.busy) return;
          b.classList.add("asking"); u.unasked=function(){ b.classList.remove("asking"); };
          ask(u,String(i),function(v){
            b.classList.remove("asking");
            if(v.ok){ b.classList.add("ok"); btns.forEach(function(x){ x.disabled=true; }); if(v.e){ expl.textContent="✓ "+v.e; expl.className="ch-expl on"; } }
            else { b.classList.add("bad"); b.disabled=true; }
            report(id,u,v.ok,String(i));
          });
        };
        btns.push(b);
      });
      order.forEach(function(i){ opts.appendChild(btns[i]); });
      u.act=function(v){ if(btns[+v]) btns[+v].click(); };
      row.appendChild(opts); row.appendChild(expl);
      u.check=function(bulk){ if(bulk && !u.ok && !u.shown){ opts.classList.add("nudge"); setTimeout(function(){opts.classList.remove("nudge");},600);} };
      u.reset=function(){ btns.forEach(function(b){ b.disabled=false; b.className="ch-opt"; }); expl.className="ch-expl"; expl.textContent=""; };
      u.meta={q:(/^\d+$/.test(it.q)?"Question "+it.q:it.q),o:it.o};
      ctx.units.push(u); list.appendChild(row);
    });
  }

  /* ---------- tiles: build the sentence ---------- */
  function buildTiles(ctx){
    var ex=ctx.ex, id=ctx.id, list=el("div","ex-list"); ctx.body.appendChild(list);
    ex.items.forEach(function(it,idx){
      var row=el("div","ex-item tile-item"), u=newUnit();
      var words=it.w;
      var label=el("div","tile-q"); label.appendChild(el("span","ex-no",(idx+1)+"."));
      label.appendChild(el("span","tile-clue","Use: <b>"+esc(it.q)+"</b>")); row.appendChild(label);
      var ans=el("div","tile-ans"), bank=el("div","tile-bank"), msg=el("div","ch-expl","");
      row.appendChild(ans); row.appendChild(bank); row.appendChild(msg);
      var tiles=words.map(function(w,i){
        var t=el("button","tile",esc(w)); t.type="button"; t._w=w; t._in=false; return t;
      });
      var order=shuffle(tiles), placed=[];
      function render(){
        ans.innerHTML=""; bank.innerHTML="";
        placed.forEach(function(t){ ans.appendChild(t); });
        order.forEach(function(t){ if(placed.indexOf(t)<0) bank.appendChild(t); });
        ans.classList.toggle("empty",!placed.length);
      }
      function tryCheck(){
        if(placed.length!==words.length) return;
        if(u.busy) return;
        var built=placed.map(function(t){return t._w;}).join(" ");
        if(u.last===built){ ans.classList.add("bad"); return; } // the same wrong sentence again
        ans.classList.add("asking"); u.unasked=function(){ ans.classList.remove("asking"); };
        ask(u,built,function(v){
          ans.classList.remove("asking"); u.last=built;
          if(v.ok){ ans.classList.remove("bad"); ans.classList.add("ok"); placed.forEach(function(t){ t.disabled=true; }); if(v.e){ msg.textContent="✓ "+v.e; msg.className="ch-expl on"; } }
          else { ans.classList.add("bad"); }
          report(id,u,v.ok,v.ok?v.a:built);
        });
      }
      u.act=function(v){
        var left=tiles.slice(); placed=[];
        plain(v).split(" ").forEach(function(w){ for(var k=0;k<left.length;k++) if(plain(left[k]._w)===w){ placed.push(left.splice(k,1)[0]); break; } });
        render(); if(placed.length===words.length) tryCheck();
      };
      tiles.forEach(function(t){
        t.onclick=function(){
          if(u.ok||u.shown||u.busy) return;
          var at=placed.indexOf(t);
          if(at>-1){ placed.splice(at,1); ans.classList.remove("bad"); } else { placed.push(t); }
          render(); tryCheck();
        };
      });
      u.check=function(bulk){ if(u.ok||u.shown) return; if(placed.length===words.length) tryCheck(); else if(bulk){ ans.classList.add("nudge"); setTimeout(function(){ans.classList.remove("nudge");},600);} };
      u.reset=function(){ placed=[]; u.last=null; order=shuffle(tiles); tiles.forEach(function(t){t.disabled=false;}); ans.className="tile-ans"; msg.className="ch-expl"; msg.textContent=""; render(); };
      u.meta={q:"Use: "+it.q};
      render(); ctx.units.push(u); list.appendChild(row);
    });
  }

  /* ---------- match: tap a sentence, then its label ---------- */
  function buildMatch(ctx){
    var ex=ctx.ex, id=ctx.id, wrap=el("div","match"), colL=el("div","m-left"), colR=el("div","m-right");
    wrap.appendChild(colL); wrap.appendChild(colR); ctx.body.appendChild(wrap);
    var pend=null, rows=[], chips=[];
    function clearPend(){ if(pend){ pend.node.classList.remove("pending"); pend=null; } }
    function attempt(ri,ci){
      var u=ctx.units[ri], chip=chips[ci], row=rows[ri];
      if(u.ok||u.shown||chip.used||chip.busy||u.busy) { clearPend(); return; }
      clearPend(); chip.busy=true; row.classList.add("asking"); chip.node.classList.add("asking");
      function calm(){ chip.busy=false; row.classList.remove("asking"); chip.node.classList.remove("asking"); }
      u.unasked=calm;
      ask(u,chip.label,function(v){ calm(); told(v.ok); });
      function told(good){
      if(good){ lock(ri,ci,"ok"); report(id,u,true,chip.label); }
      else { row.classList.add("bad"); chip.node.classList.add("bad"); setTimeout(function(){ row.classList.remove("bad"); chip.node.classList.remove("bad"); },550); report(id,u,false,chip.label); }
      }
    }
    function lock(ri,ci,cls){
      var row=rows[ri], chip=chips[ci]; chip.used=true; chip.node.disabled=true; chip.node.classList.add("used");
      row.classList.add(cls); row.querySelector(".m-slot").textContent=chip.label; row.setAttribute("data-done","1"); chip._row=ri;
    }
    ex.items.forEach(function(it,ri){
      var u=newUnit(), row=el("button","m-row","<span class='ex-no'>"+(ri+1)+".</span><span class='m-text'>"+esc(it.t)+"</span><span class='m-slot'></span>"); row.type="button";
      row.setAttribute("data-i",ri); rows.push(row); colL.appendChild(row);
      row.onclick=function(){
        if(u.ok||u.shown) return;
        if(pend && pend.side==="R"){ attempt(ri,pend.idx); return; }
        clearPend(); pend={side:"L",idx:ri,node:row}; row.classList.add("pending");
      };
      u.check=function(){};
      u.act=function(v){ var ci=chips.findIndex(function(c){return c.label===v && !c.used;}); if(ci>-1) attempt(ri,ci); };
      u.reset=function(){ row.className="m-row"; row.removeAttribute("data-done"); row.querySelector(".m-slot").textContent=""; };
      u.meta={q:it.t};
      ctx.units.push(u);
    });
    shuffle(ex.o).forEach(function(lab,ci){
      var b=el("button","m-chip",esc(lab)); b.type="button"; b.setAttribute("data-label",lab);
      var c={label:lab,node:b,used:false}; chips.push(c); colR.appendChild(b);
      b.onclick=function(){
        if(c.used) return;
        if(pend && pend.side==="L"){ attempt(pend.idx,ci); return; }
        clearPend(); pend={side:"R",idx:ci,node:b}; b.classList.add("pending");
      };
    });
    ctx.afterReset=function(){ clearPend(); chips.forEach(function(c){ c.used=false; c.busy=false; c.node.disabled=false; c.node.className="m-chip"; }); };
  }

  /* ---------- memory: flip cards ---------- */
  function buildMemory(ctx){
    var ex=ctx.ex, id=ctx.id, grid=el("div","mem"); ctx.body.appendChild(grid);
    var cards=[], open=[], busy=false, pairs=ex.terms;
    // a pair is a term and the text of its meaning; which ones belong together only the server knows
    pairs.forEach(function(term,pi){ var u=newUnit(); u.act=function(v){
        var t=cards.filter(function(c){return c._d.pair===pi;})[0], d=cards.filter(function(c){return c._d.kind==="def" && c._d.txt===v && !c._done;})[0];
        if(!d) return; [t,d].forEach(function(c){ c._done=true; c.classList.add("open","match"); }); report(id,u,true,v); };
      u.meta={q:term}; u.check=function(){}; u.reset=function(){}; ctx.units.push(u); });
    var info=el("div","mem-info",""); ctx.body.appendChild(info);
    function deal(){
      grid.innerHTML=""; cards=[]; open=[];
      var all=[]; pairs.forEach(function(p,i){ all.push({pair:i,txt:p,kind:"term"}); }); ex.defs.forEach(function(p){ all.push({pair:-1,txt:p,kind:"def"}); });
      shuffle(all).forEach(function(d){
        var c=el("button","mc "+d.kind,"<span class='mc-in'><span class='mc-back'>?</span><span class='mc-front'>"+esc(d.txt)+"</span></span>"); c.type="button";
        c._d=d; c._done=false;
        c.onclick=function(){ flip(c); };
        grid.appendChild(c); cards.push(c);
      });
    }
    function flip(c){
      if(busy||c._done||c.classList.contains("open")) return;
      c.classList.add("open"); open.push(c); beep("flip");
      if(open.length===2){
        var a=open[0], b=open[1], term=a._d.kind==="term"?a:b, def=term===a?b:a, round=ctx.round;
        busy=true;
        if(a._d.kind===b._d.kind) wrong([a,b].filter(function(c){return c._d.kind==="term";}));
        else {
          var u=ctx.units[term._d.pair];
          a.classList.add("asking"); b.classList.add("asking");
          u.unasked=function(){ if(round!==ctx.round) return; [a,b].forEach(function(x){ x.classList.remove("open","asking"); }); open=[]; busy=false; };
          ask(u,def._d.txt,function(v){
            a.classList.remove("asking"); b.classList.remove("asking");
            if(!v.ok){ wrong([term]); return; }
            busy=false; a._done=b._done=true; a.classList.add("match"); b.classList.add("match"); open=[];
            report(id,u,true,def._d.txt);
            var left=ctx.units.filter(function(u){return !u.ok&&!u.shown;}).length;
            info.textContent=left? (left+" pairs to find") : "All pairs found!";
          });
        }
        function wrong(terms){
          terms.forEach(function(c){ ctx.units[c._d.pair].tries++; }); HUD.streak=0; beep("bad");
          a.classList.add("miss"); b.classList.add("miss"); updateAll();
          setTimeout(function(){ if(round!==ctx.round) return; [a,b].forEach(function(x){ x.classList.remove("open","miss"); }); open=[]; busy=false; },900);
        }
      }
    }
    ctx.afterReset=function(){ ctx.round=(ctx.round||0)+1; busy=false; deal(); info.textContent=pairs.length+" pairs to find"; };
    deal(); info.textContent=pairs.length+" pairs to find";
  }

  /* ---------- timelines (SVG) ---------- */
  function timeline(kind){
    var W=600,H=120,y=62,nowX=300;
    var svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="timeline: '+kind+'">';
    svg+='<line x1="24" y1="'+y+'" x2="578" y2="'+y+'" stroke="#9db6e6" stroke-width="3"/>';
    svg+='<path d="M578 '+(y-7)+' L590 '+y+' L578 '+(y+7)+' Z" fill="#9db6e6"/>';
    svg+='<text x="24" y="104" class="tl-l">PAST</text><text x="'+nowX+'" y="104" text-anchor="middle" class="tl-l tl-now">NOW</text><text x="576" y="104" text-anchor="end" class="tl-l">FUTURE</text>';
    var NOW='<line x1="'+nowX+'" y1="'+(y-26)+'" x2="'+nowX+'" y2="'+(y+14)+'" stroke="#1e3f8f" stroke-width="4" stroke-linecap="round"/>';
    if(kind==="simple"){
      [60,120,180,240,360,420,480,540].forEach(function(x){ svg+='<circle cx="'+x+'" cy="'+y+'" r="9" fill="#2456b0"/>'; });
      svg+='<circle cx="'+nowX+'" cy="'+y+'" r="9" fill="#2456b0"/>'+NOW;
      svg+='<text x="150" y="30" text-anchor="middle" class="tl-t">again and again</text><text x="450" y="30" text-anchor="middle" class="tl-t">again and again</text>';
    } else if(kind==="continuous"){
      svg+='<rect x="238" y="'+(y-11)+'" width="124" height="22" rx="11" fill="#12a5a3"/>'+NOW;
      svg+='<text x="300" y="30" text-anchor="middle" class="tl-t">in progress around now</text>';
      svg+='<line x1="486" y1="'+y+'" x2="486" y2="'+(y-30)+'" stroke="#12a5a3" stroke-width="3"/><path d="M486 '+(y-30)+' L514 '+(y-24)+' L486 '+(y-18)+' Z" fill="#12a5a3"/>';
      svg+='<text x="486" y="'+(y+26)+'" text-anchor="middle" class="tl-t">arranged</text>';
    } else if(kind==="perfect"){
      svg+='<circle cx="110" cy="'+y+'" r="9" fill="#e6a33a"/>';
      svg+='<path d="M110 '+(y-12)+' Q205 '+(y-62)+' '+(nowX-6)+' '+(y-14)+'" fill="none" stroke="#e6a33a" stroke-width="4" stroke-linecap="round"/>';
      svg+='<path d="M'+(nowX-6)+' '+(y-14)+' l-11 -2 m11 2 l-3 -11" fill="none" stroke="#e6a33a" stroke-width="4" stroke-linecap="round"/>'+NOW;
      svg+='<text x="110" y="'+(y+28)+'" text-anchor="middle" class="tl-t">it happened / started</text><text x="'+nowX+'" y="22" text-anchor="middle" class="tl-t">…and it matters NOW</text>';
    } else {
      svg+='<rect x="96" y="'+(y-11)+'" width="'+(nowX-96)+'" height="22" rx="11" fill="#1e3f8f"/>'+NOW;
      svg+='<text x="198" y="'+(y-22)+'" text-anchor="middle" class="tl-t">the activity goes on (how long?)</text>';
    }
    return svg+"</svg>";
  }

  var TLC={blue:"#2456b0",turq:"#12a5a3",saf:"#e6a33a",lap:"#1e3f8f",red:"#c0392b",grey:"#8a96ad"};
  function tlSpec(sp){
    var W=600,H=130,y=70,nowX=(sp.now==null?300:sp.now), c=function(k){ return TLC[k]||TLC.blue; };
    var svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="timeline">';
    svg+='<line x1="24" y1="'+y+'" x2="578" y2="'+y+'" stroke="#9db6e6" stroke-width="3"/><path d="M578 '+(y-7)+' L590 '+y+' L578 '+(y+7)+' Z" fill="#9db6e6"/>';
    svg+='<text x="24" y="116" class="tl-l">PAST</text><text x="576" y="116" text-anchor="end" class="tl-l">FUTURE</text>';
    if(sp.now!==false){ svg+='<text x="'+nowX+'" y="116" text-anchor="middle" class="tl-l tl-now">NOW</text><line x1="'+nowX+'" y1="'+(y-26)+'" x2="'+nowX+'" y2="'+(y+14)+'" stroke="#1e3f8f" stroke-width="4" stroke-linecap="round"/>'; }
    (sp.m||[]).forEach(function(m){
      var col=c(m.c), lab=m.l?esc(m.l):"";
      if(m.t==="dot"){ svg+='<circle cx="'+m.x+'" cy="'+y+'" r="9" fill="'+col+'"/>'; if(lab) svg+='<text x="'+m.x+'" y="'+(y+30)+'" text-anchor="middle" class="tl-t">'+lab+'</text>'; }
      else if(m.t==="bar"){ svg+='<rect x="'+m.x+'" y="'+(y-11)+'" width="'+(m.x2-m.x)+'" height="22" rx="11" fill="'+col+'"/>'; if(lab) svg+='<text x="'+((m.x+m.x2)/2)+'" y="'+(y-22)+'" text-anchor="middle" class="tl-t">'+lab+'</text>'; }
      else if(m.t==="arrow"){ svg+='<line x1="'+m.x+'" y1="'+y+'" x2="'+m.x+'" y2="'+(y-30)+'" stroke="'+col+'" stroke-width="3"/><path d="M'+m.x+' '+(y-30)+' L'+(m.x+28)+' '+(y-24)+' L'+m.x+' '+(y-18)+' Z" fill="'+col+'"/>'; if(lab) svg+='<text x="'+m.x+'" y="'+(y+28)+'" text-anchor="middle" class="tl-t">'+lab+'</text>'; }
      else if(m.t==="curve"){ var mid=(m.x+m.x2)/2; svg+='<path d="M'+m.x+' '+(y-12)+' Q'+mid+' '+(y-64)+' '+(m.x2-6)+' '+(y-14)+'" fill="none" stroke="'+col+'" stroke-width="4" stroke-linecap="round"/><path d="M'+(m.x2-6)+' '+(y-14)+' l-11 -2 m11 2 l-3 -11" fill="none" stroke="'+col+'" stroke-width="4" stroke-linecap="round"/>'; if(lab) svg+='<text x="'+mid+'" y="'+(y-60)+'" text-anchor="middle" class="tl-t">'+lab+'</text>'; }
      else if(m.t==="line"){ svg+='<line x1="'+m.x+'" y1="'+(y-26)+'" x2="'+m.x+'" y2="'+(y+14)+'" stroke="'+col+'" stroke-width="4" stroke-linecap="round"/>'; if(lab) svg+='<text x="'+m.x+'" y="'+(y-32)+'" text-anchor="middle" class="tl-t">'+lab+'</text>'; }
      else if(m.t==="x"){ svg+='<path d="M'+(m.x-8)+' '+(y-8)+' l16 16 m0 -16 l-16 16" stroke="'+col+'" stroke-width="4" stroke-linecap="round"/>'; if(lab) svg+='<text x="'+m.x+'" y="'+(y+30)+'" text-anchor="middle" class="tl-t">'+lab+'</text>'; }
    });
    return svg+"</svg>";
  }

  /* ---------- tense helper ---------- */
  var HELP = {
    q1:{q:"Is it a habit, a general fact, a timetable or a permanent situation?", y:"r_simple", n:"q2"},
    q2:{q:"Is it happening now or around now, is it changing, or is it a fixed arrangement?", y:"r_cont", n:"q3"},
    q3:{q:"Does it connect the past to now (an experience, a result you can see, unfinished time, for / since)?", y:"q4", n:"r_past"},
    q4:{q:"Do you stress how long, or the activity itself (a long activity, annoyance, a visible result of an activity)?", y:"r_pc", n:"r_pp"},
    r_simple:{r:"Present simple",c:"blue",x:"Lena <b>teaches</b> chemistry. · The bus <b>leaves</b> at nine.",w:"Habits, facts, permanent states, timetables, instructions, commentary and stories."},
    r_cont:{r:"Present continuous",c:"turq",x:"Lena <b>is teaching</b> a class now. · We <b>'re moving</b> next week.",w:"Now, temporary, changing, or a fixed arrangement."},
    r_pp:{r:"Present perfect",c:"saf",x:"Lena <b>has taught</b> here for ten years. · I <b>'ve typed</b> four reports.",w:"Past + now: experience, result, number, unfinished time."},
    r_pc:{r:"Present perfect continuous",c:"lap",x:"Lena <b>has been marking</b> tests all evening.",w:"Duration up to now, or an activity with a visible result."},
    r_past:{r:"Not a present form – it is the past simple",c:"mute",x:"She <b>took</b> twenty photos yesterday.",w:"A finished time in the past. You will meet this tense in Lesson 2."}
  };
  function helper(host){
    var out=el("div","helper"); host.appendChild(out);
    function show(k){
      var h=HELP[k]; out.innerHTML="";
      if(h.q){
        out.appendChild(el("div","h-q",esc(h.q)));
        var row=el("div","h-btns"), y=el("button","btn btn-primary","Yes"), n=el("button","btn btn-ghost","No");
        y.onclick=function(){ show(h.y); }; n.onclick=function(){ show(h.n); }; row.appendChild(y); row.appendChild(n); out.appendChild(row);
      } else {
        out.appendChild(el("div","h-res c-"+h.c,"<span>Use the</span><b>"+h.r+"</b><p>"+h.w+"</p><p class='h-x'>"+h.x+"</p>"));
        if(k!=="r_past") out.appendChild(el("p","h-warn","⚠ Careful: state verbs (know, like, want, need…) do not take continuous forms."));
        var again=el("button","btn btn-ghost","↺ Ask again"); again.onclick=function(){ show("q1"); }; out.appendChild(again);
      }
    }
    show("q1");
  }

  /* ---------- boot ---------- */
    var _n=0,_e=0;
    root.querySelectorAll("[data-ex]").forEach(function(h){ var x=EX[h.getAttribute("data-ex")]; if(x){ x.extra=!!h.closest(".more"); if(x.extra) x.n=++_e; else if(x.quick) x.n="Q"; else x.n=++_n; } });
    root.querySelectorAll("[data-ex]").forEach(function(h){ build(h.getAttribute("data-ex"), h); });
    var coreSec=0, extraSec=0;
    root.querySelectorAll("[data-ex]").forEach(function(h){ var id=h.getAttribute("data-ex"); if(!S[id]) return; var sc=exSecs(id);
      var hd=h.querySelector(".ex-head"); if(hd) hd.appendChild(el("span","ex-time","⏱ "+minsTxt(sc)));
      if(EX[id].extra) extraSec+=sc; else coreSec+=sc; });
    root.querySelectorAll("[data-more]").forEach(function(d){
      var hs=d.querySelectorAll("[data-ex]"), sc=0; [].forEach.call(hs,function(h){ sc+=exSecs(h.getAttribute("data-ex")); });
      var sm=d.querySelector(".more-sum"); if(sm) sm.innerHTML="<b>More practice on this part</b> <span>optional · "+hs.length+(hs.length===1?" exercise":" exercises")+" · "+minsTxt(sc)+" · for homework or extra time</span>";
    });
    var tp=root.getElementById("timePlan");
    if(tp){ var cm=Math.round(coreSec/60), em=Math.round(extraSec/60), words=0;
      root.querySelectorAll("main .wrap > section").forEach(function(sc){ if(/^(speak|writ|summary|task|class)/.test(sc.id)) return; var c=sc.cloneNode(true);
        [].forEach.call(c.querySelectorAll(".ex-card,details.more,.pager,.pagetime,.plan"),function(n){ n.parentNode.removeChild(n); }); words+=(c.textContent.match(/\S+/g)||[]).length; });
      var rm=Math.max(5,Math.round(words/230));
      tp.innerHTML="<b>⏱ Your hour:</b> about "+rm+" min reading + about "+cm+" min of exercises (the main path) = about "+(rm+cm)+" minutes. The folded “More practice” boxes add about "+em+" more minutes — optional, for homework or when you want extra training. They do not count in your lesson score."; }
    root.querySelectorAll("[data-tl]").forEach(function(h){ h.innerHTML=timeline(h.getAttribute("data-tl")); });
    root.querySelectorAll("[data-tlj]").forEach(function(h){ try{ h.innerHTML=tlSpec(JSON.parse(h.getAttribute("data-tlj"))); }catch(e){ h.innerHTML=""; } });
    root.querySelectorAll("[data-helper]").forEach(helper);
    updateAll();

    /* tabs */
    root.querySelectorAll("[data-tabs]").forEach(function(box){
      var btns=[].slice.call(box.querySelectorAll("[data-tab]")), panes=[].slice.call(box.querySelectorAll("[data-pane]"));
      function go(k){ btns.forEach(function(b){ b.classList.toggle("on",b.getAttribute("data-tab")===k); b.setAttribute("aria-selected",b.getAttribute("data-tab")===k); });
        panes.forEach(function(p){ p.classList.toggle("on",p.getAttribute("data-pane")===k); }); }
      btns.forEach(function(b){ b.onclick=function(){ go(b.getAttribute("data-tab")); }; });
      go(btns[0].getAttribute("data-tab"));
    });

    /* dice cards for the speaking tasks */
    var DICE={
      d1:["wake up before 7","walk or take a bus to class","have breakfast at home","watch films in English","call a friend in the evening","go to bed after midnight","go to the cinema","buy magazines","watch quiz shows","listen to the radio","phone your friends","play computer games"].map(function(a){return "How often do you "+a+"?";}),
      d2:["Bananas grow on trees.","Spiders are insects.","Rice grows in cold climates.","Whales are fish.","The sun sets in the west.","Chicks hatch from eggs."],
      d3:["The water is cold. (switch on the heater)","The fridge is empty. (do the shopping)","It's raining. (bring an umbrella)","The cat is hungry. (feed it)","The bedroom is a mess. (tidy it)","The room is dark. (change the bulb)"]
    };
    if(dice) Object.keys(dice).forEach(function(k){ DICE[k]=dice[k]; });
    root.querySelectorAll("[data-dice]").forEach(function(b){
      var k=b.getAttribute("data-dice"), out=root.getElementById(b.getAttribute("data-out")), last=-1;
      b.addEventListener("click",function(){
        var i; do{ i=Math.floor(Math.random()*DICE[k].length); }while(i===last && DICE[k].length>1); last=i;
        out.textContent=DICE[k][i]; out.classList.remove("pop"); void out.offsetWidth; out.classList.add("pop"); beep("flip");
      });
    });

    var rb=root.getElementById("reviewBtn"), rbox=root.getElementById("reviewBox");
    if(rb&&rbox) rb.addEventListener("click",function(){ var on=rbox.classList.toggle("on"); if(on) getRight(); rb.textContent=on?"Hide the review":"Show my mistakes and the correct answers"; });

    /* sound toggle */
    var sb=root.getElementById("sndBtn");
    if(sb) sb.addEventListener("click",function(){ HUD.sound=!HUD.sound; sb.textContent=HUD.sound?"🔊":"🔇"; sb.setAttribute("aria-pressed",HUD.sound); if(HUD.sound) beep("ok"); });

    /* ---------- pages: one topic at a time ---------- */
    var main=root.querySelector("main .wrap"), PAGES=[], curP=null, TEACHER=false, active=0;
    var navLinks=[].slice.call(root.querySelectorAll(".tabbar .links a"));
    var titleOf={}; navLinks.forEach(function(a){ titleOf[a.getAttribute("href").slice(1)]=a.textContent; });
    [].slice.call(main.children).filter(function(n){ return n.tagName==="SECTION"; }).forEach(function(sec){
      if(sec.id){ curP=document.createElement("div"); curP.className="page"; curP.setAttribute("data-page",sec.id); main.insertBefore(curP,sec);
        PAGES.push({id:sec.id, el:curP, title:titleOf[sec.id]||sec.id, ids:[]}); }
      if(curP) curP.appendChild(sec);
    });
    PAGES.forEach(function(p){
      [].forEach.call(p.el.querySelectorAll("[data-ex]"),function(h){ var id=h.getAttribute("data-ex"); if(EX[id] && !EX[id].extra && S[id]) p.ids.push(id); });
      var sc=0; p.ids.forEach(function(id){ sc+=exSecs(id); });
      p.mins=Math.round(sc/60);
      if(p.ids.length){ var pt=el("div","pagetime","⏱ Exercises on this page: "+minsTxt(sc)+(p.ids.length?" · "+p.ids.length+(p.ids.length===1?" exercise":" exercises"):"")); p.el.insertBefore(pt,p.el.firstChild); }
      var bar=el("div","pager"); p.bar=bar; p.el.appendChild(bar);
    });
    function pStat(p){ var ans=0,tot=0; p.ids.forEach(function(id){ S[id].units.forEach(function(u){ tot++; if(u.ok||u.tries>0||u.shown) ans++; }); }); return {ans:ans,tot:tot,done:ans>=tot}; }
    function unlocked(){ return PAGES.length-1; }
    var toastEl=null, toastT=null;
    function toast(msg){ if(!toastEl){ toastEl=el("div","toast"); root.appendChild(toastEl); } toastEl.textContent=msg; toastEl.classList.add("on"); clearTimeout(toastT); toastT=setTimeout(function(){ if(ALIVE) toastEl.classList.remove("on"); },3200); }
    function go(i,noScroll){
      var u=unlocked();
      if(i>u){ var st=pStat(PAGES[u]); toast("Finish the exercises on “"+PAGES[u].title+"” first — "+(st.tot-st.ans)+" item"+(st.tot-st.ans===1?"":"s")+" still to answer."); return; }
      active=i; PAGES.forEach(function(p,k){ p.el.classList.toggle("on",k===i); });
      if(!noScroll){ var top=main.getBoundingClientRect().top-scroller.getBoundingClientRect().top+scroller.scrollTop-70; scroller.scrollTo(0,Math.max(0,top)); if(onPage) onPage(i); }
      pagesHook();
      var cur=navLinks.filter(function(a){ return a.getAttribute("href")==="#"+PAGES[i].id; })[0];
      if(cur && cur.scrollIntoView) { try{ cur.scrollIntoView({block:"nearest",inline:"center"}); }catch(e){} }
    }
    pagesHook=function(){
      if(!PAGES.length) return;
      var u=unlocked();
      navLinks.forEach(function(a){ var id=a.getAttribute("href").slice(1), k=-1; PAGES.forEach(function(p,j){ if(p.id===id) k=j; });
        if(k<0) return; a.classList.toggle("on",k===active); a.classList.toggle("done", pStat(PAGES[k]).tot>0 && pStat(PAGES[k]).done); });
      PAGES.forEach(function(p,k){
        var st=pStat(p), bar=p.bar; bar.innerHTML="";
        if(k>0){ var b=el("button","btn btn-ghost","← "+PAGES[k-1].title); b.type="button"; b.onclick=function(){ go(k-1); }; bar.appendChild(b); }
        var msg=el("div","pager-msg");
        if(k<PAGES.length-1){
          var nx=PAGES[k+1];
          msg.innerHTML = st.tot ? (st.done? "✓ All exercises on this page answered — well done!" : "Exercises answered on this page: <b>"+st.ans+" / "+st.tot+"</b>") : "";
          bar.appendChild(msg);
          var n=el("button","btn btn-cta","Next: "+nx.title+" →"); n.type="button"; n.onclick=function(){ go(k+1); }; bar.appendChild(n);
        } else bar.appendChild(msg);
      });
    };
    navLinks.forEach(function(a){ a.addEventListener("click",function(e){ var id=a.getAttribute("href").slice(1); for(var k=0;k<PAGES.length;k++) if(PAGES[k].id===id){ e.preventDefault(); go(k); return; } }); });
    [].forEach.call(root.querySelectorAll("a.btn[href^='#']"),function(a){ a.addEventListener("click",function(e){ var id=a.getAttribute("href").slice(1); for(var k=0;k<PAGES.length;k++) if(PAGES[k].id===id){ e.preventDefault(); go(k); return; } }); });
    go(0,true);

    /* word counter for the writing task */
    var ta=root.getElementById("writeBox"), wc=root.getElementById("wordCount");
    if(ta&&wc){ ta.addEventListener("input", function(){ var n=(ta.value.trim().match(/\S+/g)||[]).length; wc.textContent=n+" words"; }); }

    if(ta){ if(savedText){ ta.value=savedText; if(wc) wc.textContent=(savedText.trim().match(/\S+/g)||[]).length+" words"; } ta.addEventListener("input",function(){ if(onText) onText(ta.value); }); }

  /* ---------- play the saved answers back ---------- */
  function replay(){
    REPLAY = true;
    try{
      (savedLog||[]).forEach(function(e){
        var u = UNIT[e[0]]; if(!u || !u.act || u.ok || u.shown) return;
        REPLAY = { ok: !!e[2], a: e[1], e: known && known[e[0]] };
        u.act(e[1]);
      });
    } finally { REPLAY = false; }
    updateAll();
    if(savedPage>0 && savedPage<PAGES.length) go(savedPage,true);
  }


  replay();
  return { destroy: function(){ ALIVE = false; clearTimeout(toastT); root.innerHTML = ""; } };
}

