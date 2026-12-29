/* eslint-disable */
// Made by tools/native-pages/ports.mjs from public/practice/task2-lessons/lesson-15.html. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
(function(){
const CH={id:"wt2-l15-conclusion-advdis-op",kicker:"Writing Task 2 · Lesson 15 · Advantages and disadvantages conclusions (with opinion)",title:'How to write a <span style="color:#ffd27a">clear conclusion</span> when you must give an opinion',
lead:"Learn from your teacher’s own sample essays: admit the other side, give your opinion, and name your side in one sentence. Then practise on 10 questions."};
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const KEY="ielts-lab:"+CH.id;
let ST={step:0,unit:{},ok:{},saved:{}};
try{const r=localStorage.getItem(KEY);if(r)ST=Object.assign(ST,JSON.parse(r))}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}
if(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.setAttribute("data-theme","dark");

/* ---------- content */
const TOPICS=[{"n": 1, "q": "Young people are often influenced by their peers. Do the advantages of peer pressure outweigh the disadvantages?", "side": "dis", "pat": "A", "lose": ["healthy competition among students"], "win": ["bad habits", "loss of individuality"], "model": "In conclusion, although peer pressure has some benefits, such as healthy competition among students, I am of the opinion that its drawbacks, namely bad habits and a loss of individuality, are more significant."}, {"n": 2, "q": "Recent advances in medicine have resulted in an increase in life expectancy. Do you think that the advantages outweigh the disadvantages?", "side": "dis", "pat": "B", "lose": ["a bigger workforce"], "win": ["overpopulation", "a heavy burden on healthcare"], "model": "In conclusion, granted, living longer has some upsides like a bigger workforce, but I am convinced that overpopulation and a heavy burden on healthcare are far more serious downsides."}, {"n": 3, "q": "Some people say patriotism causes problems and is negative overall. Others feel it is beneficial for society at large. Do the advantages of patriotism outweigh its disadvantages?", "side": "dis", "pat": "A", "lose": ["a stronger sense of community"], "win": ["trade wars", "closed-mindedness"], "model": "In conclusion, while patriotism has some advantages, such as a stronger sense of community, I would argue that its disadvantages, namely trade wars and closed-mindedness, are greater."}, {"n": 4, "q": "Social media has replaced the traditional methods of communicating and people use more and more social media to follow news and events. Do the advantages outweigh the disadvantages?", "side": "dis", "pat": "B", "lose": ["easier communication"], "win": ["addiction", "fake news"], "model": "In conclusion, admittedly, social media has some benefits like easier communication and quick access to news, but I believe that its drawbacks, including addiction and the spread of fake news, are more worrying."}, {"n": 5, "q": "Online education and training is becoming increasingly popular in the business world. Do the advantages of this development outweigh the disadvantages?", "side": "adv", "pat": "A", "lose": ["a lack of hands-on experience"], "win": ["savings of time and money", "the use of technology"], "model": "In conclusion, although online training has some drawbacks, such as a lack of hands-on experience, I believe its advantages, namely savings of time and money and the use of technology, are more significant."}, {"n": 6, "q": "Many people now work from home instead of going to an office. Do the advantages outweigh the disadvantages?", "side": "adv", "pat": "B", "lose": ["isolation"], "win": ["savings of time and money", "a better work-life balance"], "model": "In conclusion, granted, working from home has some downsides like isolation, but I am convinced that its upsides, including savings of time and money and a better work-life balance, are more substantial."}, {"n": 7, "q": "Many schools now allow students to use smartphones in the classroom. Do the advantages outweigh the disadvantages?", "side": "dis", "pat": "A", "lose": ["quick access to information"], "win": ["distraction", "cheating"], "model": "In conclusion, while smartphones in class have some benefits, such as quick access to information, I would contend that their drawbacks, namely distraction and cheating, far outweigh them."}, {"n": 8, "q": "More and more shops accept only card or mobile payments instead of cash. Do the advantages outweigh the disadvantages?", "side": "adv", "pat": "B", "lose": ["security risks"], "win": ["speed and convenience", "lower crime"], "model": "In conclusion, it is true that cashless payments have some drawbacks like security risks, but I tend to think that their advantages, including speed and lower crime, are larger."}, {"n": 9, "q": "Computer games are becoming more and more popular among teenagers. Do the advantages outweigh the disadvantages?", "side": "dis", "pat": "A", "lose": ["better problem-solving skills"], "win": ["addiction", "poor health"], "model": "In conclusion, though computer games have some benefits, such as better problem-solving skills, I believe that their downsides, namely addiction and poor health, are more serious."}, {"n": 10, "q": "Many countries are building more nuclear power plants to produce electricity. Do the advantages outweigh the disadvantages?", "side": "adv", "pat": "B", "lose": ["the danger of accidents"], "win": ["clean electricity", "a reliable supply"], "model": "In conclusion, admittedly, nuclear power has some drawbacks like the danger of accidents, but I am inclined to say that its advantages, including clean electricity and a reliable supply, are more significant."}];
const DATA={"EX": [{"src": "Gap year", "pat": "B", "side": "adv", "q": "Some students take one year off between finishing high school and going to university, in order to travel or to work. Do you think the advantages outweigh the disadvantages?", "parts": [["In conclusion,", "L"], ["granted, taking a gap year has some minus points,", "C"], ["but I am convinced that", "O"], ["its upsides ranging from self-growth to a necessary escape from academic life are more substantial.", "W"]], "note": "Pattern B: “granted, … has some minus points, but I am convinced that …”. The other side is admitted in a few words, then the opinion names the winning side and its two ideas."}, {"src": "Cars", "pat": "A", "side": "adv", "q": "As countries develop, more and more people buy and use their own cars. Do the advantages for individuals outweigh the disadvantages for the environment?", "parts": [["In conclusion,", "L"], ["while it is true that cars are bad for the environment,", "C"], ["I am of the opinion that", "O"], ["the above-mentioned benefits they bring to people appear to be larger.", "W"]], "note": "Pattern A: the other side comes first inside “while …”, then the opinion, then the winning side. “appear to be larger” is the verdict."}, {"src": "Fast food", "pat": "A", "side": "adv", "q": "In many countries, fast food is becoming cheaper and more widely available. Do the disadvantages of this outweigh the advantages?", "parts": [["In conclusion,", "L"], ["although fast food is thought to be responsible for health issues and a decline in social bonding,", "C"], ["I am of the opinion that", "O"], ["the advantages coming from the wide availability of fast food are more significant.", "W"]], "note": "Pattern A again. The concession names two ideas from Body 1 (health issues, social bonding). The winning side is named after the opinion."}, {"src": "Medicine", "pat": "A", "side": "dis", "q": "Recent advances in medicine have resulted in an increase in life expectancy. Do you think that the advantages outweigh the disadvantages?", "parts": [["In conclusion,", "L"], ["while there are some upsides to longer life expectancy following recent medical advances,", "C"], ["I would contend that", "O"], ["problems ensuing overpopulation like a shortage of food and space, harm to the environment and setbacks in healthcare far outweigh the positives.", "W"]], "note": "Here the disadvantages win, so the winning side is the long part: three ideas from Body 2. The verdict is “far outweigh the positives”."}, {"src": "Technology and children", "pat": "B", "side": "dis", "q": "New technologies have changed the way children spend their free time. Do you think the advantages of this trend outweigh the disadvantages?", "parts": [["In conclusion,", "L"], ["the use of technology for leisure among children can be a change for the better in some aspects,", "C"], ["but I consider that", "O"], ["its downsides ranging from poor school performance, lack of social interaction to health detriments are more concerning.", "W"]], "note": "Pattern B with “but”. The concession says “a change for the better in some aspects”, and the winning side lists three downsides in a few words each."}], "G": {"picks": [{"src": "Gap year", "intro": "Topic: gap year. Your opinion: the advantages are bigger.", "opts": ["In conclusion, granted, taking a gap year has some minus points, but I am convinced that its upsides ranging from self-growth to a necessary escape from academic life are more substantial.", "In conclusion, while a gap year has some upsides, it also has some downsides, so there are both advantages and disadvantages.", "In conclusion, granted, a gap year has some upsides, but I am convinced that its drawbacks, such as lost enthusiasm, are more serious.", "In conclusion, I think gap years are great. For example, my friend went to Turkey and it was amazing."], "ans": 0, "fb": ["", "There is no opinion. This question asks which side is bigger, so say it: “I am convinced that …”.", "The structure is right, but this opinion supports the disadvantages. Your opinion here: the advantages are bigger.", "A personal example is not allowed in a conclusion, and the other side is never admitted."]}, {"src": "Fast food", "intro": "Topic: fast food. The question: Do the disadvantages outweigh the advantages? Your opinion: no, the advantages are bigger.", "opts": ["In conclusion, although fast food is thought to be responsible for health issues and a decline in social bonding, I am of the opinion that the advantages coming from the wide availability of fast food are more significant.", "In conclusion, I believe the advantages of fast food are more significant.", "In conclusion, do the disadvantages of fast food outweigh the advantages? I think they do not.", "In conclusion, fast food is bad for health. Moreover, it costs less than home-made food."], "ans": 0, "fb": ["", "The opinion is clear, but the other side is never admitted, and no real ideas are named.", "The question is copied and asked again. Answer it with a full sentence.", "There is no opinion and a new point is added (“Moreover…”). A conclusion only sums up."]}, {"src": "Technology and children", "intro": "Topic: technology and children. Your opinion: the disadvantages are bigger.", "opts": ["In conclusion, the use of technology for leisure among children can be a change for the better in some aspects, but I consider that its downsides ranging from poor school performance, lack of social interaction to health detriments are more concerning.", "In conclusion, the use of technology for leisure among children has some downsides, but I consider that its benefits, such as better learning, are more significant.", "In conclusion, technology has both good and bad sides for children, and they should use it in moderation.", "In conclusion, children spend a lot of free time on phones. For instance, my cousin plays games all day."], "ans": 0, "fb": ["", "The structure is right, but the opinion supports the advantages. Your opinion here: the disadvantages are bigger.", "There is no clear opinion and no real ideas. Say which side is bigger.", "A personal example is not allowed, and there is no opinion."]}], "w1": {"src": "Information technology", "q": "Information technology is changing many aspects of our lives and now dominates our home, leisure and work activities. Do you think the benefits of information technology outweigh the disadvantages?", "pat": "B", "side": "adv", "lose": ["health concerns"], "win": ["higher productivity at work", "more accessible entertainment"], "model": "In conclusion, granted, information technology has some drawbacks like health concerns, but I am convinced that its advantages, including higher productivity at work and more accessible entertainment, are more significant."}, "w2": {"src": "Cars", "q": "As countries develop, more and more people buy and use their own cars. Do the advantages for individuals outweigh the disadvantages for the environment?", "pat": "A", "side": "adv", "lose": ["environmental damage"], "win": ["greater mobility", "personal comfort"], "model": "In conclusion, although cars have some disadvantages for society, such as environmental damage, I believe that their advantages for individuals, namely greater mobility and personal comfort, are more significant."}}};
/* ---------- checker */
const LINK=/^\s*(in conclusion|to conclude|to sum up|in summary|all in all|overall|having (considered|discussed|weighed|looked|examined|reviewed))/i;
const UP=/\b(advantages?|benefits?|beneficial|advantageous|upsides?|positives?|pros|merits?|plus points?|positive (features|aspects)|good points?|for the better|favou?rable)\b/i;
const DOWN=/\b(disadvantages?|disadvantageous|drawbacks?|downsides?|negatives?|cons|demerits?|minus points?|shortcomings?|challenges|problems|issues|risks|harm\w*|negative (features|aspects)|more harm than good|bad for)\b/i;
const CONC=/\b(while|although|though|even though|whereas|whilst|as much as|despite)\b/i;
const CONCB=/\b(granted|admittedly|it is true|undeniably|it cannot be denied|there are some|in some (aspects|respects|ways))\b/i;
const BUT=/\b(but|yet|nevertheless)\b/i;
const OPM=/\b(i (personally )?(believe|think|feel|consider|reckon)|i (am|remain) (of the (view|opinion)|convinced|inclined|certain)|i (would|will) (argue|contend|say|maintain)|i (still )?(tend to think|resort to saying)|i (firmly )?(share|hold) the view|i must (assert|say)|in my (opinion|view|mind|eyes)|to my mind)\b/i;
const VERD=/\b(outweigh\w*|more (significant|substantial|considerable|worrying|profound|serious|important|pronounced|concerning|beneficial|harmful|valuable|weighty)|do(es)? more (harm|good)|far (better|worse|greater)|greater|larger|bigger|well justified|carry more weight|overshadow\w*|eclipse\w*|outnumber\w*)\b/i;
const NEWEX=/\b(for instance|for example|e\.g\.|case in point|an example|moreover|furthermore|in addition|besides|last (year|week|month)|in my (country|town|city|village|family|school|company)|my (friend|father|mother|brother|sister|uncle|cousin|teacher))\b/i;
const W=t=>(t.toLowerCase().match(/[a-z']+/g)||[]);const nw=t=>(t.match(/\S+/g)||[]).length;
function run(a,b){let best=0;for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)if(a[i]===b[j]){let k=0;while(i+k<a.length&&j+k<b.length&&a[i+k]===b[j+k])k++;if(k>best)best=k}return best}
const stem=s=>[...new Set((s.toLowerCase().match(/[a-z]+/g)||[]).filter(w=>w.length>=5).map(w=>w.slice(0,5)))];
function lastSide(s){const oo=s.search(/outweigh/i);if(oo>0)s=s.slice(0,oo);if(/more harm than good/i.test(s))return "dis";if(/more good than harm/i.test(s))return "adv";let u=-1,d=-1,m;const ru=new RegExp(UP.source,'ig'),rd=new RegExp(DOWN.source,'ig');
 while((m=ru.exec(s)))u=m.index;while((m=rd.exec(s)))d=m.index;return u<0&&d<0?"":(u>d?"adv":"dis")}
function checkConc(text,tp){
  const w=W(text),n=w.length,ss=text.split(/(?<=[.!?])\s+/).filter(s=>s.trim().length>1);
  const A=tp.pat==="A",side=tp.side||"adv",loser=side==="adv"?"dis":"adv";
  const om=text.match(OPM),oi=om?om.index:-1,before=oi>=0?text.slice(0,oi):text,after=oi>=0?text.slice(oi+om[0].length):"";
  const bi=(()=>{const m=text.match(BUT);return m?m.index:-1})();
  const patOK=A?(oi>=0&&CONC.test(before)):(oi>=0&&CONCB.test(before)&&bi>=0&&bi<oi&&!CONC.test(before));
  const lw=loser==="adv"?UP:DOWN;
  const kwList=tp.kw||stem((tp.lose||[]).concat(tp.win||[]).join(" "));
  const kwHit=kwList.filter(k=>text.toLowerCase().includes(k)).length;
  const cp=run(w,W(tp.q)),sd=lastSide(after);
  const c=[
   {ok:LINK.test(text),crit:1,label:"Linker",bad:"Start with a linker: “In conclusion,…”, “To conclude,…” or “To sum up,…”.",good:"You start with a linker."},
   {ok:oi>=0,crit:1,label:"Opinion",bad:"Give your opinion in a full clause: “I am of the opinion that …”, “I am convinced that …”, “I would argue that …”.",good:"You give your opinion."},
   {ok:oi>=0&&lw.test(before),crit:1,label:"Other side",bad:"Admit the side that loses before your opinion, and name it: “while there are some upsides …”, “granted, … has some drawbacks …”.",good:"You admit the other side."},
   {ok:patOK,crit:1,label:A?"Pattern A":"Pattern B",bad:A?"Pattern A: “In conclusion, while/although [the other side], I am of the opinion that [my side] …”.":"Pattern B: “In conclusion, granted, [the other side], but I am convinced that [my side] …”. Use “granted / admittedly / it is true”, then “but”.",good:"The pattern is correct."},
   {ok:oi>=0&&VERD.test(after),crit:1,label:"Verdict",bad:"Say which side is bigger: “more significant”, “far outweigh”, “greater”, “more serious”, “more substantial”.",good:"You say which side is bigger."},
   {ok:oi<0||sd===side,crit:1,label:"Your side",bad:side==="adv"?"Your opinion here is that the advantages are bigger. Name the advantages after your opinion, not the disadvantages.":"Your opinion here is that the disadvantages are bigger. Name the disadvantages after your opinion, not the advantages.",good:"Your opinion supports the right side."},
   {ok:kwHit>=3,crit:1,label:"Real ideas",bad:"Sum up the real ideas from your body paragraphs in a few words (see the list). Do not only write “advantages and disadvantages”.",good:"You sum up the real ideas."},
   {ok:!NEWEX.test(text),crit:1,label:"Nothing new",bad:"Do not give an example or add a new point. Only sum up the ideas of the body paragraphs.",good:"No new ideas."},
   {ok:ss.length>=1&&ss.length<=2,crit:1,label:"1–2 sentences",bad:"A conclusion is short: one sentence, or two at most.",good:ss.length+" sentence"+(ss.length>1?"s":"")+"."},
   {ok:cp<8,crit:1,label:"Own words",bad:"You copied "+cp+" words in a row from the question. Use your own words.",good:"Written in your own words."},
   {ok:n>=26&&n<=70,crit:0,label:"Length",bad:n<26?"A bit short ("+n+" words). Aim for 35–55 words.":"A bit long ("+n+" words). Aim for 35–55 words.",good:n+" words: a good length."},
   {ok:text.indexOf("→")<0,crit:0,label:"Full sentences",bad:"Replace the arrows with full sentences.",good:"Full sentences."}].filter(x=>!(x.ok&&!x.crit&&!x.bad));
  const crit=c.filter(x=>x.crit),okc=crit.filter(x=>x.ok).length,tips=c.filter(x=>!x.crit&&!x.ok).length;
  return {c,v:okc===crit.length&&tips===0?"good":okc>=crit.length-1?"mid":"bad"}}
function checkBody(t,tp){return checkConc(t,tp)}
function fbHTML(r,done){
  const vd={good:done||"Well done!",mid:"Nearly there: fix the missing move.",bad:"Not yet. Fix the red points and check again."}[r.v];
  return '<div class="hd"><span class="vd">'+vd+'</span><span class="meter">'+r.c.map(x=>'<span class="'+(x.ok?"ok":(x.crit?"no":"tip"))+'">'+(x.ok?"✓ ":"✗ ")+x.label+'</span>').join("")+'</span></div><div class="body">'+
  r.c.filter(x=>!x.ok).map(x=>'<div class="it '+(x.crit?"structure":"style")+'"><div><span class="k">'+(x.crit?"must fix":"tip")+'</span>'+esc(x.bad)+'</div></div>').join("")+
  r.c.filter(x=>x.ok).map(x=>'<div class="it praise"><div><span class="k">ok</span>'+esc(x.good)+'</div></div>').join("")+'</div>'}

/* ---------- builders */
let REG=[];
function selQ(key,label,opts,ans,expl,num){
  REG.push({key,kind:"sel",ans,expl});
  return '<div class="q" data-key="'+key+'"><div class="p"><span class="num">'+num+'</span>'+label+'</div><select class="sel" data-key="'+key+'"><option value="">Choose…</option>'+opts.map((o,i)=>'<option value="'+i+'">'+esc(o)+'</option>').join("")+'</select><div class="fb" id="fb_'+key+'"></div></div>'}
function rng(seed){let h=2166136261;for(const c of seed){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return((h>>>0)%100000)/100000}}
function shuf(a,seed){const r=rng(seed),b=a.map((x,i)=>i);for(let i=b.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
function selS(key,label,opts,ans,expl,num){const p=shuf(opts,key);return selQ(key,label,p.map(i=>opts[i]),p.indexOf(ans),expl,num)}
function pickQ(key,g,num){
  REG.push({key,kind:"sel",ans:g.ans,fbs:g.fb});
  return '<div class="q" data-key="'+key+'"><div class="p"><span class="num">'+num+'</span><b>'+g.label+'</b> · choose the best sentence</div><select class="sel" data-key="'+key+'"><option value="">Choose…</option>'+g.opts.map((o,i)=>'<option value="'+i+'">'+esc(o)+'</option>').join("")+'</select><div class="fb" id="fb_'+key+'"></div></div>'}
function writeQ(key,tp){
  REG.push({key,kind:"write",tp});
  return '<div class="iw"><div class="lab">Your conclusion</div><textarea id="ta_'+key+'" placeholder="In conclusion, … (1–2 sentences)" style="min-height:130px"></textarea><div class="irow"><button class="btn go" data-act="check" data-key="'+key+'">Check my conclusion</button><button class="btn ghost" data-act="hint" data-key="'+key+'">Hint</button><button class="btn ghost" data-act="model" data-key="'+key+'">Show model</button><span class="wc" id="wc_'+key+'"></span><span class="done-tag" id="dn_'+key+'"></span></div><div class="hint" id="hint_'+key+'">'+tp.hint+'</div><div class="fb" id="fb_'+key+'"></div><div class="mdl" id="md_'+key+'" style="display:none"><b>Model conclusion:</b><div style="margin-top:6px">'+esc(tp.model)+'</div></div></div>'}
const seg=(c,l,t)=>'<div class="seg '+c+'"><div class="st">'+l+'</div>'+esc(t)+'</div>';
const legend='<div class="legend"><span><i style="background:#efe6f7"></i>linker</span><span><i style="background:var(--chipS)"></i>other side</span><span><i style="background:var(--chipV)"></i>my opinion</span><span><i style="background:var(--chipN)"></i>my side</span></div>';


/* ---------- steps */
const steps=[];
const CC={L:["p","Linker"],C:["s","Other side"],O:["v","My opinion"],W:["n","My side"]};
const cparts=parts=>'<div class="cp">'+parts.map(p=>'<span class="seg '+CC[p[1]][0]+'" style="display:inline-block;margin:3px 4px 3px 0;padding:6px 10px"><span class="st" style="display:block">'+CC[p[1]][1]+'</span>'+esc(p[0])+'</span>').join("")+'</div>';
const PATS={A:"Plan (A) · <b>In conclusion, while / although [the other side],</b> <b>I am of the opinion that</b> [my side + two ideas] <b>are more significant.</b>",
 B:"Plan (B) · <b>In conclusion, granted, [the other side],</b> <b>but I am convinced that</b> [my side + two ideas] <b>are more substantial.</b>"};
const PNAME={A:"Pattern A (while …, I … )",B:"Pattern B (granted …, but I …)"};
const SIDE={adv:"The advantages are bigger",dis:"The disadvantages are bigger"};
const hintFor=t=>'<b>'+PATS[t.pat]+'</b><br>Your opinion: <b>'+SIDE[t.side]+'</b>. One sentence (35–55 words). No examples, no new ideas.';
const EXC=DATA.EX,G=DATA.G;
const ptsBox=t=>'<div class="seg" style="background:var(--card2,#f4f1ea);border-left:5px solid #2f6fd0"><div class="st">Ideas from your body paragraphs</div><b>'+PNAME[t.pat]+'</b> · <span style="background:'+(t.side==="adv"?"#dcf2ee":"#fbe9d0")+';border-radius:6px;padding:2px 8px">Your opinion: <b>'+SIDE[t.side]+'</b></span><div style="margin-top:4px"><span class="seg s" style="display:inline-block;margin:3px 6px 3px 0;padding:6px 10px">Other side (Body 1): '+t.lose.map(esc).join(" · ")+'</span><span class="seg n" style="display:inline-block;margin:3px 0;padding:6px 10px">My side (Body 2): '+t.win.map(esc).join(" · ")+'</span></div></div>';
steps.push({label:"1 Learn",html:()=>{
 const e1=EXC[0];
 let h='<div class="sec-title"><span class="n">STEP 1</span><h2>Learn: conclusions when you must give an opinion</h2></div>';
 h+='<div class="card"><h3>1 · What a conclusion does</h3><p class="lead">It is the last paragraph: <b>one sentence</b> (two at most). It does <b>three jobs</b>: it <b>admits the other side</b> in a few words, it <b>gives your opinion</b>, and it <b>names your side</b> with its main ideas from Body 2. <b>Nothing new.</b></p>'+legend+'<div class="grp">Real conclusion · '+e1.src+'</div>'+cparts(e1.parts)+'<div class="note">'+esc(e1.note)+'</div></div>';
 const ST5=[["1 · Linker","Tell the reader the essay is ending.","In conclusion, · To conclude, · To sum up,"],
 ["2 · Other side","Admit the side that loses in a few words. Name it.","while there are some upsides to … · although … is thought to be responsible for … · granted, … has some minus points"],
 ["3 · Opinion","Give your opinion with a full clause.","I am of the opinion that … · I am convinced that … · I would contend that … · I consider that … · I tend to think that …"],
 ["4 · My side","Name your side and its two main ideas, in a few words each.","its upsides ranging from … to … · the advantages coming from … · problems ensuing … like … and …"],
 ["5 · Verdict","Say which side is bigger.","… are more significant · … appear to be larger · … far outweigh the positives · … are more concerning"]];
 h+='<div class="card"><h3>2 · Write it in order: five steps</h3><table class="t"><tr><th>Step</th><th>What you do</th><th>Phrases from the samples</th></tr>'+ST5.map(r=>'<tr><td><b>'+r[0]+'</b></td><td>'+r[1]+'</td><td>'+r[2]+'</td></tr>').join("")+'</table></div>';
 h+='<div class="card"><h3>3 · Two patterns from the sample essays</h3><table class="t"><tr><th>Pattern</th><th>From the sample essays</th></tr>'
 +'<tr><td><b>A</b><br>while …, I …</td><td><b>In conclusion, although</b> fast food is thought to be responsible for health issues and a decline in social bonding, <b>I am of the opinion that</b> the advantages coming from the wide availability of fast food <b>are more significant</b>.</td></tr>'
 +'<tr><td><b>B</b><br>granted …, but I …</td><td><b>In conclusion, granted,</b> taking a gap year has some minus points, <b>but I am convinced that</b> its upsides ranging from self-growth to a necessary escape from academic life <b>are more substantial</b>.</td></tr></table><div class="note">Both patterns are one sentence. Choose either one.</div></div>';
 h+='<div class="card"><h3>4 · Make long ideas short</h3><p class="lead">In the body an idea takes four or five sentences. In the conclusion it becomes <b>two or three words</b>.</p><table class="t"><tr><th>In the body paragraph</th><th>In the conclusion</th></tr>'
 +'<tr><td>Children who use electronic devices are likely to develop a sedentary lifestyle and harmful addictions like compulsive TV-watching and playing video games.</td><td><b>health detriments</b></td></tr>'
 +'<tr><td>When children are occupied with technology, they are deprived of chances for social engagement in the real-world context.</td><td><b>lack of social interaction</b></td></tr>'
 +'<tr><td>It can distract them from their studies and other important commitments such as sports. Once distracted, children often see their performance at school decline.</td><td><b>poor school performance</b></td></tr></table></div>';
 h+='<div class="card"><h3>5 · Do and don’t</h3><table class="t"><tr><th>Do ✓</th><th>Don’t ✗</th></tr><tr><td>Start with a linker.<br>Admit the other side, then give your opinion.<br>Name the real ideas from Body 2.<br>Say which side is bigger.<br>Keep it to 35–55 words.</td><td>Don’t skip the other side.<br>Don’t write the loser as the winner.<br>Don’t add a new idea or an example.<br>Don’t copy the introduction or the question.</td></tr></table></div>';
 return h}});
steps.push({label:"2 Examples",html:()=>{
 let h='<div class="sec-title"><span class="n">STEP 2</span><h2>Five real examples</h2></div><p class="lead">Read each conclusion from the sample essays. Every part has a job.</p>'+legend;
 h+=EXC.map((x,i)=>'<div class="card"><h3>Example '+(i+1)+' · '+x.src+'</h3><div class="seg p"><div class="st">Question</div>'+esc(x.q)+'</div><div class="grp">Conclusion · '+PNAME[x.pat]+' · '+SIDE[x.side]+'</div>'+cparts(x.parts)+'<div class="note">'+esc(x.note)+'</div></div>').join("");
 return h}});
steps.push({label:"3 Guided practice",html:()=>{
 let h='<div class="sec-title"><span class="n">STEP 3</span><h2>Guided practice</h2></div><p class="lead">Part A: choose the best conclusion. Part B: write two conclusions. Everything comes from your teacher’s sample essays.</p>';
 h+='<div class="card"><h3>Part A · Choose the best conclusion</h3>'+G.picks.map((g,i)=>'<div class="seg p"><div class="st">'+g.src+'</div>'+esc(g.intro)+'</div>'+pickQ("GP"+(i+1),{label:"Conclusion "+(i+1),opts:g.opts,ans:g.ans,fb:g.fb},i+1)).join("")+'</div>';
 [G.w1,G.w2].forEach((w,i)=>{
  const tp=Object.assign({},w,{hint:hintFor(w)});
  h+='<div class="card"><h3>Part B'+(i+1)+' · Write a conclusion ('+w.src+')</h3><div class="seg s"><div class="st">Question</div>'+esc(w.q)+'</div>'+ptsBox(w)+writeQ("GW"+(i+1),tp)+'</div>';});
 return h}});
steps.push({label:"4 Practice tests",subnav:true,units:TOPICS.map(t=>({label:"Topic "+t.n,html:()=>{
 const tp=Object.assign({},t,{hint:hintFor(t)});
 let h='<div class="card"><div class="lhd"><div class="big">'+t.n+'</div><div><h3>Write a conclusion 🌱</h3><div class="ins" style="margin:0">Admit the other side, give your opinion, name your side. One sentence. Earn a ⭐!</div></div></div><div class="seg s" style="margin-bottom:10px"><div class="st">Question</div>'+esc(t.q)+'</div>'
 +ptsBox(t)+writeQ("C_"+t.n,tp)+'</div>';
 return h}}))});

/* ---------- build */
function build(){
 REG=[];
 document.body.innerHTML='<header class="band"><div class="wrap"><div class="kick">'+CH.kicker+'</div><h1>'+CH.title+'</h1><p>'+CH.lead+'</p><div class="prog"><div class="bar"><i id="pbar"></i></div><b id="pnum"></b></div></div></header><nav class="steps"><div class="wrap"><div class="row" id="steps"></div></div></nav><main class="wrap" id="main"></main><div class="foot">Mr.Ikromov’s IELTS · Instagram @ustoz_jasur · Telegram @TeamMrIkromov</div><div id="toast"></div>';
 const st=$("#steps"),mn=$("#main");
 steps.forEach((s,si)=>{
  const b=document.createElement("button");b.className="step";b.id="st"+si;b.innerHTML=s.label+'<span class="ct" id="ct'+si+'"></span>';b.onclick=()=>showStep(si);st.appendChild(b);
  const sec=document.createElement("section");sec.id="sec"+si;sec.style.display="none";
  if(s.subnav){
   sec.innerHTML='<div class="sec-title"><span class="n">STEP 4</span><h2>Practice tests · 10 questions</h2></div><p class="lead">Use what you learned. For each question, write one short conclusion (1–2 sentences). Earn a ⭐ for each!</p><div class="nums" id="nv'+si+'"></div><div id="uv'+si+'"></div>';
   mn.appendChild(sec);
   const nv=$("#nv"+si,sec),uv=$("#uv"+si,sec);
   s.units.forEach((u,ui)=>{const nb=document.createElement("button");nb.className="sub";nb.id="u"+si+"_"+ui;nb.textContent=ui+1;nb.onclick=()=>showUnit(si,ui);nv.appendChild(nb);const bx=document.createElement("div");bx.innerHTML=u.html();bx.style.display="none";u.box=bx;uv.appendChild(bx)});
  }else{sec.innerHTML=s.html();mn.appendChild(sec)}
 });
 wire();applyState()}
function showStep(si){ST.step=si;steps.forEach((s,k)=>{$("#sec"+k).style.display=k===si?"":"none";$("#st"+k).classList.toggle("on",k===si)});if(steps[si].subnav)showUnit(si,Math.min(ST.unit[si]||0,steps[si].units.length-1));window.scrollTo({top:0});save()}
function showUnit(si,ui){ST.unit[si]=ui;steps[si].units.forEach((u,k)=>{u.box.style.display=k===ui?"":"none";$("#u"+si+"_"+k).classList.toggle("on",k===ui)});save()}
function stepKeys(si){const root=$("#sec"+si);return $$("[data-key]",root).map(e=>e.dataset.key).filter((v,i,a)=>a.indexOf(v)===i&&REG.some(r=>r.key===v))}
function progress(){let tot=REG.length,done=REG.filter(r=>ST.ok[r.key]).length;$("#pbar").style.width=Math.round(done/tot*100)+"%";$("#pnum").textContent=done+" / "+tot+" done";
 steps.forEach((s,si)=>{const ks=stepKeys(si),d=ks.filter(k=>ST.ok[k]).length;const c=$("#ct"+si);if(c){c.textContent=ks.length?d+"/"+ks.length:"";$("#st"+si).classList.toggle("full",ks.length>0&&d===ks.length)}});stars()}
const CHEER=["Great job! 🎉","Excellent! ⭐","You nailed it! 💪","Superb idea! 🚀","Well done! 👏"];
function cheer(){toast(CHEER[Math.floor(Math.random()*CHEER.length)])}
function stars(){let n=0;TOPICS.forEach((t,ui)=>{const a=ST.ok["C_"+t.n];n+=a?1:0;const el=document.getElementById("u3_"+ui);if(el)el.textContent=(ui+1)+(a?" ⭐":"")});const p=document.getElementById("pnum");if(p)p.textContent+="  ·  ⭐ "+n+"/"+TOPICS.length}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");setTimeout(()=>t.classList.remove("on"),1600)}
function wire(){
 $$("select.sel").forEach(el=>el.addEventListener("change",()=>runSel(el.dataset.key,true)));
 $$("textarea").forEach(ta=>ta.addEventListener("input",()=>{const id=ta.id;if(id.startsWith("ta_")){const k=id.slice(3);ST.saved[k]=ta.value;wc(k)}else{ST.saved[id]=ta.value}save()}));
 document.body.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(!b)return;const k=b.dataset.key,a=b.dataset.act;
  if(a==="hint")$("#hint_"+k).classList.toggle("on");
  if(a==="model")$("#md_"+k).style.display="";
  if(a==="check")runWrite(k);
})}
function wc(k){const ta=$("#ta_"+k),n=nw(ta.value);$("#wc_"+k).textContent=n+" words"}
function runSel(k,say){const r=REG.find(x=>x.key===k),el=$('select[data-key="'+k+'"]'),fb=$("#fb_"+k);if(el.value==="")return;const ok=+el.value===r.ans;el.className="sel "+(ok?"ok":"no");
 const msg=r.fbs?r.fbs[+el.value]:(ok?r.expl:"");
 fb.className="fb on "+(ok?"good":"bad");fb.innerHTML='<div class="hd"><span class="vd">'+(ok?"Correct! ":"Not quite. ")+'</span></div><div class="body">'+esc(msg||"")+'</div>';
 ST.saved[k]=el.value;if(ok){ST.ok[k]=1}else delete ST.ok[k];if(say)save();progress()}
function runWrite(k){const r=REG.find(x=>x.key===k),ta=$("#ta_"+k);if(!ta.value.trim()){toast("Write your conclusion first");return}
 const res=checkBody(ta.value,r.tp),fb=$("#fb_"+k);fb.className="fb on "+res.v;fb.innerHTML=fbHTML(res,"Well done! This is a clear conclusion.");ta.className=res.v==="good"?"ok":(res.v==="bad"?"no":"");
 if(res.v!=="bad"){if(!ST.ok[k])cheer();ST.ok[k]=1;$("#dn_"+k).textContent="✓ done";$("#md_"+k).style.display=""}else{delete ST.ok[k];$("#dn_"+k).textContent=""}
 save();progress()}
function applyState(){
 REG.forEach(r=>{if(r.kind==="sel"){const v=ST.saved[r.key];if(v==null)return;const el=$('select[data-key="'+r.key+'"]');el.value=v;runSel(r.key,false)}
  else if(r.kind==="write"){const v=ST.saved[r.key];if(v==null)return;const ta=$("#ta_"+r.key);ta.value=v;wc(r.key);{const pv=ST.saved["pl_"+r.key],pe=$("#pl_"+r.key);if(pv!=null&&pe)pe.value=pv}if(ST.ok[r.key])$("#dn_"+r.key).textContent="✓ done"}
});
 showStep(Math.min(ST.step||0,steps.length-1));progress()}
build();window.__T=TOPICS;window.runWrite=runWrite;
})();
  })();
}
