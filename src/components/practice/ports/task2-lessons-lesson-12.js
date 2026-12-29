/* eslint-disable */
// Made by tools/native-pages/ports.mjs from public/practice/task2-lessons/lesson-12.html. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
(function(){
const CH={id:"wt2-l12-conclusion-advdis",kicker:"Writing Task 2 · Lesson 12 · Advantages and disadvantages conclusions",title:'How to write a <span style="color:#ffd27a">clear conclusion</span> for advantages and disadvantages essays',
lead:"Learn from your teacher’s own sample essays: sum up the main advantages and disadvantages in one sentence. Then practise on 10 questions."};
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const KEY="ielts-lab:"+CH.id;
let ST={step:0,unit:{},ok:{},saved:{}};
try{const r=localStorage.getItem(KEY);if(r)ST=Object.assign(ST,JSON.parse(r))}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}
if(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.setAttribute("data-theme","dark");

/* ---------- content */
const TOPICS=[{"n": 1, "q": "The personal information of many individuals is held by large internet companies and organizations. What are the advantages and the disadvantages of this?", "pat": "A", "adv": ["free access to platforms", "targeted advertising"], "dis": ["privacy concerns", "abuse of power"], "model": "In conclusion, while the main advantages of online companies holding personal data are free access to platforms and targeted advertising, the disadvantages range from privacy concerns to abuse of power."}, {"n": 2, "q": "Recent advances in medicine have resulted in an increase in life expectancy. What are the advantages and disadvantages?", "pat": "B", "adv": ["a bigger workforce", "more time with family"], "dis": ["fewer jobs for young people", "overpopulation"], "model": "In conclusion, living longer is beneficial in terms of a bigger workforce and more time with family, but there are also some drawbacks to consider such as fewer jobs for young people and overpopulation."}, {"n": 3, "q": "In the future, all cars, buses and trucks will be driverless. The only people travelling inside these vehicles will be passengers. What are the advantages and the disadvantages?", "pat": "A", "adv": ["safety", "efficiency"], "dis": ["unemployment", "high cost and data security risks"], "model": "In conclusion, while the advantages of driverless vehicles range from safety to efficiency, the disadvantages include unemployment, high cost and data security risks."}, {"n": 4, "q": "Some students take one year off between finishing high school and going to university, in order to travel or to work. What are the advantages and disadvantages?", "pat": "B", "adv": ["personal maturity", "money for tuition"], "dis": ["falling behind academically", "losing interest in studying"], "model": "In conclusion, a gap year is advantageous in terms of personal maturity and money for tuition, but there are also some drawbacks to consider like falling behind academically and losing interest in studying."}, {"n": 5, "q": "The increasing demand for oil and gas has made it necessary to look for these energy sources in remote and untouched natural places. What are the advantages and disadvantages of locating oil and gas in these areas?", "pat": "A", "adv": ["a practical energy solution", "more jobs"], "dis": ["environmental damage", "depletion of resources"], "model": "In conclusion, while the advantages of drilling in remote areas are a practical energy solution and more jobs, the downsides are environmental damage and the depletion of resources."}, {"n": 6, "q": "The development of tourism contributed to English becoming the most prominent language in the world. Some people think that this will lead to English becoming the only language to be spoken globally. What are the advantages and disadvantages to having one language in the world?", "pat": "B", "adv": ["easier communication", "stronger links between nations"], "dis": ["loss of minority cultures", "a language elite"], "model": "In conclusion, one world language is beneficial for easier communication and stronger links between nations, but there are also some drawbacks to consider like the loss of minority cultures and a language elite."}, {"n": 7, "q": "People are using a lot of online language translation apps. What are the advantages and disadvantages?", "pat": "A", "adv": ["instant communication", "low cost"], "dis": ["mistakes", "over-reliance by learners"], "model": "In conclusion, while the main upsides of translation apps are instant communication and low cost, mistakes and over-reliance by learners can be seen as their possible downsides."}, {"n": 8, "q": "Nowadays online education has become popular as more institutions and companies are offering courses online. However, many people prefer the traditional, classroom training or study. Discuss the advantages and disadvantages of both methods.", "pat": "B", "adv": ["low cost", "social contact"], "dis": ["technical problems", "limited availability"], "model": "In conclusion, online and classroom learning are advantageous in terms of low cost and social contact respectively, but there are also some drawbacks to consider such as technical problems and limited availability."}, {"n": 9, "q": "Many university students live with their families, while others live away from home because their universities are in different places. What are the advantages and disadvantages of both situations?", "pat": "A", "adv": ["emotional stability", "independence"], "dis": ["fewer new experiences", "money worries"], "model": "In conclusion, while the benefits of living with parents and of living away are emotional stability and independence respectively, the drawbacks range from fewer new experiences at home to money worries abroad."}, {"n": 10, "q": "Nowadays a few people take their family with them abroad whenever they go on a business trip. What are the advantages and disadvantages for them and for their family?", "pat": "B", "adv": ["peace of mind", "new experiences for relatives"], "dis": ["distraction at work", "social disorientation for children"], "model": "In conclusion, taking relatives on business trips is beneficial in terms of peace of mind and new experiences for relatives, but there are also some drawbacks to consider like distraction at work and social disorientation for children."}];
const DATA={"EX": [{"src": "Living abroad", "q": "Discuss the advantages and disadvantages of living and working in a foreign country.", "pat": "A", "parts": [["In conclusion,", "L"], ["while the main advantages of living and working abroad are better employment opportunities and self-growth,", "G"], ["poor adaptation to a new country and unaffordable cost of living appear to be some drawbacks.", "D"]], "note": "Pattern A: one sentence. “While” + the advantages in a few words, then the disadvantages. Both are the same ideas as the body paragraphs, made short."}, {"src": "Rural migration", "q": "Nowadays in many countries, young people leave rural areas to study or work in cities. What are the benefits and drawbacks?", "pat": "A", "parts": [["In conclusion,", "L"], ["while better quality of life and autonomy are the main advantages of rural migration among young demographics,", "G"], ["drawbacks range from unaffordable cost of living and labor shortage in the countryside.", "D"]], "note": "“Drawbacks range from … and …” is a handy way to list the bad side. Notice how long body ideas become two or three words: “better quality of life”, “autonomy”."}, {"src": "Public transport", "q": "In some countries the government promotes public transport as the primary means of transportation, and discourages private vehicle ownership. What are the advantages and disadvantages of this policy?", "pat": "B", "parts": [["In conclusion,", "L"], ["promoting public transportation use is advantageous in terms of the environment and safety,", "G"], ["but there are also some drawbacks to consider like public dissatisfaction and economic decline.", "D"]], "note": "Pattern B: the first part is a statement (“is advantageous in terms of …”), then “but there are also some drawbacks to consider like …”. It gives both sides and no opinion."}, {"src": "Tourism", "q": "What are the advantages and disadvantages of tourism in the modern world?", "pat": "A", "parts": [["In conclusion,", "L"], ["while the main drawbacks of tourism are a detriment to the environment and an elevated risk of global pandemics,", "D"], ["the positive features range from economic growth to strong cultural ties.", "G"]], "note": "The order can change: this writer put the disadvantages first in the body, so the conclusion follows the same order. “The positive features range from … to …” is another way to list."}, {"src": "Business trips with family", "q": "Nowadays a few people take their family with them abroad whenever they go on a business trip. What are the advantages and disadvantages for them and for their family?", "pat": "A", "parts": [["In conclusion,", "L"], ["while peace of mind and an opportunity for family members to experience new cultures are the potential benefits,", "G"], ["a loss in productivity and social disorganization can be the drawbacks of going on business trips with family.", "D"]], "note": "The two benefits and two drawbacks match the two ideas in each body paragraph. A conclusion sums up; it adds nothing new."}], "G": {"picks": [{"src": "Living abroad", "intro": "Body 1: better jobs, personal growth. Body 2: culture shock, cost of living.", "opts": ["In conclusion, while the main advantages of living and working abroad are better employment opportunities and self-growth, poor adaptation to a new country and unaffordable cost of living appear to be some drawbacks.", "In conclusion, I believe living abroad is a good idea because the advantages outweigh the disadvantages.", "In conclusion, living abroad has many advantages and disadvantages, which I discussed in this essay.", "In conclusion, while people earn more abroad, culture shock is a problem. For example, my uncle in Moscow could not make friends."], "ans": 0, "fb": ["", "This question does not ask for your opinion, and it does not name the real advantages and disadvantages.", "It only says “advantages and disadvantages” and names none. Sum up the real ideas in a few words.", "A conclusion has no examples or personal stories, and the ideas are not the ones from the body paragraphs."]}, {"src": "Public transport", "intro": "Body 1: the environment, safety. Body 2: public dissatisfaction, economic decline.", "opts": ["In conclusion, promoting public transportation use is advantageous in terms of the environment and safety, but there are also some drawbacks to consider like public dissatisfaction and economic decline.", "In conclusion, promoting public transport is good for the environment and safety. Moreover, it will make cities quieter and cheaper.", "In conclusion, public transport is better than cars, so the government should ban private cars.", "In conclusion, the government promotes public transport and discourages private cars, and this has advantages and disadvantages."], "ans": 0, "fb": ["", "Only the good side is covered, and “moreover…” adds a new idea. A conclusion sums up both sides without anything new.", "This is an opinion and a recommendation. Say what the advantages and disadvantages are, nothing more.", "It repeats the question and names no real ideas."]}, {"src": "Tourism", "intro": "Body 1: environmental damage, disease risk. Body 2: economic growth, cultural ties.", "opts": ["In conclusion, while the main drawbacks of tourism are a detriment to the environment and an elevated risk of global pandemics, the positive features range from economic growth to strong cultural ties.", "In conclusion, tourism is a very big industry in the modern world and many people travel every year.", "In conclusion, tourism harms nature and spreads disease, so I think it is more harmful than useful.", "In conclusion, tourism has positive features such as economic growth and strong cultural ties."], "ans": 0, "fb": ["", "This is only background. It does not sum up the two sides.", "It gives an opinion and covers only one side.", "It covers only the good side. Sum up both sides."]}], "w1": {"src": "Living abroad", "q": "Discuss the advantages and disadvantages of living and working in a foreign country.", "pat": "A", "adv": ["better employment opportunities", "self-growth"], "dis": ["poor adaptation to a new country", "unaffordable cost of living"], "model": "In conclusion, while the main advantages of living and working abroad are better employment opportunities and self-growth, poor adaptation to a new country and unaffordable cost of living appear to be some drawbacks."}, "w2": {"src": "Public transport", "q": "In some countries the government promotes public transport as the primary means of transportation, and discourages private vehicle ownership. What are the advantages and disadvantages of this policy?", "pat": "B", "adv": ["the environment", "safety"], "dis": ["public dissatisfaction", "economic decline"], "model": "In conclusion, promoting public transportation use is advantageous in terms of the environment and safety, but there are also some drawbacks to consider like public dissatisfaction and economic decline."}}};
/* ---------- checker */
const LINK=/^\s*(in conclusion|to conclude|to sum up|in summary|all in all|overall|having (considered|discussed|weighed|looked|examined|reviewed))/i;
const UP=/\b(advantages?|benefits?|beneficial|advantageous|upsides?|positives?|pros|merits?|positive features|positive aspects|plus points?)\b/i;
const DOWN=/\b(disadvantages?|disadvantageous|drawbacks?|downsides?|negatives?|cons|demerits?|shortcomings?|challenges|problems|issues|negative features|negative aspects)\b/i;
const CONC=/\b(while|although|though|even though|whereas|whilst)\b/i;
const BUT=/\b(but|yet|however|nevertheless)\b/i;
const OPIN=/\b(i|my|me|we|our)\b|\b(in my (opinion|view|mind)|to my mind|outweigh\w*|for the (better|worse)|positive or negative|on balance|more (good|harm))\b/i;
const NEWEX=/\b(for instance|for example|e\.g\.|case in point|an example|moreover|furthermore|in addition|besides|last (year|week|month)|in my (country|town|city|village|family|school|company)|my (friend|father|mother|brother|sister|uncle|teacher))\b/i;
const W=t=>(t.toLowerCase().match(/[a-z']+/g)||[]);
function run(a,b){let best=0;for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)if(a[i]===b[j]){let k=0;while(i+k<a.length&&j+k<b.length&&a[i+k]===b[j+k])k++;if(k>best)best=k}return best}
const nw=t=>(t.match(/\S+/g)||[]).length;
const stem=s=>[...new Set((s.toLowerCase().match(/[a-z]+/g)||[]).filter(w=>w.length>=5).map(w=>w.slice(0,5)))];
function checkConc(text,tp){
  const w=W(text),n=w.length,ss=text.split(/(?<=[.!?])\s+/).filter(s=>s.trim().length>1);
  const A=tp.pat==="A";
  const both=UP.test(text)&&DOWN.test(text);
  const ci=text.search(CONC),bi=text.search(BUT),ui=text.search(UP),di=text.search(DOWN);
  const pat=A?(ci>=0):(bi>=0&&ui>=0&&di>=0&&ui<di&&(ci<0||ci>bi||true)&&!CONC.test(text.slice(0,Math.max(bi,0))));
  const kwList=tp.kw||stem((tp.adv||[]).concat(tp.dis||[]).join(" "));
  const kwHit=kwList.filter(k=>text.toLowerCase().includes(k)).length;
  const cp=run(w,W(tp.q));
  const c=[
   {ok:LINK.test(text),crit:1,label:"Linker",bad:"Start with a linker: “In conclusion,…”, “To conclude,…” or “To sum up,…”.",good:"You start with a linker."},
   {ok:both,crit:1,label:"Both sides",bad:"Name both sides with words such as advantages / benefits / upsides and disadvantages / drawbacks / downsides.",good:"You name both sides."},
   {ok:pat,crit:1,label:A?"Pattern A":"Pattern B",bad:A?"Pattern A: “In conclusion, while the main advantages of … are [X] and [Y], the disadvantages range from [A] to [B].”":"Pattern B: “In conclusion, … is advantageous in terms of [X] and [Y], but there are also some drawbacks to consider like [A] and [B].” The good side comes first.",good:"The pattern is correct."},
   {ok:kwHit>=3,crit:1,label:"Real ideas",bad:"Sum up the real ideas from your body paragraphs in a few words (see the list). Do not only write “advantages and disadvantages”.",good:"You sum up the real ideas."},
   {ok:!OPIN.test(text),crit:1,label:"No opinion",bad:"This essay has no opinion. Remove “I”, “my”, “outweigh” and “for the better / worse”.",good:"No opinion: correct."},
   {ok:!NEWEX.test(text),crit:1,label:"Nothing new",bad:"Do not give an example or add a new point. Only sum up the ideas of the body paragraphs.",good:"No new ideas."},
   {ok:ss.length>=1&&ss.length<=2,crit:1,label:"1–2 sentences",bad:"A conclusion is short: one sentence, or two at most.",good:ss.length+" sentence"+(ss.length>1?"s":"")+"."},
   {ok:cp<8,crit:1,label:"Own words",bad:"You copied "+cp+" words in a row from the question. Use your own words.",good:"Written in your own words."},
   {ok:n>=22&&n<=65,crit:0,label:"Length",bad:n<22?"A bit short ("+n+" words). Aim for 30–55 words.":"A bit long ("+n+" words). Aim for 30–55 words.",good:n+" words: a good length."},
   {ok:text.indexOf("→")<0,crit:0,label:"Full sentences",bad:"Replace the arrows with full sentences.",good:"Full sentences."}].filter(x=>!(x.ok&&!x.crit&&!x.bad));
  const crit=c.filter(x=>x.crit),okc=crit.filter(x=>x.ok).length,tips=c.filter(x=>!x.crit&&!x.ok).length;
  return {c,v:okc===crit.length&&tips===0?"good":okc>=crit.length-1?"mid":"bad"}}
function checkBody(t,tp){return checkConc(t,tp)}
function fbHTML(r,done){
  const vd={good:done||"Well done!",mid:"Nearly there: add the missing move.",bad:"Not yet. Fix the red points and check again."}[r.v];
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
const legend='<div class="legend"><span><i style="background:#efe6f7"></i>linker</span><span><i style="background:var(--chipN)"></i>good side</span><span><i style="background:var(--chipS)"></i>bad side</span></div>';


/* ---------- steps */
const steps=[];
const CC={L:["p","Linker"],G:["n","Good side"],D:["s","Bad side"]};
const cparts=parts=>'<div class="cp">'+parts.map(p=>'<span class="seg '+CC[p[1]][0]+'" style="display:inline-block;margin:3px 4px 3px 0;padding:6px 10px"><span class="st" style="display:block">'+CC[p[1]][1]+'</span>'+esc(p[0])+'</span>').join("")+'</div>';
const PATS={A:"Pattern A · <b>In conclusion, while the main advantages of …</b> are [X] and [Y], <b>the disadvantages range from</b> [A] <b>to</b> [B].",
 B:"Pattern B · <b>In conclusion,</b> … <b>is advantageous in terms of</b> [X] and [Y], <b>but there are also some drawbacks to consider like</b> [A] and [B]."};
const hintFor=t=>'<b>Plan:</b> '+PATS[t.pat]+'<br>One sentence (30–55 words). No opinion, no examples, no new ideas.';
const EXC=DATA.EX,G=DATA.G;
const ptsBox=t=>'<div class="seg" style="background:var(--card2,#f4f1ea);border-left:5px solid #2f6fd0"><div class="st">Ideas from your body paragraphs</div><div style="margin-top:4px"><span class="seg n" style="display:inline-block;margin:3px 6px 3px 0;padding:6px 10px">Advantages: '+t.adv.map(esc).join(" · ")+'</span><span class="seg s" style="display:inline-block;margin:3px 0;padding:6px 10px">Disadvantages: '+t.dis.map(esc).join(" · ")+'</span></div></div>';
steps.push({label:"1 Learn",html:()=>{
 const e1=EXC[0];
 let h='<div class="sec-title"><span class="n">STEP 1</span><h2>Learn: conclusions for “advantages and disadvantages” essays (no opinion)</h2></div>';
 h+='<div class="card"><h3>1 · What a conclusion does</h3><p class="lead">It is the last paragraph: <b>one sentence</b> (two at most). It sums up the <b>main advantages</b> and the <b>main disadvantages</b> from your body paragraphs, in a few words each. <b>No opinion and nothing new.</b></p>'+legend+'<div class="grp">Real conclusion · '+e1.src+'</div>'+cparts(e1.parts)+'<div class="note">'+esc(e1.note)+'</div></div>';
 const ST4=[["1 · Linker","Tell the reader the essay is ending.","In conclusion, · To conclude, · To sum up,"],
 ["2 · Advantages","Name your two advantages in a few words each.","while the main advantages of … are … · … is advantageous in terms of … · the potential benefits are … · the main upsides to … are …"],
 ["3 · Link","Join the two sides.","… , the disadvantages range from … to … · … , but there are also some drawbacks to consider like …"],
 ["4 · Disadvantages","Name your two disadvantages in a few words each.","… appear to be some drawbacks · … can be considered as their possible downsides · the downsides are … · the negatives might be …"]];
 h+='<div class="card"><h3>2 · Write it in order: four steps</h3><table class="t"><tr><th>Step</th><th>What you do</th><th>Phrases from the samples</th></tr>'+ST4.map(r=>'<tr><td><b>'+r[0]+'</b></td><td>'+r[1]+'</td><td>'+r[2]+'</td></tr>').join("")+'</table></div>';
 h+='<div class="card"><h3>3 · Two patterns from the sample essays</h3><table class="t"><tr><th>Pattern</th><th>From the sample essays</th></tr>'
 +'<tr><td><b>A</b><br>while …, …</td><td><b>In conclusion, while</b> the main upsides to online language translators are their convenience and low cost, the possibility of technical problems and cheating <b>can be considered as</b> their possible downsides.</td></tr>'
 +'<tr><td><b>B</b><br>… , but …</td><td><b>In conclusion,</b> promoting public transportation use <b>is advantageous in terms of</b> the environment and safety, <b>but there are also some drawbacks to consider like</b> public dissatisfaction and economic decline.</td></tr></table><div class="note">Both patterns are one sentence. Choose either one.</div></div>';
 h+='<div class="card"><h3>4 · Make long ideas short</h3><p class="lead">In the body an idea takes four or five sentences. In the conclusion it becomes <b>two or three words</b>.</p><table class="t"><tr><th>In the body paragraph</th><th>In the conclusion</th></tr>'
 +'<tr><td>As employers can retain old workers without much concern over loss of productivity, there will be fewer job prospects available for young demographics.</td><td><b>limited job opportunities for young people</b></td></tr>'
 +'<tr><td>Free access: the only way these companies offer free service is if they are supported by other entities like marketing companies.</td><td><b>free access</b></td></tr>'
 +'<tr><td>Concerns over user privacy: powerful companies might use users’ logs to track individuals.</td><td><b>lack of public trust over user privacy</b></td></tr></table></div>';
 h+='<div class="card"><h3>5 · Do and don’t</h3><table class="t"><tr><th>Do ✓</th><th>Don’t ✗</th></tr><tr><td>Start with a linker.<br>Name the real ideas from your body paragraphs.<br>Cover both sides in one sentence.<br>Keep it to 30–55 words.</td><td>Don’t write “I think” or “the advantages outweigh…”.<br>Don’t add a new idea or an example.<br>Don’t copy the introduction.<br>Don’t write only “it has advantages and disadvantages”.</td></tr></table></div>';
 return h}});
steps.push({label:"2 Examples",html:()=>{
 let h='<div class="sec-title"><span class="n">STEP 2</span><h2>Five real examples</h2></div><p class="lead">Read each conclusion from the sample essays. Every part has a job.</p>'+legend;
 h+=EXC.map((x,i)=>'<div class="card"><h3>Example '+(i+1)+' · '+x.src+'</h3><div class="seg p"><div class="st">Question</div>'+esc(x.q)+'</div><div class="grp">Conclusion · Pattern '+x.pat+'</div>'+cparts(x.parts)+'<div class="note">'+esc(x.note)+'</div></div>').join("");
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
 let h='<div class="card"><div class="lhd"><div class="big">'+t.n+'</div><div><h3>Write a conclusion 🌱</h3><div class="ins" style="margin:0">Sum up the advantages and the disadvantages in one sentence. Earn a ⭐!</div></div></div><div class="seg s" style="margin-bottom:10px"><div class="st">Question</div>'+esc(t.q)+'</div>'
 +ptsBox(t)+'<div style="margin-top:6px;font-size:14px">'+PATS[t.pat]+'</div>'+writeQ("C_"+t.n,tp)+'</div>';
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
