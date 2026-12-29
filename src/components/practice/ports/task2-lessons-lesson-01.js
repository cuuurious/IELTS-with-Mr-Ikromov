/* eslint-disable */
// Made by tools/native-pages/ports.mjs from public/practice/task2-lessons/lesson-01.html. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
(function(){
const CH={id:"wt2-l01",kicker:"Writing Task 2 · Lesson 1",title:'Essay types and the <span style="color:#ffd27a">discussion introduction</span>',
lead:"Part 1: essay types. Part 2: plan a discussion essay (ideas + structure), then use one formula to write the introduction for any discussion topic."};
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const KEY="ielts-lab:"+CH.id;
let ST={step:0,unit:{},ok:{},saved:{}};
try{const r=localStorage.getItem(KEY);if(r)ST=Object.assign(ST,JSON.parse(r))}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}
if(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.setAttribute("data-theme","dark");

/* ---------- content */
const TYPES=["Opinion","Discussion","Advantages / Disadvantages","Problem / Solution","Two-part question"];
const TYPEROWS=[
["Opinion","“To what extent do you agree or disagree?”","Give <b>one clear position</b> and defend it.","Intro + 2 body paragraphs + conclusion"],
["Discussion","“Discuss both views and give your opinion.”","Explain <b>both views</b>, then <b>give your own opinion</b>.","Intro + view 1 + view 2 + conclusion"],
["Advantages / Disadvantages","“What are the advantages and disadvantages…?” / “Do the advantages outweigh the disadvantages?”","Discuss <b>both sides</b>; if “outweigh”, say which is stronger.","Intro + advantages + disadvantages + conclusion"],
["Problem / Solution","“What problems does this cause? What can be done?”","Explain <b>problems or causes</b>, then <b>solutions</b>.","Intro + problems + solutions + conclusion"],
["Two-part question","Two direct questions: “Why is this happening? Is it positive or negative?”","<b>Answer both questions</b>, one per body paragraph.","Intro + answer 1 + answer 2 + conclusion"]];
const TYPEQ=[
["“To what extent do you agree or disagree with this statement?”",0,"“Agree or disagree” asks for one clear position."],
["“Some people think … Others believe … Discuss both views and give your opinion.”",1,"Two views plus “give your opinion” = Discussion."],
["“What are the advantages and disadvantages of this trend?”",2,"Both words are in the question."],
["“Do you think the advantages outweigh the disadvantages?”",2,"Still advantages / disadvantages, but you must say which side is stronger."],
["“What problems does this cause and what can be done to solve them?”",3,"Problems first, then solutions."],
["“Why do people choose to live abroad? Is this a positive or negative development?”",4,"Two direct questions: answer both."],
["“Some people think money is the best gift. Others disagree. What is your opinion?”",1,"Two views are given and you are asked for your opinion: a Discussion essay."],
["“Do you agree or disagree?”",0,"One position, defended throughout."]];
const PLAN=[["Introduction","Debate sentence + your position."],["Body 1","The view you support less: 2 reasons + example."],["Body 2","Your own view: 2 reasons + example."],["Conclusion","Sum up the debate + repeat your position."]];
const PLANQ=[
["Gives two reasons for the view you support less",1],
["Gives two reasons and an example for your own view",2],
["Opens with “There is a debate over…”",0],
["Sums up the debate and repeats your position",3],
["Starts with “Admittedly,…” or “To start, some argue that…”",1],
["Starts with “I, however, share the view that…”",2]];
const REASONS=["money","health","safety","time","skills","society","environment","technology"];
const OPS=[
["A · Just answer","In my opinion, cars still remain the most effective way to travel around cities.","Short and clear. Good when time is tight."],
["B · Answer + reason","In my opinion, cars still remain the most effective way to travel around cities as they are safer and offer comfort.","Adds the reason you will develop in Body 2."],
["C · Concession + reason","In my opinion, while bicycles have some benefits, cars still remain the most effective way to travel around cities as they are safer and offer comfort.","The most natural: admits the other side, then takes a stand."]];
const KINDS=[
["1 · Clear side","You have <b>two strong reasons</b> for one view and the other view is weaker. The safest choice.","I tend to agree with the latter view. · I personally share the former view.","International sports · Gym · Handwriting","Body 2 is your strongest paragraph."],
["2 · Clear side + concession","The other view has <b>real merit</b>, but you still prefer yours. Sounds fair and clear: a good default.","Though / While / Even though there is some truth to the former view, I strongly agree with the latter.","Teachers and courses · Children leaving home · International news","Body 1 shows the merit, Body 2 shows why you still prefer your side."],
["3 · Clear side + reason","You want to <b>preview your main reason</b> in the introduction.","In my view, … , for we cannot dismiss …  · I support …, as …","Sugar tax · Cooking at school","The reason becomes the topic of Body 2."],
["4 · Balanced","<b>Both</b> factors are truly needed and you can treat them <b>equally</b>.","To my mind, both factors have an equal say in … · Both are equally important, for one cannot exist without the other.","Teamwork and leadership · Teachers and students · Emotional and physical health","Both bodies are equally strong. Weaker if the reasons are thin."],
["5 · It depends","The answer is <b>different for different people or situations</b>.","In my mind, whether … or … depends largely on the circumstances.","Lifetime job · Teenagers and rules","Body 1 and Body 2 show the situations when each view works."],
["6 · New position","<b>Neither</b> view solves the problem; you propose a third idea. Risky: use only with clear reasons.","I am in favor of targeting all these aspects in equal measure. · It is time we abandoned … and embraced …","Public transport · Starting school","Both bodies explain why each view alone is not enough."]];
const OPQ=[
["You have two strong reasons for one side; the other side is weak.",0],
["The other side has real merit, but you still prefer yours.",1],
["You want to preview your main reason in the introduction.",2],
["Both factors are truly needed and you will treat them equally.",3],
["The answer is different for different people or situations.",4],
["You think neither view solves the problem and have another idea.",5]];
const QUICK=[
["I tend to agree with the latter view.","Your side = the second view. Short and common in our sample essays."],
["Though there is some truth to the former view, I strongly agree with the latter.","Concession + position."],
["To my mind, both factors are equally important.","Balanced. Only if your essay really treats both sides equally."]];
const WHS=[
["whether","Is it true / should it happen? A <b>yes–no</b> question: ban or not, good or bad, still needed or not.","whether violent films and computer games should be banned (T44)","Safest choice: it fits almost any “should we…?” or “is it…?” question."],
["who","<b>Responsibility</b>: who pays, who is punished, who should act.","who should be responsible for people’s diet (T41)","The two groups name different people or groups."],
["when","<b>Time or age</b>: the best age, stage or moment.","when children should start school (T42)","The groups disagree about early / late."],
["how","<b>The way</b> something is done, or <b>how much / how useful</b>.","how minor offenders should be punished (T59)","The groups suggest different methods."],
["which","<b>Choosing one</b> from named options.","which is better for a country’s culture, foreign or local films (T50)","The groups pick different options (cars or bicycles)."],
["what","A <b>factor, reason or purpose</b>: what matters most, what makes something happen.","what matters most for success in life (T51)","The groups name different factors."],
["where","A <b>place or direction</b>: where money or effort should go.","where sports funding should go (T49)","The groups want the money spent in different places."]];
const WHSETS=[
["Practice 1",[
["T41 · Some say individuals should take care of their own diet, others say governments should make sure citizens eat healthily.",1,"They name different people responsible: “who”."],
["T42 · Some say children should start school very early, others say they should wait until they are older.",2,"Early or late: “when”."],
["T46 · Some say children who commit crimes should be punished, others say their parents should be.",1,"Children or parents: “who”."],
["T49 · Some say sports money should go to facilities for top athletes, others say to facilities for ordinary people.",6,"Where the money goes: “where”."]]],
["Practice 2",[
["T44 · Some say violent films and games should be banned, others say they are harmless relaxation.",0,"Ban or not: “whether”."],
["T50 · Some say importing foreign films is good for a country’s culture, others say local films are better.",4,"Foreign or local: “which”."],
["T51 · Some say hard work and determination bring success, others say other factors matter more.",5,"Different factors: “what”."],
["T59 · Some say all lawbreakers should go to prison, others say minor offenders should do community service.",3,"Different ways to punish: “how”."]]],
["Practice 3",[
["T52 · Some say governments should ban dangerous sports, others say people should be free to choose.",0,"Ban or not: “whether”."],
["T54 · Some say education should prepare people to benefit society, others say it should help personal ambitions.",5,"Different purposes: “what”."],
["T57 · Some say the government should support artists, others say that is a waste of money.",0,"Support or not: “whether”."],
["T58 · Some say a university degree is best for a good job, others say skills and experience are.",4,"Degree or skills: “which”."]]]];
const WHOPT=["whether","who","when","how","which","what","where"];


const EXAMPLES=[
{src:"Children leaving home",prompt:"Some people encourage young children to leave their parents’ house as soon as they become adults while others say children should stay at their parents’ house as long as possible. Discuss both views and give your opinion.",
 parts:[["s","1 · Debate sentence","There is a debate over when young people should leave the family home, with some suggesting they should move out as soon as they become adults and others saying they should stay with their parents for as long as possible."],["n","2 · Opinion (C)","While there are clear upsides to children continuing to live with their parents past 18, I am in favor of encouraging them to leave their parents’ house."]],
 orig:"People are divided as to whether children should move out on their own once they reach the age of adulthood, with some suggesting they should stay with their parents. While there are clear upsides to children continuing to live with their parents past 18, I am in favor of encouraging them to leave their parents’ house.",
 notes:["<b>when</b> is the wh-word: the debate is about the age.","Both views are kept in the same order as the question.","The opinion admits an upside of the other side first (concession)."],
 q:["Which wh-word fits “leave home early or late”?",["which","who","when","how"],2,"The debate is about timing, so “when”."]},
{src:"International sports",prompt:"Some people think that international competitive sports such as football bring conflict between people of different age groups and nationalities. Others think the sport is helping reach understanding between people and nations. Discuss both views and give your opinion.",
 parts:[["s","1 · Debate sentence","There is a debate over whether international competitive sports create conflict or understanding among nations, with some saying they cause tension between nationalities and age groups and others arguing that they foster intercultural understanding."],["n","2 · Opinion (quick)","I tend to agree with the latter view."]],
 orig:"While some reckon international competitive sports can be a source of tension among different nations as well as young and old people, others maintain they can foster intercultural understanding. I tend to agree with the latter view.",
 notes:["<b>whether … or …</b> puts both views inside the debate subject.","“Create conflict” and “foster understanding” paraphrase the question.","“The latter view” = the second view."],
 q:["What does “the latter view” mean here?",["Sport brings conflict","Sport brings understanding"],1,"“The latter” is the second view: sport fosters understanding."]},
{src:"Teamwork and leadership",prompt:"Some people think that good teamwork makes a company successful, others think that good leadership is the reason behind the success of a company. Discuss both sides and give your opinion.",
 parts:[["s","1 · Debate sentence","There is a debate over what makes a company successful, with some saying good teamwork is the key and others arguing that outstanding leadership is."],["n","2 · Opinion (balanced)","To my mind, both factors have an equal say in the success of a company."]],
 orig:"The question of what drives a company successful is intriguing to employees and employers alike. While some attribute it to good collaboration among the workers of an organization, others ascribe it to having an outstanding leader. To my mind, both factors have an equal say in the success of a company.",
 notes:["<b>what</b> works when the debate is about a factor or reason.","Because the opinion is balanced, the body paragraphs must give both sides equal space.","The teacher’s original has a hook sentence first; the formula needs none."],
 q:["Which wh-word fits “what makes a company successful”?",["what","who","whether"],0,"The debate is about which factor matters: “what”."]},
{src:"Sugar tax",prompt:"Governments in many countries have recently introduced special taxes on foods and beverages with high levels of sugar. Some think these taxes are a good idea while others disagree. Discuss both views and give your opinion.",
 parts:[["s","1 · Debate sentence","There is a debate over whether sugary foods and drinks should be taxed, with some saying such taxes are a good idea and others arguing that they are not."],["n","2 · Opinion (B)","In my view, some amount of taxing should be exercised towards sugary products, for we cannot dismiss the scientific evidence on the implications of excessive sugar consumption."]],
 orig:"Food items high in sugar have long been linked to a range of health problems like diabetes and obesity, thus some governments have imposed taxes on these foods. Some people, however, do not entirely support this measure while others argue that taxing sugar-rich products is effective. In my view, some amount of taxing should be exercised towards sugary products, for we cannot dismiss the scientific evidence on the implications of excessive sugar consumption.",
 notes:["<b>whether</b> works for any “good idea or not?” question.","The question’s long background sentence is not repeated: the debate sentence covers it.","The opinion ends with <b>for</b> + a reason, which prepares Body 2."],
 q:["Which opinion level is used?",["A · just answer","B · answer + reason","C · concession + reason"],1,"The writer gives a stand and a reason (“for we cannot dismiss…”), with no concession."]},
{src:"Handwriting",prompt:"Because of modern technology, some people believe that it is no longer necessary for people to learn handwriting skills, but others believe that handwriting is still an important skill. Discuss both views and give your opinion.",
 parts:[["s","1 · Debate sentence","There is a debate over whether handwriting is still an essential skill in today’s technological world, with some saying it is becoming obsolete and others arguing that it is still relevant."],["n","2 · Opinion (B)","I share the view that it is here to stay."]],
 orig:"People fall into two camps as to whether handwriting is an essential skill in today’s technological world. While there are reasons to believe that handwriting is somewhat obsolete, I share the view that it is here to stay.",
 notes:["The debate sentence keeps the question’s main idea: technology and handwriting.","“Obsolete” and “still relevant” are synonyms for “no longer necessary” and “still important”.","One short opinion sentence is enough."],
 q:["Which wh-word fits “handwriting is still necessary or not”?",["whether","who","how"],0,"A yes / no debate uses “whether”."]}];
const TOPICS=[{"n": 1, "tn": 41, "prompt": "Some people believe that it is the responsibility of individuals to take care of their own health and diet. Others, however, believe that governments should ensure that their citizens have a healthy diet. Discuss both views and give your opinion.", "hint": "Wh-word to try: “who”. Subject of the debate: who is responsible for diet. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over who should be responsible for people's diet, with some saying individuals should look after their own well-being and others arguing that governments should make sure citizens eat healthily. While the former view has some merit, I tend to agree with the latter."], "wh": "who", "kw": ["citiz", "ensur", "gover", "healt", "howev", "indiv", "respo"]}, {"n": 2, "tn": 42, "prompt": "Some people believe that children should start school at a very early age, while others think they should not go to school until they are older. Discuss both views and give your own opinion.", "hint": "Wh-word to try: “when”. Subject of the debate: the best age to start school. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over when children should start school, with some saying they should begin at a very early age and others arguing that they should wait until they are older. While the former view has some merit, I tend to agree with the latter."], "wh": "when", "kw": ["child", "early", "older", "schoo", "start", "until"]}, {"n": 3, "tn": 44, "prompt": "Films and computer games containing violence are popular. Some people believe that they negatively affect society and should be banned, while others consider them harmless forms of relaxation. Discuss both views and give your opinion.", "hint": "Wh-word to try: “whether”. Subject of the debate: banning violent films and games. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over whether violent films and computer games should be banned, with some saying they harm society and others arguing that they are harmless relaxation. While the former view has some merit, I tend to agree with the latter."], "wh": "whether", "kw": ["affec", "banne", "compu", "consi", "conta", "films", "forms", "games", "harml", "negat", "popul", "relax", "socie", "viole"]}, {"n": 4, "tn": 46, "prompt": "Some people believe that children who commit crimes should be punished, while others think that their parents should be punished instead. Discuss both views and give your opinion.", "hint": "Wh-word to try: “who”. Subject of the debate: who is punished for children's crimes. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over who should be punished when children commit crimes, with some saying the children themselves and others arguing that the parents should bear the punishment. While the former view has some merit, I tend to agree with the latter."], "wh": "who", "kw": ["child", "commi", "crime", "inste", "paren", "punis"]}, {"n": 5, "tn": 48, "prompt": "Some people think that parents should read or tell stories to their children. Others believe that parents do not need to do this, as children can read books or watch TV and movies by themselves. Discuss both views and give your own opinion.", "hint": "Wh-word to try: “whether”. Subject of the debate: reading stories to children. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over whether mothers and fathers ought to read or tell stories to their kids, with some saying they should and others arguing that it is unnecessary as children can read or watch by themselves. While the former view has some merit, I tend to agree with the latter."], "wh": "whether", "kw": ["books", "child", "movie", "paren", "stori", "thems", "watch"]}, {"n": 6, "tn": 50, "prompt": "Some people think that it is good for a country’s culture to import foreign films and TV programmes. Others think that it is better to produce them locally. Discuss both views and give your own opinion.", "hint": "Wh-word to try: “whether”. Subject of the debate: foreign or local films. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over whether a country should bring in overseas films and TV programmes or produce them locally, with some saying importing is good for its culture and others arguing that local production is better. While the former view has some merit, I tend to agree with the latter."], "wh": "whether", "kw": ["bette", "count", "cultu", "films", "forei", "impor", "local", "produ", "progr"]}, {"n": 7, "tn": 52, "prompt": "Some people think that governments should ban dangerous sports, while others believe that people should have the freedom to participate in any sport or activity. Discuss both views and give your own opinion.", "hint": "Wh-word to try: “whether”. Subject of the debate: banning dangerous sports. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over whether dangerous sports should be banned, with some saying governments should ban them and others arguing that people should be free to take part in any activity. While the former view has some merit, I tend to agree with the latter."], "wh": "whether", "kw": ["activ", "dange", "freed", "gover", "parti", "sport"]}, {"n": 8, "tn": 54, "prompt": "Some people believe that the purpose of education is to prepare individuals to be beneficial members of society, while others say that its purpose is to help individuals achieve their personal ambitions. Discuss both views and give your own opinion.", "hint": "Wh-word to try: “what”. Subject of the debate: the purpose of education. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over what the purpose of education is, with some saying it is to prepare people to benefit society and others arguing that it is to let individuals pursue their own goals. While the former view has some merit, I tend to agree with the latter."], "wh": "what", "kw": ["achie", "ambit", "benef", "educa", "indiv", "membe", "perso", "prepa", "purpo", "socie"]}, {"n": 9, "tn": 56, "prompt": "Some people think that in modern society, individuals are becoming more dependent on each other, while others believe that individuals are becoming more independent of one another. Discuss both views and give your own opinion.", "hint": "Wh-word to try: “whether”. Subject of the debate: dependent or independent people. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over whether people in modern society are becoming more dependent on or more independent of one another, with some saying dependence is growing and others arguing that independence is. While the former view has some merit, I tend to agree with the latter."], "wh": "whether", "kw": ["anoth", "becom", "depen", "indep", "indiv", "moder", "socie"]}, {"n": 10, "tn": 59, "prompt": "Some people think that all lawbreakers should be sent to prison, while others believe that there are better alternatives for those who commit minor crimes, such as making them do community service. Discuss both views and give your own opinion.", "hint": "Wh-word to try: “how”. Subject of the debate: how to punish minor crimes. Frame: There is a debate over … , with some saying … and others arguing ….", "model": ["There is a debate over how minor offenders should be punished, with some saying all lawbreakers should go to prison and others arguing that alternatives such as community service are better. While the former view has some merit, I tend to agree with the latter."], "wh": "how", "kw": ["alter", "bette", "commi", "commu", "crime", "lawbr", "makin", "minor", "priso", "servi"]}];

