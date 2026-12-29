/* eslint-disable */
// Made by tools/native-pages/ports.mjs from public/practice/task2-lessons/lesson-18.html. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
(function(){
const CH={id:"wt2-l18-conclusion-causes",kicker:"Writing Task 2 · Lesson 18 · Causes and solutions conclusions",title:'How to write a <span style="color:#ffd27a">clear conclusion</span> for causes and solutions essays',
lead:"Learn from your teacher’s own sample essays: sum up the main reasons and the main solutions. Then practise on 10 questions."};
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const KEY="ielts-lab:"+CH.id;
let ST={step:0,unit:{},ok:{},saved:{}};
try{const r=localStorage.getItem(KEY);if(r)ST=Object.assign(ST,JSON.parse(r))}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}
if(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.setAttribute("data-theme","dark");

/* ---------- content */
const TOPICS=[{"n": 1, "q": "In many countries, people do not do enough to recycle their used materials (glass, paper, and metal). What do you think are the reasons for this? What do you think can be done to solve this problem?", "pat": "A", "rea": ["a lack of awareness", "absence of recycling facilities"], "sol": ["school programs", "recycling centers"], "model": "In conclusion, while a lack of awareness and the absence of recycling facilities explain why people recycle so little, solutions range from school programs to rewarding businesses that build recycling centers."}, {"n": 2, "q": "Many parents complain about violence promoted to their children through video games, TV programs and other media. Why is it happening? What can be the solution for it?", "pat": "B", "rea": ["graphic images", "profit motive"], "sol": ["parental supervision", "technology filters"], "model": "In conclusion, the spread of violent content is mostly due to children’s fascination with graphic images and the profit motive of producers. In response, parents and governments should supervise children’s screen time and require filters on violent content."}, {"n": 3, "q": "Many young people today will never be able to afford to buy a house. What has led to this situation? What can be done to remedy it?", "pat": "A", "rea": ["rising prices", "rural migration"], "sol": ["cheap loans", "saving habits"], "model": "In conclusion, while rising prices and rural migration are the main causes of unaffordable housing, solutions include cheap state-backed loans and more saving by young people."}, {"n": 4, "q": "Art is considered an essential part of all cultures throughout the world. However, these days fewer and fewer people appreciate art and turn their focus to science, technology and business. Why do you think that is? What could be done to encourage more people to take interest in the arts?", "pat": "B", "rea": ["spread of technology", "practical mindset"], "sol": ["art with technology", "more art classes"], "model": "In conclusion, the decline of the arts is mostly due to the spread of technology and a practical mindset fostered by schools. To reverse this, art should be combined with technology and taught in more school classes."}, {"n": 5, "q": "Experts say older people were happier and healthier in the past because they did more exercise and spent more time with family and friends, whereas many now suffer from loneliness and health problems. What are the causes of this and what are some solutions?", "pat": "A", "rea": ["family breakdown", "technology"], "sol": ["family values", "health facilities"], "model": "In conclusion, while family breakdown and technology-driven inactivity explain why older people are less happy and healthy, solutions include reviving family values and improving access to sports and health facilities."}, {"n": 6, "q": "Nowadays most people are not as fit and active as they were in the past. What are the main causes of this situation? Suggest some possible solutions.", "pat": "B", "rea": ["processed food", "indoor entertainment"], "sol": ["awareness campaigns", "outdoor events"], "model": "In conclusion, processed food and indoor entertainment are the main causes of declining fitness. To tackle this, people should be warned about processed food, and outdoor sporting events should be encouraged."}, {"n": 7, "q": "Some people believe that nowadays too much money is being spent on weddings and birthdays. Why do you think it is happening? What can be done to improve the situation?", "pat": "A", "rea": ["wealth statement", "better economy"], "sol": ["guest limits", "social campaigns"], "model": "In conclusion, while the wish to display wealth and a stronger economy underlie lavish spending on celebrations, solutions range from limits on guest numbers to social campaigns promoting thrift."}, {"n": 8, "q": "Poor attendance among school children is growing in many countries. What are the causes? Suggest some solutions.", "pat": "B", "rea": ["boring lessons", "personal and health problems"], "sol": ["engaging lessons", "counseling and support"], "model": "In conclusion, poor attendance is mostly due to boring lessons and personal or health problems. In response, schools should make lessons more engaging and offer counseling and academic support."}, {"n": 9, "q": "Nowadays people waste a lot of food that was bought from shops and restaurants. Why do you think people waste food? What can be done to reduce the amount of food they throw away?", "pat": "A", "rea": ["abundance of food", "impulsive buying"], "sol": ["awareness campaigns", "food advertising"], "model": "In conclusion, while the abundance of cheap food and impulsive buying are the main reasons for food waste, solutions include awareness campaigns and restrictions on food advertising."}, {"n": 10, "q": "Many university students regularly miss lectures and classes. What are the causes of this? What can be done to solve this problem?", "pat": "B", "rea": ["dull classes", "academic pressure"], "sol": ["engaging classes", "student support"], "model": "In conclusion, student absenteeism is mostly due to dull classes and academic pressure. To counter this, universities should make classes more engaging and offer counseling and extra academic help."}];
const DATA={"EX": [{"src": "Recycling", "q": "In many countries, people do not do enough to recycle their used materials. What do you think are the reasons for this? What do you think can be done to solve this problem?", "pat": "A", "parts": [["In conclusion,", "L"], ["while lack of individual responsibility and recycling systems explain why most people choose not to recycle,", "R"], ["solutions vary from school programs to subsidizing businesses which take an active interest in the issue.", "S"]], "note": "Pattern A: one sentence. “While” + the reasons in a few words, then “solutions vary from … to …”. The ideas are the same as in the body paragraphs, made short."}, {"src": "City life", "q": "In some countries the quality of life in larger cities is declining. Why do you think this is happening? What measures can be taken to stop it?", "pat": "A", "parts": [["In conclusion,", "L"], ["while the major causes of falling trends in life quality in metropolis cities are overcrowding and environmental damage,", "R"], ["solutions range from incentivizing people to live in the countryside to transportation and waste management reforms.", "S"]], "note": "“Solutions range from … to …” is a handy way to list two solutions. Long body ideas become short: “overcrowding”, “environmental damage”."}, {"src": "Fitness", "q": "Nowadays most people are not as fit and active as they were in the past. What are the main causes of this situation? Suggest some possible solutions.", "pat": "A", "parts": [["In conclusion,", "L"], ["while comfortable life enabled by modern privileges and absence of outdoor facilities are two major culprits for poor fitness among people,", "R"], ["solutions range from encouraging people to be less dependent on conveniences to facilitating places where people can be active with support from local authorities.", "S"]], "note": "Another word for reasons: “culprits”. The solution part can be longer if the idea needs it, but it is still one sentence."}, {"src": "Graduates’ skills", "q": "Some businesses observe that new employees who just graduated from a college or university seem to lack the interpersonal skills needed for communication with their colleagues. What could be the reason for this? What solutions can help address this problem?", "pat": "B", "parts": [["In conclusion,", "L"], ["the issue of young workers with poor interpersonal skills is mostly due to the failure of colleges.", "R"], ["In response, colleges and employers should facilitate more chances for social interactions in forms of practical work sessions, group projects, and social gatherings in the workplace.", "S"]], "note": "Pattern B: two sentences. First the reasons (“is mostly due to …”), then the solutions (“In response, … should …”)."}, {"src": "Changing jobs", "q": "Nowadays employment options are changing and employees cannot rely on having the same job and working conditions throughout their life. What are some possible causes? Suggest some ways to plan for the future under these circumstances.", "pat": "B", "parts": [["In conclusion,", "L"], ["improvements in technology and rising global instability are two key drivers behind the changing economics of the job market.", "R"], ["To counter these, employees should consider building several income streams and financial skills.", "S"]], "note": "Pattern B again, with “two key drivers behind” for the reasons and “To counter these, … should consider …” for the solutions."}], "G": {"picks": [{"src": "Food waste", "intro": "Body 1: abundance of food, impulsive buying. Body 2: awareness campaigns, limits on food advertising.", "opts": ["In conclusion, while the main causes of food wastage are the instant availability of food and impulsive spending habits triggered by food commercials, this problem can be alleviated with the help of social media campaigns cautioning against the dangers of wasting food and by a partial ban on food advertising.", "In conclusion, food waste is a big problem in the world and many people throw away food every day.", "In conclusion, people waste food because it is cheap, and I think the government should ban expensive restaurants.", "In conclusion, food waste has several causes. It also has several solutions."], "ans": 0, "fb": ["", "This is only background. It does not sum up the reasons and the solutions.", "It gives an opinion and adds a new idea. Sum up the ideas from your body paragraphs.", "The reasons and the solutions are not named. Use the real ideas in a few words."]}, {"src": "City life", "intro": "Body 1: overcrowding, environmental damage. Body 2: developing the countryside, transport and waste reforms.", "opts": ["In conclusion, while the major causes of falling trends in life quality in metropolis cities are overcrowding and environmental damage, solutions range from incentivizing people to live in the countryside to transportation and waste management reforms.", "In conclusion, the quality of life in larger cities is declining, and we should find out why this is happening and what can be done.", "In conclusion, overcrowding and environmental damage are the main causes. For example, in Hong Kong many people live in tiny flats.", "In conclusion, while cities are very important, the major causes of their decline are overcrowding and environmental damage."], "ans": 0, "fb": ["", "This only repeats the question. Name the real reasons and solutions.", "The solutions are missing, and an example does not belong in a conclusion.", "Only the reasons are named. The solutions are missing."]}, {"src": "Graduates’ skills", "intro": "Body 1: failure of colleges (weak practical training). Body 2: practical sessions, group projects, workplace social events.", "opts": ["In conclusion, the issue of young workers with poor interpersonal skills is mostly due to the failure of colleges. In response, colleges and employers should facilitate more chances for social interactions in forms of practical work sessions, group projects, and social gatherings in the workplace.", "In conclusion, I strongly believe that colleges are to blame, and employers should hire only experienced people.", "In conclusion, colleges and employers should organize group projects and social events.", "In conclusion, there are several reasons why young workers lack interpersonal skills and many ways to solve this problem."], "ans": 0, "fb": ["", "It gives an opinion and a new idea. Sum up the ideas from your body paragraphs.", "Only the solutions are named. Sum up the reasons first.", "The reasons and solutions are not named. Use the real ideas in a few words."]}], "w1": {"src": "Graduates’ skills", "q": "Some businesses observe that new employees who just graduated from a college or university seem to lack the interpersonal skills needed for communication with their colleagues. What could be the reason for this? What solutions can help address this problem?", "pat": "B", "rea": ["weak practical training", "exam-based assessment"], "sol": ["practical sessions and group projects", "workplace social events"], "model": "In conclusion, poor interpersonal skills among graduates are mostly due to weak practical training and exam-based assessment. In response, colleges and employers should offer practical sessions, group projects and workplace social events."}, "w2": {"src": "City life", "q": "In some countries the quality of life in larger cities is declining. Why do you think this is happening? What measures can be taken to stop it?", "pat": "A", "rea": ["overcrowding", "environmental damage"], "sol": ["developing the countryside", "clean transport and waste systems"], "model": "In conclusion, while overcrowding and environmental damage are the major causes of falling living standards in cities, solutions range from developing the countryside to cleaner transport and waste systems."}}};
/* ---------- checker */
const LINK=/^\s*(in conclusion|to conclude|to sum up|in summary|all in all|overall|having (considered|discussed|weighed|looked|examined|reviewed))/i;
const REAS=/\b(causes?|reasons?|culprits?|drivers?|due to|result of|explain\w*|underlie|underlying|behind|stems?|blame|responsible)\b/i;
const SOLN=/\b(solutions?|measures?|steps?|should|counter|alleviat\w+|tackl\w+|address\w*|combat\w*|curb\w*|remed\w+|reverse)\b/i;
const ACT=/\b(should|must|could|need|can)\b/i;
const CONC=/\b(while|although|though|whereas|whilst)\b/i;
const OPIN=/\b(i|my|me|we|our)\b|\b(in my (opinion|view|mind)|to my mind)\b/i;
const NEWEX=/\b(for instance|for example|e\.g\.|case in point|an example|moreover|furthermore|in addition|besides|last (year|week|month)|in my (country|town|city|village|family|school|company)|my (friend|father|mother|brother|sister|uncle|teacher))\b/i;
const W=t=>(t.toLowerCase().match(/[a-z']+/g)||[]);const nw=t=>(t.match(/\S+/g)||[]).length;
function run(a,b){let best=0;for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)if(a[i]===b[j]){let k=0;while(i+k<a.length&&j+k<b.length&&a[i+k]===b[j+k])k++;if(k>best)best=k}return best}
const stem=s=>[...new Set((s.toLowerCase().match(/[a-z]+/g)||[]).filter(w=>w.length>=5).map(w=>w.slice(0,5)))];
function checkConc(text,tp){
  const w=W(text),n=w.length,ss=text.split(/(?<=[.!?])\s+/).filter(s=>s.trim().length>1);
  const A=tp.pat==="A";
  const ri=text.search(REAS),si=text.search(SOLN);
  const pat=A?(ss.length===1&&CONC.test(text)&&ri>=0&&si>ri)
            :(ss.length===2&&REAS.test(ss[0])&&!SOLN.test(ss[0])&&SOLN.test(ss[1])&&ACT.test(ss[1]));
  const kwList=tp.kw||stem((tp.rea||[]).concat(tp.sol||[]).join(" "));
  const kwHit=kwList.filter(k=>text.toLowerCase().includes(k)).length;
  const cp=run(w,W(tp.q));
  const c=[
   {ok:LINK.test(text),crit:1,label:"Linker",bad:"Start with a linker: “In conclusion,…”, “To conclude,…” or “To sum up,…”.",good:"You start with a linker."},
   {ok:REAS.test(text),crit:1,label:"Reasons",bad:"Sum up the reasons with words such as “the main causes are…”, “is mostly due to…”, “explain why…”.",good:"You sum up the reasons."},
   {ok:SOLN.test(text),crit:1,label:"Solutions",bad:"Sum up the solutions: “solutions range from … to …”, “solutions include …”, “In response, … should …”.",good:"You sum up the solutions."},
   {ok:pat,crit:1,label:A?"Pattern A":"Pattern B",bad:A?"Pattern A is ONE sentence: “In conclusion, while the main causes of … are [X] and [Y], solutions range from [A] to [B].” Reasons first, solutions second.":"Pattern B is TWO sentences: first the reasons (“… is mostly due to [X] and [Y].”), then the solutions (“In response, … should [A] and [B].”).",good:"The pattern is correct."},
   {ok:kwHit>=3,crit:1,label:"Real ideas",bad:"Sum up the real ideas from your body paragraphs in a few words (see the list). Do not only write “reasons and solutions”.",good:"You sum up the real ideas."},
   {ok:!OPIN.test(text),crit:1,label:"No opinion",bad:"This essay has no opinion. Remove “I”, “my”, “we” and “in my view”.",good:"No opinion: correct."},
   {ok:!NEWEX.test(text),crit:1,label:"Nothing new",bad:"Do not give an example or add a new point. Only sum up the ideas of the body paragraphs.",good:"No new ideas."},
   {ok:cp<8,crit:1,label:"Own words",bad:"You copied "+cp+" words in a row from the question. Use your own words.",good:"Written in your own words."},
   {ok:n>=22&&n<=70,crit:0,label:"Length",bad:n<22?"A bit short ("+n+" words). Aim for 30–60 words.":"A bit long ("+n+" words). Aim for 30–60 words.",good:n+" words: a good length."},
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
const legend='<div class="legend"><span><i style="background:#efe6f7"></i>linker</span><span><i style="background:var(--chipS)"></i>reasons</span><span><i style="background:var(--chipN)"></i>solutions</span></div>';


/* ---------- steps */
const steps=[];
const CC={L:["p","Linker"],R:["s","Reasons"],S:["n","Solutions"]};
const cparts=parts=>'<div class="cp">'+parts.map(p=>'<span class="seg '+CC[p[1]][0]+'" style="display:inline-block;margin:3px 4px 3px 0;padding:6px 10px"><span class="st" style="display:block">'+CC[p[1]][1]+'</span>'+esc(p[0])+'</span>').join("")+'</div>';
const PATS={A:"Pattern A (one sentence) · <b>In conclusion, while the main causes of …</b> are [X] and [Y], <b>solutions range from</b> [A] <b>to</b> [B].",
 B:"Pattern B (two sentences) · <b>In conclusion,</b> … <b>is mostly due to</b> [X] and [Y]. <b>In response,</b> … <b>should</b> [A] and [B]."};
const hintFor=t=>'<b>Plan:</b> '+PATS[t.pat]+'<br>30–60 words. No opinion, no examples, no new ideas.';
const EXC=DATA.EX,G=DATA.G;
const ptsBox=t=>'<div class="seg" style="background:var(--card2,#f4f1ea);border-left:5px solid #2f6fd0"><div class="st">Ideas from your body paragraphs</div><div style="margin-top:4px"><span class="seg s" style="display:inline-block;margin:3px 6px 3px 0;padding:6px 10px">Reasons: '+t.rea.map(esc).join(" · ")+'</span><span class="seg n" style="display:inline-block;margin:3px 0;padding:6px 10px">Solutions: '+t.sol.map(esc).join(" · ")+'</span></div></div>';
steps.push({label:"1 Learn",html:()=>{
 const e1=EXC[1];
 let h='<div class="sec-title"><span class="n">STEP 1</span><h2>Learn: conclusions for “causes and solutions” essays</h2></div>';
 h+='<div class="card"><h3>1 · What a conclusion does</h3><p class="lead">It is the last paragraph: <b>one or two sentences</b>. It sums up the <b>main reasons</b> and the <b>main solutions</b> from your body paragraphs, in a few words each, in the same order: reasons first, solutions second. <b>No opinion and nothing new.</b></p>'+legend+'<div class="grp">Real conclusion · '+e1.src+'</div>'+cparts(e1.parts)+'<div class="note">'+esc(e1.note)+'</div></div>';
 const ST4=[["1 · Linker","Tell the reader the essay is ending.","In conclusion, · To conclude, · To sum up,"],
 ["2 · Reasons","Name your two reasons in a few words each.","while the major causes of … are … · … is mostly due to … · … explain why … · … are two key drivers behind … · … are two major culprits for …"],
 ["3 · Link","Move to the solutions.","…, solutions range from … to … · …, solutions include … · …, solutions vary from … to … · In response, … should … · To counter these, … should consider …"],
 ["4 · Solutions","Name your two solutions in a few words each.","from school programs to subsidizing businesses · incentivizing people to live in the countryside · building several income streams and financial skills"]];
 h+='<div class="card"><h3>2 · Write it in order: four steps</h3><table class="t"><tr><th>Step</th><th>What you do</th><th>Phrases from the samples</th></tr>'+ST4.map(r=>'<tr><td><b>'+r[0]+'</b></td><td>'+r[1]+'</td><td>'+r[2]+'</td></tr>').join("")+'</table></div>';
 h+='<div class="card"><h3>3 · Two patterns from the sample essays</h3><table class="t"><tr><th>Pattern</th><th>From the sample essays</th></tr>'
 +'<tr><td><b>A</b><br>one sentence with “while”</td><td><b>In conclusion, while</b> the major causes of falling trends in life quality in metropolis cities are overcrowding and environmental damage, <b>solutions range from</b> incentivizing people to live in the countryside <b>to</b> transportation and waste management reforms.</td></tr>'
 +'<tr><td><b>B</b><br>two sentences</td><td><b>In conclusion,</b> the issue of young workers with poor interpersonal skills <b>is mostly due to</b> the failure of colleges. <b>In response,</b> colleges and employers <b>should</b> facilitate more chances for social interactions in forms of practical work sessions, group projects, and social gatherings in the workplace.</td></tr></table><div class="note">Choose either pattern. Both put the reasons first and the solutions second.</div></div>';
 h+='<div class="card"><h3>4 · Make long ideas short</h3><p class="lead">In the body an idea takes four or five sentences. In the conclusion it becomes <b>a few words</b>.</p><table class="t"><tr><th>In the body paragraph</th><th>In the conclusion</th></tr>'
 +'<tr><td>More and more people migrate to megacities … in pursuit of better job prospects and living conditions.</td><td><b>overcrowding</b></td></tr>'
 +'<tr><td>Large cities these days are plagued with growing environmental problems such as many forms of pollution and waste.</td><td><b>environmental damage</b></td></tr>'
 +'<tr><td>Encouraging people to move to the countryside … through the creation of more affordable facilities … as well as offering well-paid jobs.</td><td><b>incentivizing people to live in the countryside</b></td></tr>'
 +'<tr><td>The introduction of clean transportation such as electric vehicles in cities, combined with more efficient water and waste treatment systems …</td><td><b>transportation and waste management reforms</b></td></tr></table></div>';
 h+='<div class="card"><h3>5 · Do and don’t</h3><table class="t"><tr><th>Do ✓</th><th>Don’t ✗</th></tr><tr><td>Start with a linker.<br>Name the real reasons and solutions from your body paragraphs.<br>Reasons first, solutions second.<br>Keep it to 30–60 words.</td><td>Don’t write “I think” or “in my view”.<br>Don’t add a new idea or an example.<br>Don’t copy the introduction.<br>Don’t write only “there are reasons and solutions”.</td></tr></table></div>';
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
  h+='<div class="card"><h3>Part B'+(i+1)+' · Write a conclusion ('+w.src+')</h3><div class="seg s"><div class="st">Question</div>'+esc(w.q)+'</div>'+ptsBox(w)+'<div style="margin-top:6px;font-size:14px">'+PATS[w.pat]+'</div>'+writeQ("GW"+(i+1),tp)+'</div>';});
 return h}});
steps.push({label:"4 Practice tests",subnav:true,units:TOPICS.map(t=>({label:"Topic "+t.n,html:()=>{
 const tp=Object.assign({},t,{hint:hintFor(t)});
 let h='<div class="card"><div class="lhd"><div class="big">'+t.n+'</div><div><h3>Write a conclusion 🌱</h3><div class="ins" style="margin:0">Sum up the reasons and the solutions. Earn a ⭐!</div></div></div><div class="seg s" style="margin-bottom:10px"><div class="st">Question</div>'+esc(t.q)+'</div>'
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