/* ---------- checker ---------- */
const OPIN=/\b(i\s+(?:\w+\s+){0,2}(?:tend|agree|side|share|believe|support|favou?r|lean|would argue|am in favou?r|am of the opinion|prefer|personally|strongly|am inclined|am convinced|subscribe)|in my (?:view|opinion|mind)|to my mind|to my way of thinking|as far as i am concerned|personally|my own view)/i;
const VIEWS=/\bsome\b[^.]*\b(others?|however|while|whereas)\b|\b(while|though|although|whereas)\b[^.]*\bothers?\b|\bwhether\b[^.]*\bor\b|\b(divided|two camps|debate|not everyone)\b/i;
const ANNOUNCE=/\b(this essay|in this essay|the following essay|i will (?:discuss|talk|write|explain|argue)|will discuss)\b/i;
const W=t=>(t.toLowerCase().match(/[a-z']+/g)||[]);
function run(a,b){let best=0;for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)if(a[i]===b[j]){let k=0;while(i+k<a.length&&j+k<b.length&&a[i+k]===b[j+k])k++;if(k>best)best=k}return best}
function checkIntro(text,tp){
  const w=W(text),n=w.length,ss=text.split(/(?<=[.!?])\s+/).filter(s=>s.trim().length>1),last=ss[ss.length-1]||"";
  const kwHit=tp.kw.filter(k=>text.toLowerCase().includes(k)).length,cp=run(w,W(tp.prompt));
  const c=[
   {k:"views",ok:VIEWS.test(text),crit:1,label:"Both views",bad:"I cannot see both views. Use a frame such as “While some … , others …” or “Whether … or …”.",good:"Both views are signalled."},
   {k:"opinion",ok:OPIN.test(text),crit:1,label:"Opinion",bad:"I cannot find your opinion. Add a sentence such as “I tend to agree with the latter view.”",good:"Your opinion is stated."},
   {k:"last",ok:OPIN.test(last),crit:0,label:"Opinion last",bad:"Put your opinion in the last sentence of the introduction.",good:"The opinion comes last."},
   {k:"copy",ok:cp<7,crit:1,label:"Own words",bad:"You copied "+cp+" words in a row from the question. Paraphrase with synonyms.",good:"Written in your own words."},
   {k:"topic",ok:kwHit>=2,crit:1,label:"On topic",bad:"The introduction should mention the topic of this question. Check the two views again.",good:"The topic is clear."},
   {k:"len",ok:n>=28&&n<=80,crit:0,label:"Length",bad:n<28?"A bit short ("+n+" words). Aim for 30–70 words.":"A bit long ("+n+" words). Aim for 30–70 words.",good:n+" words: a good length."},
   {k:"sent",ok:ss.length>=2&&ss.length<=3,crit:0,label:"2–3 sentences",bad:ss.length<2?"Split it: views in one sentence, opinion in another.":"Too many sentences: keep to two or three.",good:ss.length+" sentences."},
   {k:"ann",ok:!ANNOUNCE.test(text),crit:0,label:"No announcing",bad:"Skip “In this essay I will …”. Go straight to the views.",good:"No announcing."}];
  const crit=c.filter(x=>x.crit),okc=crit.filter(x=>x.ok).length,tips=c.filter(x=>!x.crit&&!x.ok).length;
  const v=okc===crit.length&&tips===0?"good":okc===crit.length?"mid":"bad";
  return {c,v,okc,tips,n}}
function fbHTML(r){
  const vd={good:"Well done! Your introduction works.",mid:"Nearly there: polish these points.",bad:"Not yet. Fix the red points and check again."}[r.v];
  return '<div class="hd"><span class="vd">'+vd+'</span><span class="meter">'+r.c.map(x=>'<span class="'+(x.ok?"ok":(x.crit?"no":"tip"))+'">'+(x.ok?"✓ ":"✗ ")+x.label+'</span>').join("")+'</span></div><div class="body">'+
  r.c.filter(x=>!x.ok).map(x=>'<div class="it '+(x.crit?"structure":"style")+'"><div><span class="k">'+(x.crit?"must fix":"tip")+'</span>'+esc(x.bad)+'</div></div>').join("")+
  r.c.filter(x=>x.ok).map(x=>'<div class="it praise"><div><span class="k">ok</span>'+esc(x.good)+'</div></div>').join("")+'</div>'}

/* ---------- component builders ---------- */
let REG=[];
function selQ(key,label,opts,ans,expl,num){
  REG.push({key,kind:"sel",ans,expl});
  return '<div class="q" data-key="'+key+'"><div class="p"><span class="num">'+num+'</span>'+label+'</div><select class="sel" data-key="'+key+'"><option value="">Choose…</option>'+opts.map((o,i)=>'<option value="'+i+'">'+esc(o)+'</option>').join("")+'</select><div class="fb" id="fb_'+key+'"></div></div>'}
function writeQ(key,tp){
  REG.push({key,kind:"write",tp});
  return '<div class="iw"><div class="lab">Your introduction</div><textarea id="ta_'+key+'" placeholder="Write 2 sentences: the debate sentence + your opinion…"></textarea><div class="irow"><button class="btn go" data-act="check" data-key="'+key+'">Check my introduction</button><button class="btn ghost" data-act="hint" data-key="'+key+'">Hint</button><button class="btn ghost" data-act="model" data-key="'+key+'">Show model (one possible answer)</button><span class="wc" id="wc_'+key+'"></span><span class="done-tag" id="dn_'+key+'"></span></div><div class="hint" id="hint_'+key+'">'+esc(tp.hint)+'</div><div class="fb" id="fb_'+key+'"></div><div class="mdl" id="md_'+key+'" style="display:none"><b>Model introduction'+(tp.model.length>1?"s":"")+':</b>'+tp.model.map(m=>'<div style="margin-top:6px">'+esc(m)+'</div>').join("")+'</div></div>'}
const seg=(c,l,t)=>'<div class="seg '+c+'"><div class="st">'+l+'</div>'+esc(t)+'</div>';

/* ---------- steps */
const steps=[];
const ex=(a,b,c)=>'<tr><td>'+a+'</td><td>'+b+'</td>'+(c?'<td>'+c+'</td>':'')+'</tr>';
steps.push({label:"Essay types",html:()=>{
 let h='<div class="sec-title"><span class="n">PART 1</span><h2>The five Task 2 essay types</h2></div><p class="lead">The <b>last line of the question</b> tells you the type, not the topic. Read it first.</p>';
 h+='<div class="card"><table class="t"><tr><th>Type</th><th>Instruction line looks like…</th><th>What you must do</th><th>Plan</th></tr>'+TYPEROWS.map(r=>'<tr><td><b>'+r[0]+'</b></td><td>'+r[1]+'</td><td>'+r[2]+'</td><td>'+r[3]+'</td></tr>').join("")+'</table><div class="rule"><b>Today:</b> the Discussion essay. Two views are given, you explain both and give your opinion.</div></div>';
 h+='<div class="card"><h3>Name the type</h3><div class="ins">Choose the essay type for each instruction line.</div>'+TYPEQ.map((q,i)=>selQ("ty"+i,esc(q[0]),TYPES,q[1],q[2],i+1)).join("")+'</div>';
 return h}});
steps.push({label:"Planning",html:()=>{
 let h='<div class="sec-title"><span class="n">PART 2 · A</span><h2>Planning a discussion essay</h2></div><p class="lead">Planning has two jobs: <b>1. generate ideas</b> (about 3 minutes), then <b>2. fix the structure</b>. Write notes, not sentences.</p>';
 h+='<div class="card"><h3>1 · Idea generation</h3><div class="seg s"><div class="st">Example question</div>Some people believe that in a city the best way to travel is by car, while others argue that bicycles are better. Discuss both views and give your opinion.</div>';
 h+='<div class="fstack"><div class="fs"><b>1</b><div><div class="ff">Turn each view into a “Why?” question</div><div class="fe">Why do some people believe cars are best? Why do others think bicycles are better?</div></div></div><div class="fs"><b>2</b><div><div class="ff">Choose your position</div><div class="fe">Take the side where you have <b>two strong reasons</b>. It does not have to be your real belief.</div></div></div><div class="fs"><b>3</b><div><div class="ff">Find two reasons for each side</div><div class="fe">Stuck? Ask about: '+REASONS.map(r=>'<span class="chip p">'+r+'</span>').join(" ")+'</div></div></div><div class="fs"><b>4</b><div><div class="ff">Add one example for each side</div><div class="fe">A country, a famous person, a situation, or your own experience.</div></div></div></div>';
 h+='<table class="t" style="margin-top:12px"><tr><th>My position</th><th>Other view (Body 1)</th><th>My view (Body 2)</th></tr><tr><td><b>Cars are better</b></td><td>bikes avoid traffic jams<br>bikes are cheap</td><td>cars are safe<br>cars are comfortable</td></tr></table>';
 h+='<div class="note"><b>Tips:</b> spend no more than 3–5 minutes · 3–4 words per note · give the other side <b>two short reasons</b>, not a full essay · choose your side by the reasons you can explain, not by your feelings · never choose “both” unless both sides really have equal strength.</div></div>';
 h+='<div class="card"><h3>2 · Essay structure: four paragraphs</h3><table class="t"><tr><th>Paragraph</th><th>Its job</th><th>Starts like this</th></tr>'+
  ex("<b>Introduction</b>","Debate sentence (both views) + your position. 2 sentences.","“There is a debate over…”")+
  ex("<b>Body 1</b>","The view you support <b>less</b>. Two reasons, one example. Be fair.","“To start, …” · “Admittedly, …” · “On the one hand, some argue that…”")+
  ex("<b>Body 2</b>","<b>Your</b> view. Two reasons, one example. Make it the strongest paragraph.","“I, however, share the view that…” · “Having said that, I …”")+
  ex("<b>Conclusion</b>","Sum up the debate and repeat your position. 1–2 sentences.","“In conclusion, although … , I …”")+'</table>';
 h+='<div class="rule"><b>Why this order?</b> The other side comes first, so your own view is the <b>last</b> thing the examiner reads. Each body paragraph: topic sentence → reason 1 + example → reason 2 (“Besides, …”, “Furthermore, …”).</div></div>';
 h+='<div class="card"><h3>Which paragraph does each job?</h3><div class="ins">Match each job to the paragraph.</div>'+PLANQ.map((q,i)=>selQ("pl"+i,esc(q[0]),PLAN.map(p=>p[0]),q[1],"This is the job of "+PLAN[q[1]][0]+".",i+1)).join("")+'</div>';
 return h}});
steps.push({label:"Introduction formula",html:()=>{
 let h='<div class="sec-title"><span class="n">PART 2 · B</span><h2>One formula for any discussion introduction</h2></div><p class="lead">Two sentences: <b>1 the debate</b> + <b>2 your opinion</b>. The first sentence works for every question.</p>';
 h+='<div class="card"><div class="chiprow"><span class="chip s">There is a debate over</span><span class="chip p">+</span><span class="chip s">wh-word + subject</span><span class="chip p">+ , with</span><span class="chip s">some saying … and others arguing …</span></div>';
 h+='<div class="eg real" style="margin-top:12px"><span class="tg">1</span><span>There is a debate over <b>which transport</b> is best to travel in a city, <b>with</b> some saying cars are the optimal transport and others arguing that bicycles are better.</span></div>';
 h+='<div class="fstack"><div class="fs"><b>1</b><div><div class="ff">Find the subject of the debate</div><div class="fe">What are the two groups arguing about? Say it in a few words with a wh-word.</div></div></div><div class="fs"><b>2</b><div><div class="ff">Add both views with “with”</div><div class="fe">“…, with some saying … and others arguing …” Keep the order of the question. Use synonyms; do not copy.</div></div></div></div>';
 h+='<div class="rule"><b>How to choose the wh-word:</b> ask “What question are the two groups answering?” Then pick the word that starts that question. In doubt, use <b>whether</b>.</div><table class="t" style="margin-top:12px"><tr><th>Wh-word</th><th>Use it when the debate is about…</th><th>Examples</th><th>Clue</th></tr>'+WHS.map(w=>'<tr><td><b>'+w[0]+'</b></td><td>'+w[1]+'</td><td>'+w[2]+'</td><td>'+w[3]+'</td></tr>').join("")+'</table>';
 h+=WHSETS.map((st,si)=>'<div class="card" style="margin:14px 0 0"><h3>'+st[0]+': choose the wh-word</h3><div class="ins">Read the two views and choose the wh-word for “There is a debate over …”.</div>'+st[1].map((q,i)=>selQ("wh"+si+"_"+i,esc(q[0]),WHOPT,q[1],q[2],i+1)).join("")+'</div>').join("");
 h+='<div class="note"><b>Verbs after “some … others …”:</b> saying · arguing · believing · claiming · suggesting · maintaining · holding that</div></div>';
 h+='<div class="card"><h3>Sentence 2 · Six kinds of opinion (and when each is good)</h3><div class="ins">Your opinion sentence can take different forms. Choose by asking: <b>how strong are my reasons for each side?</b></div><table class="t"><tr><th>Kind</th><th>Good when…</th><th>Frame</th><th>Seen in</th><th>Effect on your essay</th></tr>'+KINDS.map(k=>'<tr><td><b>'+k[0]+'</b></td><td>'+k[1]+'</td><td>'+esc(k[2])+'</td><td>'+k[3]+'</td><td>'+k[4]+'</td></tr>').join("")+'</table><div class="rule"><b>Default for most questions:</b> kind 2 (concession). It shows you understood both views and still gives a clear position.</div></div>';
 h+='<div class="card"><h3>Which kind of opinion fits?</h3><div class="ins">Read the situation and choose the kind of opinion.</div>'+OPQ.map((q,i)=>selQ("op"+i,esc(q[0]),KINDS.map(k=>k[0]),q[1],"This situation calls for: "+KINDS[q[1]][0]+".",i+1)).join("")+'</div>';
 h+='<div class="card"><h3>How detailed? Three levels</h3><table class="t"><tr><th>Level</th><th>Example</th><th>Note</th></tr>'+OPS.map(o=>ex("<b>"+o[0]+"</b>",esc(o[1]),o[2])).join("")+'</table><div class="trap"><b>Avoid:</b> <s>In this essay I will discuss both views and give my opinion.</s> Do not announce your essay, and do not copy the question word for word.</div></div>';
 return h}});
steps.push({label:"5 examples",subnav:true,units:EXAMPLES.map((e,i)=>({label:"Example "+(i+1),html:()=>{
 let h='<div class="card"><div class="lhd"><div class="big">'+(i+1)+'</div><div><h3>Example '+(i+1)+'</h3><div class="ins" style="margin:0">Formula applied to a real in-class essay question</div></div></div><div class="seg s" style="margin-bottom:10px"><div class="st">Question</div>'+esc(e.prompt)+'</div>';
 h+=e.parts.map(p=>seg(p[0],p[1],p[2])).join("");
 h+='<div class="grp">What to notice</div>'+e.notes.map(n=>'<div class="it praise"><div><span class="k">note</span>'+n+'</div></div>').join("");
 h+='<div class="note" style="margin-top:10px"><b>Original introduction from the sample essay:</b><br><i>'+esc(e.orig)+'</i></div>';
 h+='<div class="yourturn"><h4>Quick check</h4>'+selQ("ex"+i,e.q[0],e.q[1],e.q[2],e.q[3],"")+'</div></div>';
 return h}}))});
steps.push({label:"Practice",subnav:true,units:TOPICS.map(t=>({label:"Topic "+t.n,html:()=>{
 return '<div class="card"><div class="lhd"><div class="big">'+t.n+'</div><div><h3>Write the introduction</h3><div class="ins" style="margin:0">Debate sentence + opinion. 30–70 words.</div></div></div><div class="seg s" style="margin-bottom:10px"><div class="st">Question</div>'+esc(t.prompt)+'</div><div class="note"><b>Before you write:</b> What are they arguing about? Which wh-word fits? Which side is yours?</div>'+writeQ("wr"+t.n,t)+'</div>'}}))});

/* ---------- build ---------- */
function build(){
 REG=[];
 document.body.innerHTML='<header class="band"><div class="wrap"><div class="kick">'+CH.kicker+'</div><h1>'+CH.title+'</h1><p>'+CH.lead+'</p><div class="prog"><div class="bar"><i id="pbar"></i></div><b id="pnum"></b></div></div></header><nav class="steps"><div class="wrap"><div class="row" id="steps"></div></div></nav><main class="wrap" id="main"></main><div class="foot">Mr.Ikromov’s IELTS · Instagram @ustoz_jasur · Telegram @TeamMrIkromov</div><div id="toast"></div>';
 const st=$("#steps"),mn=$("#main");
 steps.forEach((s,si)=>{
  const b=document.createElement("button");b.className="step";b.id="st"+si;b.innerHTML='<span class="no">'+(si+1)+'</span>'+s.label+'<span class="ct" id="ct'+si+'"></span>';b.onclick=()=>showStep(si);st.appendChild(b);
  const sec=document.createElement("section");sec.id="sec"+si;sec.style.display="none";
  if(s.subnav){
   sec.innerHTML='<div class="sec-title"><span class="n">'+(si===3?"PART 2 · C":"PART 2 · D")+'</span><h2>'+(si===3?"Five worked examples":"Your turn: write the introduction")+'</h2></div><p class="lead">'+(si===3?"Same formula, five different questions. Colour shows the job of each sentence.":"Write your own introduction and the checker will give feedback. Topics 1–10 come from your practice bank.")+'</p><div class="legend"><span><i style="background:var(--chipS)"></i>views</span><span><i style="background:var(--chipN)"></i>opinion</span></div><div class="nums" id="nv'+si+'"></div><div id="uv'+si+'"></div>';
   mn.appendChild(sec);
   const nv=$("#nv"+si,sec),uv=$("#uv"+si,sec);
   s.units.forEach((u,ui)=>{const nb=document.createElement("button");nb.className="sub";nb.id="u"+si+"_"+ui;nb.textContent=ui+1;nb.onclick=()=>showUnit(si,ui);nv.appendChild(nb);const bx=document.createElement("div");bx.innerHTML=u.html();bx.style.display="none";u.box=bx;uv.appendChild(bx)});
  }else{sec.innerHTML=s.html();mn.appendChild(sec)}
 });
 wire();applyState()}
function showStep(si){ST.step=si;steps.forEach((s,k)=>{$("#sec"+k).style.display=k===si?"":"none";$("#st"+k).classList.toggle("on",k===si)});if(steps[si].subnav)showUnit(si,Math.min(ST.unit[si]||0,steps[si].units.length-1));window.scrollTo({top:0});save()}
function showUnit(si,ui){ST.unit[si]=ui;steps[si].units.forEach((u,k)=>{u.box.style.display=k===ui?"":"none";$("#u"+si+"_"+k).classList.toggle("on",k===ui)});save()}
function stepKeys(si){const s=steps[si];const root=s.subnav?$("#sec"+si):$("#sec"+si);return $$("[data-key]",root).map(e=>e.dataset.key).filter((v,i,a)=>a.indexOf(v)===i&&REG.some(r=>r.key===v))}
function progress(){let tot=REG.length,done=REG.filter(r=>ST.ok[r.key]).length;$("#pbar").style.width=Math.round(done/tot*100)+"%";$("#pnum").textContent=done+" / "+tot+" done";
 steps.forEach((s,si)=>{const ks=stepKeys(si),d=ks.filter(k=>ST.ok[k]).length;const c=$("#ct"+si);if(c){c.textContent=d+"/"+ks.length;$("#st"+si).classList.toggle("full",ks.length>0&&d===ks.length)}})}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");setTimeout(()=>t.classList.remove("on"),1600)}
function wire(){
 $$("select.sel").forEach(el=>el.addEventListener("change",()=>runSel(el.dataset.key,true)));
 $$("textarea").forEach(ta=>ta.addEventListener("input",()=>{const k=ta.id.slice(3);ST.saved[k]=ta.value;wc(k);save()}));
 document.body.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(!b)return;const k=b.dataset.key,a=b.dataset.act;
  if(a==="hint")$("#hint_"+k).classList.toggle("on");
  if(a==="model")$("#md_"+k).style.display="";
  if(a==="check")runWrite(k)})}
function wc(k){const ta=$("#ta_"+k),n=(ta.value.match(/\S+/g)||[]).length;$("#wc_"+k).textContent=n+" words"}
function runSel(k,say){const r=REG.find(x=>x.key===k),el=$('select[data-key="'+k+'"]'),fb=$("#fb_"+k);if(el.value==="")return;const ok=+el.value===r.ans;el.className="sel "+(ok?"ok":"no");
 fb.className="fb on "+(ok?"good":"bad");fb.innerHTML='<div class="hd"><span class="vd">'+(ok?"Correct! ":"Not quite. Try again.")+'</span></div>'+(ok?'<div class="body">'+esc(r.expl)+'</div>':"");
 ST.saved[k]=el.value;if(ok){ST.ok[k]=1}else delete ST.ok[k];if(say)save();progress()}
function runWrite(k){const r=REG.find(x=>x.key===k),ta=$("#ta_"+k);if(!ta.value.trim()){toast("Write your introduction first");return}
 const res=checkIntro(ta.value,r.tp),fb=$("#fb_"+k);fb.className="fb on "+res.v;fb.innerHTML=fbHTML(res);ta.className=res.v==="good"?"ok":(res.v==="bad"?"no":"");
 if(res.v!=="bad"){ST.ok[k]=1;$("#dn_"+k).textContent="✓ done";$("#md_"+k).style.display=""}else{delete ST.ok[k];$("#dn_"+k).textContent=""}
 save();progress()}
function applyState(){
 REG.forEach(r=>{const v=ST.saved[r.key];if(v==null)return;if(r.kind==="sel"){const el=$('select[data-key="'+r.key+'"]');el.value=v;runSel(r.key,false)}else{const ta=$("#ta_"+r.key);ta.value=v;wc(r.key);if(ST.ok[r.key]){$("#dn_"+r.key).textContent="✓ done"}}});
 showStep(Math.min(ST.step||0,steps.length-1));progress()}
build();
})();
  })();
}
