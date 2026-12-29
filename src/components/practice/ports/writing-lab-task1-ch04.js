/* eslint-disable */
// Made by tools/native-pages/ports.mjs from public/practice/writing-lab/task1-ch04.html. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
/* Writing Task 1 · Chapter 4 · Ten sentence structures.
   Content from MrIkromov_Chapter4_Sentence_Structures_Interactive_v2 (Nov 2026).
   Build: node tools/writing-lab/build.mjs  →  public/practice/writing-lab/task1-ch04.html */
const CHAPTER={
 id:"wt1-ch04",
 kicker:"Writing Task 1 · Chapter 4",
 title:"Ten ways to say <span style=\"color:#ffd27a\">what changed</span>",
 lead:"Learn the ten sentence structures, then write them on real graphs. The Writing Coach checks the <b>structure</b>, the <b>figures</b>, the <b>direction</b>, the <b>grammar</b> and the <b>spelling</b> of every sentence, and explains each mistake.",
 footer:"Mr.Ikromov's IELTS · Writing Task 1 · Chapter 4. The Writing Coach is a teaching tool: it finds common mistakes and explains them, but it is not an examiner. Compare with the model answer and ask your teacher.",
 learnPatterns:{1:["s1"],2:["s2a"],3:["s3"],4:["s4"],5:["s5"],6:["s6"],7:["s7loose"],8:["s8","s8that"],9:["s9"],10:["s10"]},
 overviewStructures:[8,10],
 steps:[
  {no:"4.1",name:"Learn",title:"Learn the ten structures",lead:"Choose a number. Study the colour-coded formula, the examples and the graph. Then write your own sentence in <b>Your turn</b> — the coach checks it. Use a different structure in each sentence of a real answer.",
   blocks:[{type:"learn"},
    {type:"html",title:"Which structure for which job?",html:'<table class="t"><thead><tr><th>Job</th><th>Structures</th></tr></thead><tbody><tr><td>Show a change, then a different change</td><td>1 · 2 · 4 · 9</td></tr><tr><td>Show a contrast</td><td>3 (despite) · 8 (while)</td></tr><tr><td>Start a sentence with the starting figure</td><td>6 · 7</td></tr><tr><td>Show where the line ended</td><td>5</td></tr><tr><td>Overviews</td><td>8 · 10</td></tr></tbody></table>'},
    {type:"html",title:"Common mistakes",html:'<div class="mist"><div class="x"><s>Despite rising, the figure increased.</s></div><div class="v">Despite rising slightly, the figure fell. (the two changes must be opposite)</div><div class="x"><s>While the figure for women rose, that for men increased.</s></div><div class="v">While the figure for women rose, that for men fell. (while = contrast)</div><div class="x"><s>Starting at 5% in 2019, it rose…</s></div><div class="v">Starting at 5% in 2019, the proportion of unemployed people rose to 9%. (the subject must be the thing that started at 5%)</div><div class="x"><s>The figure rose to 255,000, which reaching its peak.</s></div><div class="v">The figure rose to 255,000, reaching its peak.</div></div>'}]},
  {no:"4.2",name:"On the graphs",title:"Write it on the graphs",subnav:true,
   note:"Read the line and the figures on each small graph. Write <b>one sentence</b> with the structure shown, using the figures and years from the graph. (Structures 6 and 7: one sentence with each.) The coach checks that you write about the right graph, that every figure is on the graph and belongs to its year, and that your verb matches the direction of the line.",
   blocks:[{type:"graphs",data:"graph_items"}]},
  {no:"4.3",name:"Quick check",title:"Quick check",subnav:true,
   blocks:[{type:"choose",data:"q4a",key:"q4a",label:"4A · Which structure?",title:"Try it 4A · Which structure?",ins:"Choose the number of the structure (1–10) used in each sentence.",options:[1,2,3,4,5,6,7,8,9,10]},
    {type:"write",data:"q4b",key:"q4b",label:"4B · Write it",title:"Try it 4B · Write it",ins:"Use the structure in brackets. Keep the figures."}]},
  {no:"4.4",name:"Shorten a clause",title:"Shorten a clause: ‘which’ to ‘-ing’",
   note:"A <b>which</b> clause adds a fact. It is correct, but long. Drop <i>which</i> and use an <b>-ing</b> phrase (<i>which reached 255,000</i> → <i>reaching 255,000</i>), a noun phrase (<i>which was a record high</i> → <i>a record high</i>), or <i>bringing / leaving</i> (<i>which left it at 6%</i> → <i>leaving it at 6%</i>). Never use this to give a reason.",
   blocks:[{type:"write",data:"q4c",key:"q4c",escape:true,title:"Try it 4C · Shorten the clause",ins:"Rewrite each sentence. Remove <i>which</i> and use an -ing phrase or a noun phrase."}]},
  {no:"4.5",name:"Drills",title:"Sentence transformation drills",subnav:true,
   note:"Every exercise gives you facts from a real graph. Change the sentence into the structure named. Keep the numbers; change only the grammar. The coach checks <b>1</b> the right linking words, <b>2</b> one subject and one verb for each change, <b>3</b> the direction of the changes, <b>4</b> grammar and spelling.",
   blocks:[{type:"drills",data:"drillsA",key:"dA"},
    {type:"write",data:"switch",key:"sw",label:"Switch",title:"Switch · Rewrite the sentence with the new structure",ins:"The meaning and the figures stay the same. The numbers show the structure you start from and the one you need.",worked:["Starting at 26% in 1950, China’s share fell to 24% in 2000. <b>(6 → 7)</b>","China’s share started at 26% in 1950, a figure that then fell to 24% in 2000."]},
    {type:"write",data:"fix",key:"fx",label:"Fix it",modelWhy:true,title:"Fix it · Each sentence has one mistake in the named structure",ins:"Write the correct sentence."},
    {type:"write",data:"para",key:"pa",label:"Paragraph",rows:5,title:"Paragraph challenge",ins:"Join the short sentences into 3–4 longer ones. Use the structures named. Keep every figure."}]}
 ]};
const LEARN = [
 {n:1,t:"… and / but this was followed by + (adjective) + noun",f:"X + change, <b>and / but this was followed by</b> a(n) (adj.) noun",
  eg:["The number of people who went to the zoo started at 12 million in 2000 <b>and this was followed by a considerable rise</b> to 14 million in the next year.","The number of computers sold by company A rose to 3,000 in September <b>but this was followed by a slight dip</b> to 2,700 in October."],real:[],
  rule:"Use <i>and</i> for the same direction or a sequence, <i>but</i> for opposite directions.",g:"L1",s:0},
 {n:2,t:"After / Before + -ing (or + noun)",f:"<b>After</b> + -ing / noun, X + change &nbsp;|&nbsp; X + change, <b>before</b> + -ing",
  eg:["<b>After a noticeable rise</b> to 4,000 in July, the number of people who bought cars dropped to 3,000 in August.","<b>After rising noticeably</b> to 4,000 in July, the number of people who bought cars dropped to 3,000 in August.","The number of people who bought cars rose noticeably in July, <b>before dropping</b> to 3,000 in August."],
  real:["<b>After rising</b> to 41.5 million in 2002, the number of train passengers dropped back to 36 million in 2003.","The number of passengers rose to 41.5 million in 2002, <b>before dropping</b> back to 36 million in 2003."],
  rule:"The <i>-ing</i> form needs the <b>same subject</b> in both parts of the sentence.",g:"L2",s:0},
 {n:3,t:"Despite + -ing (or + noun)",f:"<b>Despite</b> + -ing / (adj.) noun, X + <i>opposite</i> change",
  eg:["<b>Despite increasing considerably</b> from $15 to $25 on Tuesday, the earnings of Simon dropped significantly to $10 on Wednesday.","<b>Despite a significant increase</b> from $15 to $25 on Tuesday, the earnings of Simon dropped significantly to $10 on Wednesday."],
  real:["<b>Despite a slight rise</b> to 5.6% in 1992, the Dutch figure fell to a low of about 4.4% in 1996.","<b>Despite rising slightly</b> to 19 million tonnes, sugar production fell to about 12.5 million tonnes in 2005."],
  rule:"<i>Despite</i> shows contrast. The two changes must be <b>opposite</b>.",g:"L3",s:0},
 {n:4,t:"…, after which + X + change",f:"X + change, <b>after which</b> it / X + change",
  eg:["The amount of oil produced by the USA rose to 100 tons in October, <b>after which it</b> improved further to 120 tons in December.","The proportion of men who participated in a marathon was 54% in 2001, <b>after which it</b> saw a considerable decline to 30% in 2003."],
  real:["Sugar production stood at 27 million tonnes in 2008, <b>after which it</b> collapsed to 16.5 million in 2009."],rule:"Put a comma before <i>after which</i>.",g:"L4",s:0},
 {n:5,t:"X + change, reaching + number",f:"X + change, <b>reaching</b> + figure",
  eg:["The amount of oil which was produced by Russia increased noticeably in 2000, <b>reaching</b> 200 tons.","The percentage of people using public transportation dipped dramatically from 2005 to 2010, <b>reaching</b> just 10%."],
  real:["Belgium's figure continued to rise, <b>reaching 38%</b> in 2012, the highest figure of all five countries."],rule:"Never <i>which reaching</i>. Never a second verb without <i>and</i>.",g:"L5",s:0},
 {n:6,t:"Starting at (number), X + change",f:"<b>Starting at</b> + figure, X + change",
  eg:["<b>Starting at</b> 200,000 in 2000, the amount of money earned by company C increased to 250,000 in 2005.","<b>Starting at</b> just 5% in 2019, the proportion of unemployed people rose to 9% in 2020."],
  real:["<b>Starting at just 2%</b> in 2000, the percentage of female MPs in Italy surged to 22.5% in 2008."],rule:"The thing that started at that figure must come right after the comma.",g:"L6",s:0},
 {n:7,t:"X started at (number), a figure that then + change",f:"X <b>started at</b> + figure, <b>a figure that then</b> + verb",
  eg:["The proportion of unemployed people <b>started at</b> just 5% in 2019, <b>a figure that then</b> rose to 9% in 2020.","The number of items sold by company A <b>started at</b> 2,000 in January, <b>a figure that then</b> dropped slightly to 1,900 in March."],
  real:["The percentage of female MPs in Italy started at just 2% in 2000, <b>a figure that then surged</b> to 22.5% in 2008."],rule:"Structures 6 and 7 mean the same. Structure 7 puts the subject first.",g:"L6",s:1},
 {n:8,t:"While X + change, Y + change (usually in overviews)",f:"<b>While</b> X + verb, Y / <b>that for</b> Y + <i>different</i> verb",
  eg:["<b>While</b> the figure for women rose, <b>that for</b> men fell. (contrast)"],real:["<b>While</b> the number of immigrants to the USA fell considerably, the figures for Canada and Australia edged upward.","<b>While</b> rail and coach travel became more popular, air travel declined steadily."],
  rule:"In a change overview <i>while</i> always shows contrast. <i>that for / those for</i> replaces the repeated noun. (<i>While I was watching TV, my brother was sleeping</i> is about time: not this structure.)",g:"L8",s:0},
 {n:9,t:"X + change and / but + verb (+ adverb)",f:"X + verb + <b>and / but (then)</b> + verb",
  eg:["The number of people who went to the museum rose noticeably in 2000 <b>but then dropped</b> to 1,500 in 2001.","The percentage of women who worked in the hotel industry increased to 20% in 2008 <b>and then rose</b> to 23% in 2009."],
  real:["Car use rose to a peak of roughly 62% in 1999 <b>but then fell back</b> to just over 51% in 2009."],rule:"Same subject. No new subject after <i>and / but</i>.",g:"L9",s:0},
 {n:10,t:"X and Y + change, with X seeing a bigger change (usually in overviews)",f:"X and Y + verb, <b>with the former / the figure for X seeing</b> a bigger + noun",
  eg:["The proportion of both men and women in sports increased, <b>with the former seeing</b> a more noticeable change.","The proportion of men, women and children in sports increased, <b>with the figure for men seeing</b> a more noticeable change."],
  real:["The employment rate of women rose in both age groups, <b>with the figure for women aged 26–34 seeing</b> the more noticeable change."],rule:"<b>The former</b> = the first one mentioned. <b>The latter</b> = the second. With three or more items use <i>the figure for X</i>.",g:"L10",s:0}
];
/* colour-coded formulas: s=subject, l=linking words, n=noun/-ing phrase, v=verb */
const CHIPS={
1:[["X","s"],["+ change","v"],[",","p"],["and / but","l"],["this was followed by","l"],["a(n) (adj.) noun","n"]],
2:[["After","l"],["-ing  /  a(n) noun","n"],[",","p"],["X","s"],["+ change","v"],["   or   ","p"],["X + change","s"],[", before","l"],["-ing","n"]],
3:[["Despite","l"],["-ing  /  (adj.) noun","n"],[",","p"],["X","s"],["+ opposite change","v"]],
4:[["X","s"],["+ change","v"],[",","p"],["after which","l"],["it","s"],["+ change","v"]],
5:[["X","s"],["+ change","v"],[",","p"],["reaching","l"],["+ figure","n"]],
6:[["Starting at","l"],["+ figure","n"],[",","p"],["X","s"],["+ change","v"]],
7:[["X","s"],["started at","l"],["+ figure","n"],[",","p"],["a figure that then","l"],["+ verb","v"]],
8:[["While","l"],["X","s"],["+ verb","v"],[",","p"],["Y  /  that for Y","s"],["+ different verb","v"]],
9:[["X","s"],["+ verb","v"],["and / but (then)","l"],["+ verb","v"]],
10:[["X and Y","s"],["+ verb","v"],[",","p"],["with the former / the figure for X","l"],["seeing","l"],["a bigger noun","n"]]
};
const TRAP={
1:"Do not use <i>and</i> when the two changes go in opposite directions. Use <b>but</b>. And always finish with <b>a / an + noun</b> (a drop, a rise), not a verb.",
2:"After + <b>-ing</b> means the <b>same subject</b> does both actions. <s>After rose to 4,000…</s> → <b>After rising</b> to 4,000…  Add the comma.",
3:"The two changes must be <b>opposite</b>. <s>Despite rising, the figure increased.</s> And never <s>Despite of</s>.",
4:"Put a <b>comma</b> before <i>after which</i> and follow it with <b>it / they</b> + verb.",
5:"Use <b>, reaching</b> (one subject, one finite verb). <s>…rose, reached 200.</s> and <s>…which reaching</s> are both wrong.",
6:"The word right after the comma must be the thing that <b>started</b> at that figure. <s>Starting at 5%, it rose…</s> (what is “it”?)",
7:"Structure 7 puts the subject first: <b>X started at 5%, a figure that then rose</b>. Do not forget <i>a figure that</i>.",
8:"<b>While</b> = contrast here. The two verbs must be <b>opposite</b>. Use <b>that for / those for</b> instead of repeating the noun.",
9:"<b>One subject only.</b> <s>…rose but then it fell</s> is a different structure. After and / but use a verb straight away.",
10:"<b>The former</b> = the first item you mention, <b>the latter</b> = the second. The item that changed <b>more</b> goes after <i>with</i>."
};
/* ---- structure patterns ---- */
const P = (re,msg,fl)=>({re:new RegExp(re,fl||"i"),msg});
const PAT = {
 s1:P("\\b(and|but) this was followed by (an?|the) ","Use: …, and / but this was followed by a(n) + noun."),
 s1but:P("\\bbut this was followed by (an?|the) ","Use: …, but this was followed by a(n) + noun (the two changes go in opposite directions)."),
 s1and:P("\\band this was followed by (an?|the) ","Use: …, and this was followed by a(n) + noun (the two changes go in the same direction)."),
 s2a:P("^after (\\w+ing\\b|an? |the )","Begin with After + -ing or After + a(n) adjective + noun."),
 s2aing:P("^after \\w+ing\\b","Begin with After + -ing (for example After rising …)."),
 s2anoun:P("^after (an?|the) ","Begin with After + a(n) adjective + noun (for example After a steady fall …)."),
 s2rising:P("^after rising\\b","Use After rising …"),
 s2bing:P("\\bbefore \\w+ing\\b","Use …, before + -ing (for example …, before dropping to …)."),
 s2aing_any:P("\\bafter \\w+ing\\b","Use After + -ing (for example After rising …)."),
 s3:P("^despite (\\w+ing\\b|an? |the )","Begin with Despite + -ing or Despite + a(n) noun."),
 s3ing:P("^despite \\w+ing\\b","Begin with Despite + -ing (for example Despite rising …)."),
 s3noun:P("^despite (an?|the) ","Begin with Despite + a(n) adjective + noun (for example Despite a rise …)."),
 s4:P(",\\s*after which\\b","Use …, after which … (with a comma)."),
 s5:P(",\\s*reaching\\b","Use …, reaching + figure (with a comma)."),
 s6:P("^starting at ","Begin with Starting at + figure, then the subject."),
 s7:P("\\bstarted at\\b[\\s\\S]*\\ba figure that then\\b","Use: X started at + figure, a figure that then + verb."),
 s7loose:P("\\bstarted at\\b[\\s\\S]*\\ba figure that (then )?\\w+","Use: X started at + figure, a figure that (then) + verb."),
 s8:P("^while\\b[^,]+,","Begin with While + clause, then a comma and the contrasting clause."),
 s8that:P(",\\s*(that|those) (of|for)\\b","Use that of / that for (or those of / those for) to avoid repeating the noun."),
 s9:P("\\b(and|but)( then)? [a-z]+","Join the two changes with and / but (then) + verb."),
 s9but:P("\\bbut( then)? [a-z]+","Use but (then) + verb for a contrast."),
 s10:P(",\\s*with\\b[\\s\\S]*\\bseeing\\b","Use: …, with the former / the figure for X seeing a bigger + noun."),
 former:P("\\bthe former\\b","Use the former (the first one you mention)."),
 figfor:P("with (the (figure|rate|proportion|percentage|number) for|that (for|of)) ","Use: with the figure for X seeing …"),
 nowhich:{re:/\bwhich\b/i,not:true,msg:"Remove the word which: use an -ing phrase or a noun phrase."},
 "!s1":{re:/this was followed by/i,not:true,msg:"Do not use 'this was followed by' here: join with and / but + verb."}
};
const D = {"gmeta": {"1A": {"title": "Cinema visitors", "unit": "millions", "allowed": ["12", "14", "15", "20", "2000", "2005", "2010", "2015", "2020", "9"], "series": [""], "sents": ["The number of cinema visitors rose to 20 million in 2010, but this was followed by a fall to 14 million in 2015."], "byYear": {"2000": "12", "2005": "15", "2010": "20", "2015": "14", "2020": "9"}, "svals": {"": [12, 15, 20, 14, 9]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "1B": {"title": "Online orders", "unit": "thousands", "allowed": ["10", "2000", "2005", "2010", "2015", "2020", "25", "40", "62", "75"], "series": [""], "sents": ["Online orders rose to 40 thousand in 2010, and this was followed by a considerable rise to 62 thousand in 2015."], "byYear": {"2000": "10", "2005": "25", "2010": "40", "2015": "62", "2020": "75"}, "svals": {"": [10, 25, 40, 62, 75]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "1C": {"title": "Museum visitors", "unit": "thousands", "allowed": ["2000", "2005", "2010", "2015", "2020", "22", "30", "35", "44", "50"], "series": [""], "sents": ["The number of museum visitors fell to 22 thousand in 2010, but this was followed by a recovery to 30 thousand in 2015."], "byYear": {"2000": "50", "2005": "35", "2010": "22", "2015": "30", "2020": "44"}, "svals": {"": [50, 35, 22, 30, 44]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "1D": {"title": "Bus tickets sold", "unit": "millions", "allowed": ["2000", "2005", "2010", "2015", "2020", "50", "55", "60", "70", "80"], "series": [""], "sents": ["Bus ticket sales fell to 60 million in 2010, and this was followed by a slight decline to 55 million in 2015."], "byYear": {"2000": "80", "2005": "70", "2010": "60", "2015": "55", "2020": "50"}, "svals": {"": [80, 70, 60, 55, 50]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "2A": {"title": "Coffee sales", "unit": "$ millions", "allowed": ["2000", "2005", "2010", "2015", "2020", "30", "40", "45", "48", "62"], "series": [""], "sents": ["After rising to $62 million in 2010, coffee sales fell to $48 million in 2015."], "byYear": {"2000": "30", "2005": "45", "2010": "62", "2015": "48", "2020": "40"}, "svals": {"": [30, 45, 62, 48, 40]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "2B": {"title": "Unemployment", "unit": "%", "allowed": ["2000", "2005", "2010", "2015", "2020", "5", "6.5", "7.5", "8", "9"], "series": [""], "sents": ["After falling to 5% in 2010, unemployment rose to 6.5% in 2015."], "byYear": {"2000": "9", "2005": "7.5", "2010": "5", "2015": "6.5", "2020": "8"}, "svals": {"": [9, 7.5, 5, 6.5, 8]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "2C": {"title": "Fish catch", "unit": "thousand tonnes", "allowed": ["100", "120", "2000", "2005", "2010", "2015", "2020", "80", "90", "95"], "series": [""], "sents": ["The fish catch rose to 120 thousand tonnes in 2010, before dropping to 95 thousand in 2015."], "byYear": {"2000": "90", "2005": "100", "2010": "120", "2015": "95", "2020": "80"}, "svals": {"": [90, 100, 120, 95, 80]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "2D": {"title": "Wheat price", "unit": "$ a tonne", "allowed": ["120", "150", "160", "190", "200", "2000", "2005", "2010", "2015", "2020"], "series": [""], "sents": ["After a steady fall to $120 in 2010, the price of wheat rose to $150 in 2015."], "byYear": {"2000": "200", "2005": "160", "2010": "120", "2015": "150", "2020": "190"}, "svals": {"": [200, 160, 120, 150, 190]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "3A": {"title": "Newspaper sales", "unit": "millions", "allowed": ["2000", "2005", "2010", "2015", "2020", "24", "25", "30", "38"], "series": [""], "sents": ["Despite rising to 38 million in 2010, newspaper sales fell to 30 million in 2015."], "byYear": {"2000": "25", "2005": "30", "2010": "38", "2015": "30", "2020": "24"}, "svals": {"": [25, 30, 38, 30, 24]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "3B": {"title": "Car production", "unit": "thousands", "allowed": ["2000", "2005", "2010", "2015", "2020", "45", "55", "60", "65", "80"], "series": [""], "sents": ["Despite falling to 45 thousand in 2010, car production recovered to 55 thousand in 2015."], "byYear": {"2000": "80", "2005": "60", "2010": "45", "2015": "55", "2020": "65"}, "svals": {"": [80, 60, 45, 55, 65]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "3C": {"title": "Tourists", "unit": "millions", "allowed": ["2000", "2005", "2010", "2015", "2020", "5", "6", "6.5", "8"], "series": [""], "sents": ["Despite a considerable rise to 8 million in 2010, the number of tourists dropped to 6.5 million in 2015."], "byYear": {"2000": "5", "2005": "6", "2010": "8", "2015": "6.5", "2020": "5"}, "svals": {"": [5, 6, 8, 6.5, 5]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "3D": {"title": "Weekly rent", "unit": "$", "allowed": ["2000", "2005", "2010", "2015", "2020", "250", "275", "285", "300", "320"], "series": [""], "sents": ["Despite a decline to $250 in 2010, weekly rents rose to $285 in 2015."], "byYear": {"2000": "300", "2005": "275", "2010": "250", "2015": "285", "2020": "320"}, "svals": {"": [300, 275, 250, 285, 320]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "4A": {"title": "Internet users", "unit": "% of population", "allowed": ["20", "2000", "2005", "2010", "2015", "2020", "35", "42", "46", "50"], "series": [""], "sents": ["Internet use rose to 50% in 2010, after which it fell to 42% in 2020."], "byYear": {"2000": "20", "2005": "35", "2010": "50", "2015": "46", "2020": "42"}, "svals": {"": [20, 35, 50, 46, 42]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "4B": {"title": "Smartphone sales", "unit": "millions", "allowed": ["14", "2000", "2005", "2010", "2015", "2020", "24", "40", "5", "9"], "series": [""], "sents": ["Smartphone sales rose steadily to 14 million in 2010, after which they soared to 40 million in 2020."], "byYear": {"2000": "5", "2005": "9", "2010": "14", "2015": "24", "2020": "40"}, "svals": {"": [5, 9, 14, 24, 40]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "4C": {"title": "Bus journeys", "unit": "millions", "allowed": ["100", "2000", "2005", "2010", "2015", "2020", "70", "80", "90", "95"], "series": [""], "sents": ["Bus journeys fell to 70 million in 2010, after which they recovered to 95 million in 2020."], "byYear": {"2000": "100", "2005": "90", "2010": "70", "2015": "80", "2020": "95"}, "svals": {"": [100, 90, 70, 80, 95]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "4D": {"title": "Library members", "unit": "thousands", "allowed": ["18", "2000", "2005", "2010", "2015", "2020", "24", "30"], "series": [""], "sents": ["Library membership stayed at 30 thousand until 2010, after which it fell to 18 thousand in 2020."], "byYear": {"2000": "30", "2005": "30", "2010": "30", "2015": "24", "2020": "18"}, "svals": {"": [30, 30, 30, 24, 18]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "5A": {"title": "Solar panels installed", "unit": "thousands", "allowed": ["15", "2000", "2005", "2010", "2015", "2020", "30", "5", "55", "8"], "series": [""], "sents": ["Solar panel installations grew rapidly after 2010, reaching 55 thousand in 2020."], "byYear": {"2000": "5", "2005": "8", "2010": "15", "2015": "30", "2020": "55"}, "svals": {"": [5, 8, 15, 30, 55]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "5B": {"title": "Cinema tickets sold", "unit": "millions", "allowed": ["12", "2000", "2005", "2010", "2015", "2020", "35", "60", "80", "90"], "series": [""], "sents": ["Cinema ticket sales fell dramatically, reaching just 12 million in 2020."], "byYear": {"2000": "90", "2005": "80", "2010": "60", "2015": "35", "2020": "12"}, "svals": {"": [90, 80, 60, 35, 12]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "5C": {"title": "Home ownership", "unit": "%", "allowed": ["2000", "2005", "2010", "2015", "2020", "40", "45", "52", "58", "63"], "series": [""], "sents": ["Home ownership rose steadily, reaching 63% in 2020."], "byYear": {"2000": "40", "2005": "45", "2010": "52", "2015": "58", "2020": "63"}, "svals": {"": [40, 45, 52, 58, 63]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "5D": {"title": "Plastic waste", "unit": "thousand tonnes", "allowed": ["2000", "2005", "2010", "2015", "2020", "28", "40", "55", "68", "70"], "series": [""], "sents": ["Plastic waste declined steadily from 2005, reaching a low of 28 thousand tonnes in 2020."], "byYear": {"2000": "70", "2005": "68", "2010": "55", "2015": "40", "2020": "28"}, "svals": {"": [70, 68, 55, 40, 28]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "6A": {"title": "Wheat production", "unit": "million tonnes", "allowed": ["2000", "2005", "2010", "2015", "2020", "28", "33", "38", "42", "45"], "series": [""], "sents": ["Starting at 28 million tonnes in 2000, wheat production rose to 45 million in 2020.", "Wheat production started at 28 million tonnes in 2000, a figure that then rose to 45 million in 2020."], "byYear": {"2000": "28", "2005": "33", "2010": "38", "2015": "42", "2020": "45"}, "svals": {"": [28, 33, 38, 42, 45]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "6B": {"title": "Unemployment", "unit": "%", "allowed": ["10", "12", "2000", "2005", "2010", "2015", "2020", "5.5", "7", "8"], "series": [""], "sents": ["Starting at 12% in 2000, unemployment fell to 5.5% in 2020.", "Unemployment started at 12% in 2000, a figure that then fell to 5.5% in 2020."], "byYear": {"2000": "12", "2005": "10", "2010": "8", "2015": "7", "2020": "5.5"}, "svals": {"": [12, 10, 8, 7, 5.5]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "6C": {"title": "Tea exports", "unit": "$ millions", "allowed": ["2000", "2005", "2010", "2015", "2020", "55", "60", "70", "75", "90"], "series": [""], "sents": ["Starting at $60 million in 2000, tea exports peaked at $90 million in 2010, before falling to $55 million in 2020.", "Tea exports started at $60 million in 2000, a figure that then peaked at $90 million in 2010."], "byYear": {"2000": "60", "2005": "75", "2010": "90", "2015": "70", "2020": "55"}, "svals": {"": [60, 75, 90, 70, 55]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "6D": {"title": "Population of Redford", "unit": "thousands", "allowed": ["15", "16", "20", "2000", "2005", "2010", "2015", "2020", "26"], "series": [""], "sents": ["Starting at 15 thousand in 2000, the population of Redford stayed almost stable until 2010 and then rose to 26 thousand in 2020.", "The population of Redford started at 15 thousand in 2000, a figure that then rose to 26 thousand in 2020."], "byYear": {"2000": "15", "2005": "15", "2010": "16", "2015": "20", "2020": "26"}, "svals": {"": [15, 15, 16, 20, 26]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "8A": {"title": "Rail and air passengers", "unit": "millions", "allowed": ["18", "20", "2000", "2005", "2010", "2015", "2020", "24", "30", "36", "40", "42"], "series": ["Rail", "Air"], "sents": ["While rail travel rose steadily, air travel declined."], "byYear": {}, "svals": {"Rail": [20, 24, 30, 36, 42], "Air": [40, 36, 30, 24, 18]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "8B": {"title": "Cinema and streaming", "unit": "millions", "allowed": ["15", "2000", "2005", "2010", "2015", "2020", "30", "35", "40", "5", "55", "60", "70", "80", "90"], "series": ["Streaming", "Cinema"], "sents": ["While the number of streaming subscribers soared, that of cinema-goers fell sharply."], "byYear": {}, "svals": {"Streaming": [5, 15, 35, 60, 90], "Cinema": [80, 70, 55, 40, 30]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "8C": {"title": "Full-time work", "unit": "%", "allowed": ["2000", "2005", "2010", "2015", "2020", "50", "54", "58", "62", "66", "75", "78", "80", "83", "85"], "series": ["Women", "Men"], "sents": ["While the figure for women rose, that for men fell."], "byYear": {}, "svals": {"Women": [50, 54, 58, 62, 66], "Men": [85, 83, 80, 78, 75]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "8D": {"title": "City and rural population", "unit": "millions", "allowed": ["2000", "2005", "2010", "2015", "2020", "30", "33", "35", "36", "38", "40", "44", "52", "60"], "series": ["City", "Rural"], "sents": ["While the city population grew, that of rural areas shrank."], "byYear": {}, "svals": {"City": [30, 36, 44, 52, 60], "Rural": [40, 38, 35, 33, 30]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "9A": {"title": "Tea sales", "unit": "million cups", "allowed": ["2000", "2005", "2010", "2015", "2020", "40", "42", "50", "55", "70"], "series": [""], "sents": ["Tea sales rose to 70 million cups in 2010 but then fell to 42 million in 2020."], "byYear": {"2000": "40", "2005": "55", "2010": "70", "2015": "50", "2020": "42"}, "svals": {"": [40, 55, 70, 50, 42]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "9B": {"title": "Bread price", "unit": "$", "allowed": ["1", "1.2", "1.5", "1.7", "2", "2000", "2005", "2010", "2015", "2020"], "series": [""], "sents": ["The price of bread increased to $1.50 in 2010 and then rose to $2.00 in 2020."], "byYear": {"2000": "1", "2005": "1.2", "2010": "1.5", "2015": "1.7", "2020": "2"}, "svals": {"": [1.0, 1.2, 1.5, 1.7, 2.0]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "9C": {"title": "Fruit exports", "unit": "thousand tonnes", "allowed": ["2000", "2005", "2010", "2015", "2020", "38", "50", "52", "60", "70"], "series": [""], "sents": ["Fruit exports fell to 38 thousand tonnes in 2010 but then recovered to 70 thousand in 2020."], "byYear": {"2000": "60", "2005": "50", "2010": "38", "2015": "52", "2020": "70"}, "svals": {"": [60, 50, 38, 52, 70]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "9D": {"title": "Fast-food sales", "unit": "millions", "allowed": ["2000", "2005", "2010", "2015", "2020", "25", "26", "40", "55"], "series": [""], "sents": ["Fast-food sales remained stable at about 25 million until 2010 and then soared to 55 million in 2020."], "byYear": {"2000": "25", "2005": "25", "2010": "26", "2015": "40", "2020": "55"}, "svals": {"": [25, 25, 26, 40, 55]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "10A": {"title": "Bus and train passengers", "unit": "millions", "allowed": ["10", "11", "12", "13", "14", "20", "2000", "2005", "2010", "2015", "2020", "22", "25", "28", "30"], "series": ["Bus", "Train"], "sents": ["Bus and train passenger numbers both rose, with the former seeing the bigger increase."], "byYear": {}, "svals": {"Bus": [20, 22, 25, 28, 30], "Train": [10, 11, 12, 13, 14]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "10B": {"title": "Coffee and tea consumption", "unit": "kg per person", "allowed": ["10", "12", "2000", "2005", "2010", "2015", "2020", "5", "6", "6.5", "7", "7.5", "8", "9"], "series": ["Coffee", "Tea"], "sents": ["Coffee and tea consumption both fell, with the former seeing the more noticeable decline."], "byYear": {}, "svals": {"Coffee": [12, 10, 9, 7, 5], "Tea": [8, 7.5, 7, 6.5, 6]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "10C": {"title": "Electric and hybrid cars sold", "unit": "thousands", "allowed": ["10", "12", "20", "2000", "2005", "2010", "2015", "2020", "25", "28", "35", "42", "5", "50", "90"], "series": ["Electric", "Hybrid"], "sents": ["Sales of electric and hybrid cars both grew, with the figure for electric cars seeing the bigger rise."], "byYear": {}, "svals": {"Electric": [5, 12, 25, 50, 90], "Hybrid": [10, 20, 28, 35, 42]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "10D": {"title": "Primary and secondary pupils", "unit": "thousands", "allowed": ["2000", "2005", "2010", "2015", "2020", "60", "64", "65", "66", "67", "69", "70", "76", "80"], "series": ["Primary", "Secondary"], "sents": ["The number of primary and secondary pupils both declined, with the figure for primary pupils seeing the more noticeable fall."], "byYear": {}, "svals": {"Primary": [80, 76, 70, 64, 60], "Secondary": [70, 69, 67, 66, 65]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "L1": {"title": "Ice-cream sales", "unit": "thousands", "allowed": ["2000", "2005", "2010", "2015", "2020", "30", "36", "38", "44", "52"], "series": [""], "sents": ["Ice-cream sales rose to 52 thousand in 2010, but this was followed by a drop to 44 thousand in 2015."], "byYear": {"2000": "30", "2005": "38", "2010": "52", "2015": "44", "2020": "36"}, "svals": {"": [30, 38, 52, 44, 36]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "L2": {"title": "Gym members", "unit": "thousands", "allowed": ["2000", "2005", "2010", "2015", "2020", "40", "47", "48", "52", "60"], "series": [""], "sents": ["After rising to 60 thousand in 2010, the number of gym members fell to 52 thousand in 2015."], "byYear": {"2000": "40", "2005": "48", "2010": "60", "2015": "52", "2020": "47"}, "svals": {"": [40, 48, 60, 52, 47]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "L3": {"title": "Bike sales", "unit": "thousands", "allowed": ["2000", "2005", "2010", "2015", "2020", "50", "58", "62", "66", "70"], "series": [""], "sents": ["Despite falling to 50 thousand in 2010, bike sales recovered to 58 thousand in 2015."], "byYear": {"2000": "70", "2005": "62", "2010": "50", "2015": "58", "2020": "66"}, "svals": {"": [70, 62, 50, 58, 66]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "L4": {"title": "Tablet sales", "unit": "millions", "allowed": ["11", "14", "18", "2000", "2005", "2010", "2015", "2020", "4", "9"], "series": [""], "sents": ["Tablet sales rose to 18 million in 2010, after which they fell to 11 million in 2020."], "byYear": {"2000": "4", "2005": "9", "2010": "18", "2015": "14", "2020": "11"}, "svals": {"": [4, 9, 18, 14, 11]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "L5": {"title": "Rice exports", "unit": "thousand tonnes", "allowed": ["20", "2000", "2005", "2010", "2015", "2020", "26", "33", "41", "50"], "series": [""], "sents": ["Rice exports grew steadily, reaching 50 thousand tonnes in 2020."], "byYear": {"2000": "20", "2005": "26", "2010": "33", "2015": "41", "2020": "50"}, "svals": {"": [20, 26, 33, 41, 50]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "L6": {"title": "Electricity use", "unit": "units", "allowed": ["100", "112", "125", "140", "160", "2000", "2005", "2010", "2015", "2020"], "series": [""], "sents": ["Starting at 100 units in 2000, electricity use rose to 160 in 2020.", "Electricity use started at 100 units in 2000, a figure that then rose to 160 in 2020."], "byYear": {"2000": "100", "2005": "112", "2010": "125", "2015": "140", "2020": "160"}, "svals": {"": [100, 112, 125, 140, 160]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "L8": {"title": "Laptop and desktop sales", "unit": "millions", "allowed": ["10", "12", "2000", "2005", "2010", "2015", "2020", "40", "55"], "series": ["Laptop", "Desktop"], "sents": ["While laptop sales rose, that of desktops fell."], "byYear": {}, "svals": {"Laptop": [10, 18, 30, 42, 55], "Desktop": [40, 34, 26, 18, 12]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "L9": {"title": "Pizza orders", "unit": "thousands", "allowed": ["2000", "2005", "2010", "2015", "2020", "30", "38", "42", "55"], "series": [""], "sents": ["Pizza orders rose to 55 thousand in 2010 but then fell to 30 thousand in 2020."], "byYear": {"2000": "30", "2005": "42", "2010": "55", "2015": "38", "2020": "30"}, "svals": {"": [30, 42, 55, 38, 30]}, "years": ["2000", "2005", "2010", "2015", "2020"]}, "L10": {"title": "Cycling and walking trips", "unit": "millions", "allowed": ["20", "2000", "2005", "2010", "2015", "2020", "29", "30", "5"], "series": ["Cycling", "Walking"], "sents": ["Cycling and walking trips both rose, with the former seeing the bigger increase."], "byYear": {}, "svals": {"Cycling": [5, 8, 14, 22, 30], "Walking": [20, 22, 25, 27, 29]}, "years": ["2000", "2005", "2010", "2015", "2020"]}}, "graph_items": [{"graph": "1A", "group": 1, "n": 1, "groupLabel": "Structure 1 · and / but this was followed by", "inputs": [{"label": "Use but or and?", "pats": ["s1but"], "model": "The number of cinema visitors rose to 20 million in 2010, but this was followed by a fall to 14 million in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "1B", "group": 1, "n": 1, "groupLabel": "Structure 1 · and / but this was followed by", "inputs": [{"label": "Use but or and?", "pats": ["s1and"], "model": "Online orders rose to 40 thousand in 2010, and this was followed by a considerable rise to 62 thousand in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "1C", "group": 1, "n": 1, "groupLabel": "Structure 1 · and / but this was followed by", "inputs": [{"label": "Use but or and?", "pats": ["s1but"], "model": "The number of museum visitors fell to 22 thousand in 2010, but this was followed by a recovery to 30 thousand in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "1D", "group": 1, "n": 1, "groupLabel": "Structure 1 · and / but this was followed by", "inputs": [{"label": "Use but or and?", "pats": ["s1and"], "model": "Bus ticket sales fell to 60 million in 2010, and this was followed by a slight decline to 55 million in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "2A", "group": 2, "n": 2, "groupLabel": "Structure 2 · After / Before + -ing", "inputs": [{"label": "After + -ing", "pats": ["s2aing"], "model": "After rising to $62 million in 2010, coffee sales fell to $48 million in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "2B", "group": 2, "n": 2, "groupLabel": "Structure 2 · After / Before + -ing", "inputs": [{"label": "After + -ing", "pats": ["s2aing"], "model": "After falling to 5% in 2010, unemployment rose to 6.5% in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "2C", "group": 2, "n": 2, "groupLabel": "Structure 2 · After / Before + -ing", "inputs": [{"label": "Before + -ing", "pats": ["s2bing"], "model": "The fish catch rose to 120 thousand tonnes in 2010, before dropping to 95 thousand in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "2D", "group": 2, "n": 2, "groupLabel": "Structure 2 · After / Before + -ing", "inputs": [{"label": "After + noun", "pats": ["s2anoun"], "model": "After a steady fall to $120 in 2010, the price of wheat rose to $150 in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "3A", "group": 3, "n": 3, "groupLabel": "Structure 3 · Despite", "inputs": [{"label": "Despite + -ing", "pats": ["s3ing"], "model": "Despite rising to 38 million in 2010, newspaper sales fell to 30 million in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "3B", "group": 3, "n": 3, "groupLabel": "Structure 3 · Despite", "inputs": [{"label": "Despite + -ing", "pats": ["s3ing"], "model": "Despite falling to 45 thousand in 2010, car production recovered to 55 thousand in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "3C", "group": 3, "n": 3, "groupLabel": "Structure 3 · Despite", "inputs": [{"label": "Despite + noun", "pats": ["s3noun"], "model": "Despite a considerable rise to 8 million in 2010, the number of tourists dropped to 6.5 million in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "3D", "group": 3, "n": 3, "groupLabel": "Structure 3 · Despite", "inputs": [{"label": "Despite + noun", "pats": ["s3noun"], "model": "Despite a decline to $250 in 2010, weekly rents rose to $285 in 2015.", "minNums": 3}], "nums": "graph"}, {"graph": "4A", "group": 4, "n": 4, "groupLabel": "Structure 4 · , after which", "inputs": [{"label": ", after which", "pats": ["s4"], "model": "Internet use rose to 50% in 2010, after which it fell to 42% in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "4B", "group": 4, "n": 4, "groupLabel": "Structure 4 · , after which", "inputs": [{"label": ", after which", "pats": ["s4"], "model": "Smartphone sales rose steadily to 14 million in 2010, after which they soared to 40 million in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "4C", "group": 4, "n": 4, "groupLabel": "Structure 4 · , after which", "inputs": [{"label": ", after which", "pats": ["s4"], "model": "Bus journeys fell to 70 million in 2010, after which they recovered to 95 million in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "4D", "group": 4, "n": 4, "groupLabel": "Structure 4 · , after which", "inputs": [{"label": ", after which", "pats": ["s4"], "model": "Library membership stayed at 30 thousand until 2010, after which it fell to 18 thousand in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "5A", "group": 5, "n": 5, "groupLabel": "Structure 5 · , reaching", "inputs": [{"label": ", reaching", "pats": ["s5"], "model": "Solar panel installations grew rapidly after 2010, reaching 55 thousand in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "5B", "group": 5, "n": 5, "groupLabel": "Structure 5 · , reaching", "inputs": [{"label": ", reaching", "pats": ["s5"], "model": "Cinema ticket sales fell dramatically, reaching just 12 million in 2020.", "minNums": 2}], "nums": "graph"}, {"graph": "5C", "group": 5, "n": 5, "groupLabel": "Structure 5 · , reaching", "inputs": [{"label": ", reaching", "pats": ["s5"], "model": "Home ownership rose steadily, reaching 63% in 2020.", "minNums": 2}], "nums": "graph"}, {"graph": "5D", "group": 5, "n": 5, "groupLabel": "Structure 5 · , reaching", "inputs": [{"label": ", reaching", "pats": ["s5"], "model": "Plastic waste declined steadily from 2005, reaching a low of 28 thousand tonnes in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "6A", "group": 6, "n": 6, "groupLabel": "Structures 6 and 7 · Starting at / started at, a figure that then", "inputs": [{"label": "Structure 6 · Starting at …", "pats": ["s6"], "model": "Starting at 28 million tonnes in 2000, wheat production rose to 45 million in 2020.", "minNums": 3}, {"label": "Structure 7 · … started at …, a figure that then …", "pats": ["s7"], "model": "Wheat production started at 28 million tonnes in 2000, a figure that then rose to 45 million in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "6B", "group": 6, "n": 6, "groupLabel": "Structures 6 and 7 · Starting at / started at, a figure that then", "inputs": [{"label": "Structure 6 · Starting at …", "pats": ["s6"], "model": "Starting at 12% in 2000, unemployment fell to 5.5% in 2020.", "minNums": 3}, {"label": "Structure 7 · … started at …, a figure that then …", "pats": ["s7"], "model": "Unemployment started at 12% in 2000, a figure that then fell to 5.5% in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "6C", "group": 6, "n": 6, "groupLabel": "Structures 6 and 7 · Starting at / started at, a figure that then", "inputs": [{"label": "Structure 6 · Starting at …", "pats": ["s6"], "model": "Starting at $60 million in 2000, tea exports peaked at $90 million in 2010, before falling to $55 million in 2020.", "minNums": 3}, {"label": "Structure 7 · … started at …, a figure that then …", "pats": ["s7"], "model": "Tea exports started at $60 million in 2000, a figure that then peaked at $90 million in 2010.", "minNums": 3}], "nums": "graph"}, {"graph": "6D", "group": 6, "n": 6, "groupLabel": "Structures 6 and 7 · Starting at / started at, a figure that then", "inputs": [{"label": "Structure 6 · Starting at …", "pats": ["s6"], "model": "Starting at 15 thousand in 2000, the population of Redford stayed almost stable until 2010 and then rose to 26 thousand in 2020.", "minNums": 3}, {"label": "Structure 7 · … started at …, a figure that then …", "pats": ["s7"], "model": "The population of Redford started at 15 thousand in 2000, a figure that then rose to 26 thousand in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "8A", "group": 8, "n": 8, "groupLabel": "Structure 8 · While … , that of / for …", "inputs": [{"label": "While … , that of / for …", "pats": ["s8"], "model": "While rail travel rose steadily, air travel declined.", "minNums": 0}], "nums": null, "kw": [["rail", "air"]]}, {"graph": "8B", "group": 8, "n": 8, "groupLabel": "Structure 8 · While … , that of / for …", "inputs": [{"label": "While … , that of / for …", "pats": ["s8"], "model": "While the number of streaming subscribers soared, that of cinema-goers fell sharply.", "minNums": 0}], "nums": null, "kw": [["streaming", "cinema"]]}, {"graph": "8C", "group": 8, "n": 8, "groupLabel": "Structure 8 · While … , that of / for …", "inputs": [{"label": "While … , that of / for …", "pats": ["s8"], "model": "While the figure for women rose, that for men fell.", "minNums": 0}], "nums": null, "kw": [["women", "men"]]}, {"graph": "8D", "group": 8, "n": 8, "groupLabel": "Structure 8 · While … , that of / for …", "inputs": [{"label": "While … , that of / for …", "pats": ["s8"], "model": "While the city population grew, that of rural areas shrank.", "minNums": 0}], "nums": null, "kw": [["city|urban", "rural"]]}, {"graph": "9A", "group": 9, "n": 9, "groupLabel": "Structure 9 · and / but (then) + verb", "inputs": [{"label": "and / but (then) + verb", "pats": ["s9"], "model": "Tea sales rose to 70 million cups in 2010 but then fell to 42 million in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "9B", "group": 9, "n": 9, "groupLabel": "Structure 9 · and / but (then) + verb", "inputs": [{"label": "and / but (then) + verb", "pats": ["s9"], "model": "The price of bread increased to $1.50 in 2010 and then rose to $2.00 in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "9C", "group": 9, "n": 9, "groupLabel": "Structure 9 · and / but (then) + verb", "inputs": [{"label": "and / but (then) + verb", "pats": ["s9"], "model": "Fruit exports fell to 38 thousand tonnes in 2010 but then recovered to 70 thousand in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "9D", "group": 9, "n": 9, "groupLabel": "Structure 9 · and / but (then) + verb", "inputs": [{"label": "and / but (then) + verb", "pats": ["s9"], "model": "Fast-food sales remained stable at about 25 million until 2010 and then soared to 55 million in 2020.", "minNums": 3}], "nums": "graph"}, {"graph": "10A", "group": 10, "n": 10, "groupLabel": "Structure 10 · , with the former seeing", "inputs": [{"label": ", with the former seeing", "pats": ["s10"], "model": "Bus and train passenger numbers both rose, with the former seeing the bigger increase.", "minNums": 0}], "nums": null, "kw": [["bus", "train"]], "bigger": "bus"}, {"graph": "10B", "group": 10, "n": 10, "groupLabel": "Structure 10 · , with the former seeing", "inputs": [{"label": ", with the former seeing", "pats": ["s10"], "model": "Coffee and tea consumption both fell, with the former seeing the more noticeable decline.", "minNums": 0}], "nums": null, "kw": [["coffee", "tea"]], "bigger": "coffee"}, {"graph": "10C", "group": 10, "n": 10, "groupLabel": "Structure 10 · , with the former seeing", "inputs": [{"label": ", with the former seeing", "pats": ["s10"], "model": "Sales of electric and hybrid cars both grew, with the figure for electric cars seeing the bigger rise.", "minNums": 0}], "nums": null, "kw": [["electric", "hybrid"]], "bigger": "electric"}, {"graph": "10D", "group": 10, "n": 10, "groupLabel": "Structure 10 · , with the former seeing", "inputs": [{"label": ", with the former seeing", "pats": ["s10"], "model": "The number of primary and secondary pupils both declined, with the figure for primary pupils seeing the more noticeable fall.", "minNums": 0}], "nums": null, "kw": [["primary", "secondary"]], "bigger": "primary"}], "q4a": [{"prompt": "The figure for Spain climbed sharply in 2004, reaching around 36%.", "ans": "5"}, {"prompt": "Despite a slight rise in 1992, the Dutch figure fell to 4.4% in 1996.", "ans": "3"}, {"prompt": "Starting at 7% in 1973, car ownership rose steadily to 78% in 2003.", "ans": "6"}, {"prompt": "Production stood at 27 million tonnes in 2008, after which it collapsed to 16.5 million.", "ans": "4"}, {"prompt": "While rail travel grew, air travel fell.", "ans": "8"}, {"prompt": "Ferry use rose to about 11% in 2004 and this was followed by a fall to 7%.", "ans": "1"}], "q4b": [{"prompt": "Train passengers: 41.5 million in 2002, 36 million in 2003. <b>(before + -ing)</b>", "pats": ["s2bing"], "model": "The number of passengers rose to 41.5 million in 2002, before dropping to 36 million in 2003.", "nums": "model", "overlap": 0.4, "n": 2}, {"prompt": "Female MPs in Italy: 2% in 2000, 22.5% in 2008. <b>(Starting at &hellip;)</b>", "pats": ["s6"], "model": "Starting at 2% in 2000, the percentage of female MPs in Italy rose dramatically to 22.5% in 2008.", "nums": "model", "overlap": 0.4, "n": 6}, {"prompt": "Ferry use: reached a high of about 11% in 2004, then 7% in 2009. <b>(after which)</b>", "pats": ["s4"], "model": "Ferry use reached a high of about 11% in 2004, after which it dropped to 7%.", "nums": "model", "overlap": 0.4, "n": 4}, {"prompt": "Rail and coach travel went up; air travel went down. <b>(While &hellip;)</b>", "pats": ["s8"], "model": "While rail and coach travel became more popular, air travel declined.", "nums": "model", "overlap": 0.4, "n": 8}, {"prompt": "Two-car households rose from under 7% to 18%; three-car households rose from 3% to 9%. <b>(with the former seeing &hellip;)</b>", "pats": ["s10", "former"], "model": "The proportion of both two-car and three-car households grew, with the former seeing the bigger rise in percentage points.", "nums": "model", "overlap": 0.4, "n": 10}], "q4c": [{"prompt": "Imports dropped sharply to 3 million tonnes, which was the lowest figure in 40 years.", "pats": ["nowhich"], "model": "Imports dropped sharply to 3 million tonnes, the lowest figure in 40 years.", "nums": "model", "overlap": 0.75}, {"prompt": "Sales rose from 20,000 to 45,000, which was more than double the 1990 figure.", "pats": ["nowhich"], "model": "Sales rose from 20,000 to 45,000, more than double the 1990 figure.", "nums": "model", "overlap": 0.75}, {"prompt": "Exports soared in 2005, which brought them to 9 billion.", "pats": ["nowhich"], "model": "Exports soared in 2005, bringing them to 9 billion.", "nums": "model", "overlap": 0.75}, {"prompt": "Unemployment fell by 2%, which left it at 6%.", "pats": ["nowhich"], "model": "Unemployment fell by 2%, leaving it at 6%.", "nums": "model", "overlap": 0.75}, {"prompt": "The cost of rent reached $900 in June, which was a record high.", "pats": ["nowhich"], "model": "The cost of rent reached $900 in June, a record high.", "nums": "model", "overlap": 0.75}, {"prompt": "Visitor numbers climbed to 2 million, which was twice the 2000 figure.", "pats": ["nowhich"], "model": "Visitor numbers climbed to 2 million, twice the 2000 figure.", "nums": "model", "overlap": 0.75}, {"prompt": "Car use remained stable at 50%, which corresponded with a dip in rail use.", "pats": ["nowhich"], "model": "Car use remained stable at 50%, corresponding with a dip in rail use.", "nums": "model", "overlap": 0.75}, {"prompt": "The number of members rose to 12,000, which exceeded the number of non-members.", "pats": ["nowhich"], "model": "The number of members rose to 12,000, exceeding the number of non-members.", "nums": "model", "overlap": 0.75}], "drillsA": [{"n": 1, "title": "&hellip; and / but this was followed by + (adjective) + noun", "formula": "X + change, <b>and / but this was followed by</b> a(n) (adj.) noun", "rule": "Use <b>and</b> for the same direction, <b>but</b> for opposite directions.", "worked": ["The number of male prisoners was 18,000 in 1921. Then it plunged to 10,000 in 1931.", "The number of male prisoners was 18,000 in 1921, and this was followed by a plunge to 10,000 in 1931."], "items": [{"prompt": "Accountants rose to 28,000 in 2010. Then they fell back to 22,000 in 2011. <i>(opposite directions)</i>", "pats": ["s1but"], "model": "The number of accountants rose to 28,000 in 2010, but this was followed by a fall back to 22,000 in 2011.", "nums": "model", "overlap": 0.4, "n": 1}, {"prompt": "The proportion of households with one car fell to 37% in 1985. Then it recovered to 44% by 2005. <i>(opposite directions)</i>", "pats": ["s1but"], "model": "The proportion of households with one car fell to 37% in 1985, but this was followed by a recovery to 44% by 2005.", "nums": "model", "overlap": 0.4, "n": 1}, {"prompt": "The proportion of households with no car fell to 25% in 1985. Then it declined more slowly to just over 21% in 2005. <i>(same direction)</i>", "pats": ["s1and"], "model": "The proportion of households with no car fell to 25% in 1985, and this was followed by a slower decline to just over 21% in 2005.", "nums": "model", "overlap": 0.4, "n": 1}]}, {"n": 2, "title": "After / Before + -ing (or + noun)", "formula": "<b>After</b> + -ing, X + change &nbsp;|&nbsp; X + change, <b>before</b> + -ing", "rule": "The -ing form needs the same subject in both parts.", "worked": ["The female prison population fell steeply to about 580 in 1941. Then it recovered to 1,250 in 1961.", "After falling steeply to about 580 in 1941, the female prison population recovered to 1,250 in 1961."], "items": [{"prompt": "<b>(After + -ing)</b> Natural gas production reached 47 units in 1991. Then it rose rapidly to 100 units in 2000.", "pats": ["s2aing"], "model": "After reaching 47 units in 1991, natural gas production rose rapidly to 100 units in 2000.", "nums": "model", "overlap": 0.4, "n": 2}, {"prompt": "<b>(Before + -ing)</b> Country B&rsquo;s production rose to 50 films in 2008. Then it jumped to 70 in 2009.", "pats": ["s2bing"], "model": "Country B’s production rose to 50 films in 2008, before jumping to 70 in 2009.", "nums": "model", "overlap": 0.4, "n": 2}, {"prompt": "<b>(After + noun)</b> The price of gasoline in State A rose steadily to $1.40 in 2008. Then it fell sharply to $0.75 in 2009.", "pats": ["s2anoun"], "model": "After a steady rise to $1.40 in 2008, the price of gasoline in State A fell sharply to $0.75 in 2009.", "nums": "model", "overlap": 0.4, "n": 2}]}, {"n": 3, "title": "Despite + -ing (or + noun)", "formula": "<b>Despite</b> + -ing / noun, X + <i>opposite</i> change", "rule": "The two changes must be opposite.", "worked": ["Accountants rose to a peak of 28,000 in 2010. Then they fell to 22,000 in 2011.", "Despite rising to a peak of 28,000 in 2010, the number of accountants fell to 22,000 in 2011."], "items": [{"prompt": "US energy output rose to a peak of about 1,640 megawatts in 1990. Then it slipped to 1,500 in 2000.", "pats": ["s3ing"], "model": "Despite rising to a peak of about 1,640 megawatts in 1990, US energy output slipped to 1,500 in 2000.", "nums": "model", "overlap": 0.4, "n": 3}, {"prompt": "<b>(Despite + noun)</b> Petrol prices in State A rose to $1.20 in 2008. Then they dropped to $0.55 in 2009.", "pats": ["s3noun"], "model": "Despite a rise to $1.20 in 2008, petrol prices in State A dropped to $0.55 in 2009.", "nums": "model", "overlap": 0.4, "n": 3}, {"prompt": "Country D&rsquo;s output dropped to 10 films in 2008. Then it recovered to about 14.5 in 2009.", "pats": ["s3ing"], "model": "Despite dropping to 10 films in 2008, Country D’s output recovered to about 14.5 in 2009.", "nums": "model", "overlap": 0.4, "n": 3}]}, {"n": 4, "title": "&hellip;, after which + X + change", "formula": "X + change, <b>after which</b> it + change", "rule": "A comma before <i>after which</i>.", "worked": ["The number of software engineers increased to 21,000 in 2011. Then it dropped to 17,000 in 2012.", "The number of software engineers increased to 21,000 in 2011, after which it dropped to 17,000 in 2012."], "items": [{"prompt": "India&rsquo;s share of the world&rsquo;s population rose to 19% in 2000. Then it is projected to reach 21% in 2050.", "pats": ["s4"], "model": "India’s share of the world’s population rose to 19% in 2000, after which it is projected to reach 21% in 2050.", "nums": "model", "overlap": 0.4, "n": 4}, {"prompt": "Country A made 88 films in 2008. Then its output declined to 80 in 2009.", "pats": ["s4"], "model": "Country A made 88 films in 2008, after which its output declined to 80 in 2009.", "nums": "model", "overlap": 0.4, "n": 4}, {"prompt": "Coal production fell abruptly to 37 units in 1984. Then it partially recovered to 63 units in 1986.", "pats": ["s4"], "model": "Coal production fell abruptly to 37 units in 1984, after which it partially recovered to 63 units in 1986.", "nums": "model", "overlap": 0.4, "n": 4}]}, {"n": 5, "title": "X + change, reaching + number", "formula": "X + change, <b>reaching</b> + figure", "rule": "Never <i>which reaching</i>. Never a second verb without <i>and</i>.", "worked": ["Denmark&rsquo;s output expanded far faster. It reached about 1,640 megawatts in 2000.", "Denmark&rsquo;s output expanded far faster, reaching about 1,640 megawatts in 2000."], "items": [{"prompt": "India&rsquo;s output rose sharply after 1990. It reached 1,200 megawatts in 2000.", "pats": ["s5"], "model": "India’s output rose sharply after 1990, reaching 1,200 megawatts in 2000.", "nums": "model", "overlap": 0.4, "n": 5}, {"prompt": "The proportion of three-car households tripled. It reached 9% in 2005.", "pats": ["s5"], "model": "The proportion of three-car households tripled, reaching 9% in 2005.", "nums": "model", "overlap": 0.4, "n": 5}, {"prompt": "The employment rate for women aged 26&ndash;34 rose steadily. It reached nearly 79% in 2011.", "pats": ["s5"], "model": "The employment rate for women aged 26–34 rose steadily, reaching nearly 79% in 2011.", "nums": "model", "overlap": 0.4, "n": 5}]}, {"n": 6, "title": "Starting at (number), X + change", "formula": "<b>Starting at</b> + figure, X + change", "rule": "X (the thing that started) must come right after the comma.", "worked": ["China&rsquo;s share was 26% in 1950. It fell to 24% in 2000.", "Starting at 26% in 1950, China&rsquo;s share fell to 24% in 2000."], "items": [{"prompt": "Coal production was about 79 units in 1981. It dropped to 37 units in 1984.", "pats": ["s6"], "model": "Starting at about 79 units in 1981, coal production dropped to 37 units in 1984.", "nums": "model", "overlap": 0.4, "n": 6}, {"prompt": "The employment rate for Belgian women was 63% in 1970. It dropped to just 8% in 2000.", "pats": ["s6"], "model": "Starting at 63% in 1970, the employment rate for Belgian women dropped to just 8% in 2000.", "nums": "model", "overlap": 0.4, "n": 6}, {"prompt": "The number of computer programmers was just 2,000 in 2009. It fluctuated and then reached 5,000 in 2012.", "pats": ["s6"], "model": "Starting at just 2,000 in 2009, the number of computer programmers fluctuated and then reached 5,000 in 2012.", "nums": "model", "overlap": 0.4, "n": 6}]}, {"n": 7, "title": "X started at (number), a figure that then + change", "formula": "X <b>started at</b> + figure, <b>a figure that then</b> + verb", "rule": "Same meaning as Structure 6, but the subject comes first.", "worked": ["The employment rate for men aged 26&ndash;34 was about 92% in 1976. It then declined slowly to 88% in 2011.", "The employment rate for men aged 26&ndash;34 started at about 92% in 1976, a figure that then declined slowly to 88% in 2011."], "items": [{"prompt": "Natural gas production was 37 units in 1981. It then grew to 47 units in 1991.", "pats": ["s7"], "model": "Natural gas production started at 37 units in 1981, a figure that then grew to 47 units in 1991.", "nums": "model", "overlap": 0.4, "n": 7}, {"prompt": "Germany&rsquo;s output was 400 megawatts in 1985. It then rose to about 900 megawatts in 2000.", "pats": ["s7"], "model": "Germany’s output started at 400 megawatts in 1985, a figure that then rose to about 900 megawatts in 2000.", "nums": "model", "overlap": 0.4, "n": 7}, {"prompt": "The price of gasoline in State A was $0.80 in 2005. It then rose to $1.40 in 2008.", "pats": ["s7"], "model": "The price of gasoline in State A started at $0.80 in 2005, a figure that then rose to $1.40 in 2008.", "nums": "model", "overlap": 0.4, "n": 7}]}, {"n": 8, "title": "While X + change, Y + change", "formula": "<b>While</b> X + verb, Y / <b>that for</b> Y + <i>different</i> verb", "rule": "<i>While</i> always shows contrast. Use <i>that for / those for</i> to avoid repeating the noun.", "worked": ["The male prison population rose significantly. The female prison population ended up well below its starting level.", "While the male prison population rose significantly, the female population ended up well below its starting level."], "items": [{"prompt": "The employment rate for women aged 26&ndash;34 rose. The employment rate for men aged 26&ndash;34 fell. <i>(use that for)</i>", "pats": ["s8", "s8that"], "model": "While the employment rate for women aged 26–34 rose, that for men aged 26–34 fell.", "nums": "model", "overlap": 0.4, "n": 8}, {"prompt": "The proportion of households without a car fell sharply. The proportion of households with two cars grew. <i>(use that of)</i>", "pats": ["s8", "s8that"], "model": "While the proportion of households without a car fell sharply, that of households with two cars grew.", "nums": "model", "overlap": 0.4, "n": 8}, {"prompt": "India&rsquo;s share of the world&rsquo;s population is expected to rise. China&rsquo;s share is expected to fall. <i>(use that of)</i>", "pats": ["s8", "s8that"], "model": "While India’s share of the world’s population is expected to rise, that of China is expected to fall.", "nums": "model", "overlap": 0.4, "n": 8}]}, {"n": 9, "title": "X + change and / but (then) + verb", "formula": "X + verb + <b>and / but (then)</b> + verb", "rule": "Same subject, no new subject after <i>and / but</i>.", "worked": ["Country E&rsquo;s output was 10 films in 2007. It crept up to 12 films by 2009.", "Country E made 10 films in 2007 and then crept up to 12 by 2009."], "items": [{"prompt": "Petroleum production fell to about 100 units in 1991. Then it climbed to a peak of roughly 145 in 1999.", "pats": ["s9"], "model": "Petroleum production fell to about 100 units in 1991 but then climbed to a peak of roughly 145 in 1999.", "nums": "model", "overlap": 0.4, "n": 9}, {"prompt": "The USA&rsquo;s share of the world&rsquo;s population was 10% in 1950. Then it declined to 7% in 2000.", "pats": ["s9"], "model": "The USA’s share of the world’s population was 10% in 1950 and then declined to 7% in 2000.", "nums": "model", "overlap": 0.4, "n": 9}, {"prompt": "Japan&rsquo;s share fell to 2.5% in 2000. Then it is forecast to decline further to 2% in 2050.", "pats": ["s9"], "model": "Japan’s share fell to 2.5% in 2000 and is forecast to decline further to 2% in 2050.", "nums": "model", "overlap": 0.4, "n": 9}]}, {"n": 10, "title": "X and Y + change, with the former seeing a bigger change", "formula": "X and Y + verb, <b>with the former / the figure for X seeing</b> a bigger + noun", "rule": "<i>The former</i> = first one mentioned. <i>The latter</i> = second.", "worked": ["Countries B and C both increased their output. The rise in Country B (48 to 70 films) was bigger than in Country C (8 to 19).", "Countries B and C both increased their output, with the former seeing the bigger rise."], "items": [{"prompt": "Employment among Belgian men and Belgian women both fell. The fall for women (63% to 8%) was bigger. <i>(use the figure for)</i>", "pats": ["s10", "figfor"], "model": "Employment among Belgian men and women both fell, with the figure for women seeing the bigger fall.", "nums": "model", "overlap": 0.4, "n": 10}, {"prompt": "Energy output in Denmark and in India both rose. Denmark&rsquo;s rise was bigger. <i>(use the former)</i>", "pats": ["s10", "former"], "model": "Energy output in Denmark and India both rose, with the former seeing the bigger increase.", "nums": "model", "overlap": 0.4, "n": 10}, {"prompt": "Employment among men aged 18&ndash;25 and men aged 26&ndash;34 both fell. The fall was bigger for the younger group (75% to 68%). <i>(use the former)</i>", "pats": ["s10", "former"], "model": "Employment among men aged 18–25 and 26–34 both fell, with the former seeing the bigger fall.", "nums": "model", "overlap": 0.4, "n": 10}]}], "switch": [{"prompt": "<b>(7 &rarr; 6)</b> The employment rate for women aged 18&ndash;25 started at 52% in 1976, a figure that then rose to about 63% in 2011.", "pats": ["s6"], "model": "Starting at 52% in 1976, the employment rate for women aged 18–25 rose to about 63% in 2011.", "nums": "model", "overlap": 0.45, "n": 6}, {"prompt": "<b>(6 &rarr; 7)</b> Starting at 3% in 1975, the proportion of three-car households rose to 9% in 2005.", "pats": ["s7"], "model": "The proportion of three-car households started at 3% in 1975, a figure that then rose to 9% in 2005.", "nums": "model", "overlap": 0.45, "n": 7}, {"prompt": "<b>(1 &rarr; 9)</b> Country A made 88 films in 2008, but this was followed by a decline to 80 in 2009.", "pats": ["s9", "!s1"], "model": "Country A made 88 films in 2008 but then declined to 80 in 2009.", "nums": "model", "overlap": 0.45, "n": 9}, {"prompt": "<b>(9 &rarr; 4)</b> Petroleum production rose to 141 units in 1986 but then fell to about 100 units in 1991.", "pats": ["s4"], "model": "Petroleum production rose to 141 units in 1986, after which it fell to about 100 units in 1991.", "nums": "model", "overlap": 0.45, "n": 4}, {"prompt": "<b>(2 (after) &rarr; 2 (before))</b> After rising to about 1,640 megawatts in 1990, US output slipped to 1,600 in 1995.", "pats": ["s2bing"], "model": "US output rose to about 1,640 megawatts in 1990, before slipping to 1,600 in 1995.", "nums": "model", "overlap": 0.45, "n": 2}, {"prompt": "<b>(3 &rarr; 1)</b> Despite reaching $1.30 in 2008, the price of gasoline in State B fell to $0.70 in 2009.", "pats": ["s1but"], "model": "The price of gasoline in State B reached $1.30 in 2008, but this was followed by a fall to $0.70 in 2009.", "nums": "model", "overlap": 0.45, "n": 1}, {"prompt": "<b>(4 &rarr; 3)</b> The number of computer programmers rose to 4,000 in 2010, after which it dropped back to 2,000 in 2011.", "pats": ["s3"], "model": "Despite rising to 4,000 in 2010, the number of computer programmers dropped back to 2,000 in 2011.", "nums": "model", "overlap": 0.45, "n": 3}, {"prompt": "<b>(9 &rarr; 5)</b> Gasoline in State A climbed steadily and reached a peak of $1.40 in 2008.", "pats": ["s5"], "model": "Gasoline in State A climbed steadily, reaching a peak of $1.40 in 2008.", "nums": "model", "overlap": 0.45, "n": 5}], "fix": [{"prompt": "<span class=\"tg\">Structure 3</span> Despite rising to 28,000 in 2010, the number of accountants increased to 30,000 in 2011.", "pats": ["s3"], "forbid": [["30000", "The second change must be opposite (not 30,000)."]], "kw": [], "model": "Despite rising to 28,000 in 2010, the number of accountants fell back to 22,000 in 2011.", "nums": "model", "overlap": 0.55, "why": "The two changes must be opposite.", "n": 3}, {"prompt": "<span class=\"tg\">Structure 8</span> While the proportion of households without a car fell, that of households with three cars decreased.", "pats": ["s8", "s8that"], "forbid": [["that of[^,]*(decreas|fell|fall|drop|declin|shrank|reduc)", "After While, the second change must be opposite (that of … three cars rose)."]], "kw": [], "model": "While the proportion of households without a car fell, that of households with three cars rose.", "nums": "model", "overlap": 0.55, "why": "While = contrast, so the second change must be opposite.", "n": 8}, {"prompt": "<span class=\"tg\">Structure 6</span> Starting at 37 units in 1981, it rose to 100 units in 2000.", "pats": ["s6"], "forbid": [], "kw": [["natural gas", "Name the subject: natural gas production."]], "model": "Starting at 37 units in 1981, natural gas production rose to 100 units in 2000.", "nums": "model", "overlap": 0.55, "why": "The subject (the thing that started) must follow the comma.", "n": 6}, {"prompt": "<span class=\"tg\">Structure 5</span> Natural gas production grew rapidly, reached 100 units in 2000.", "pats": ["s5"], "forbid": [[", reached", "Use reaching (or add and)."]], "kw": [], "model": "Natural gas production grew rapidly, reaching 100 units in 2000.", "nums": "model", "overlap": 0.55, "why": "Use reaching, or add and: … and reached.", "n": 5}, {"prompt": "<span class=\"tg\">Structure 10</span> The proportions of two-car and three-car households both grew, with the latter seeing the bigger rise.", "pats": ["s10", "former"], "forbid": [["latter", "Two-car rose more, so it is the former."]], "kw": [], "model": "The proportions of two-car and three-car households both grew, with the former seeing the bigger rise.", "nums": "model", "overlap": 0.55, "why": "Two-car rose by about 11 points, three-car by 6. The former = two-car.", "n": 10}, {"prompt": "<span class=\"tg\">Structure 2</span> After rose to 41.5 million in 2002, the number of train passengers dropped to 36 million in 2003.", "pats": ["s2rising"], "forbid": [[" rose to 41", "After + -ing."]], "kw": [], "model": "After rising to 41.5 million in 2002, the number of train passengers dropped to 36 million in 2003.", "nums": "model", "overlap": 0.55, "why": "After + -ing, not the past tense.", "n": 2}, {"prompt": "<span class=\"tg\">Structure 4</span> Petroleum production fell to about 100 units in 1991, after that it climbed to roughly 145 in 1999.", "pats": ["s4"], "forbid": [["after that", "Use after which."]], "kw": [], "model": "Petroleum production fell to about 100 units in 1991, after which it climbed to roughly 145 in 1999.", "nums": "model", "overlap": 0.55, "why": "The linking phrase is after which.", "n": 4}, {"prompt": "<span class=\"tg\">Structure 7</span> Country C started at 8 films in 2007, which then more than doubled to about 19 in 2009.", "pats": ["s7"], "forbid": [["which then", "Use a figure that then."]], "kw": [], "model": "Country C started at 8 films in 2007, a figure that then more than doubled to about 19 in 2009.", "nums": "model", "overlap": 0.55, "why": "Use a figure that then, not which then.", "n": 7}, {"prompt": "<span class=\"tg\">Structure 1</span> The price of gasoline in State A rose to $1.40 in 2008, and this was followed by a sharp fall to $0.75 in 2009.", "pats": ["s1but"], "forbid": [["and this was followed", "Opposite directions need but."]], "kw": [], "model": "The price of gasoline in State A rose to $1.40 in 2008, but this was followed by a sharp fall to $0.75 in 2009.", "nums": "model", "overlap": 0.55, "why": "Opposite directions need but, not and.", "n": 1}, {"prompt": "<span class=\"tg\">Structure 9</span> Programmers&rsquo; numbers were 4,000 in 2010, and then they dropped to 2,000 in 2011.", "pats": ["s9but"], "forbid": [["and then", "Use but for a contrast."], ["but (then )?(they|it) ", "No new subject after but."]], "kw": [], "model": "The number of programmers was 4,000 in 2010 but then dropped to 2,000 in 2011.", "nums": "model", "overlap": 0.55, "why": "No new subject after but / and then; use but for a contrast.", "n": 9}], "para": [{"prompt": "<b>Petroleum, UK fuel graph</b><br>Petroleum production was 88 units in 1981. It rose to 141 in 1986. It fell to about 100 in 1991. It climbed to roughly 145 in 1999. It finished at 140 in 2000.<br><span class='sm'>Use: <b>Starting at</b> (6) &middot; <b>after which</b> (4) &middot; <b>reaching</b> (5) &middot; <b>before + -ing</b> (2)</span>", "model": "Starting at 88 units in 1981, petroleum production rose to 141 in 1986, after which it fell to about 100 in 1991. It then climbed back, reaching a peak of roughly 145 in 1999, before dipping slightly to 140 in 2000.", "pats": ["s6", "s4", "s5", "s2bing"], "nums": "model", "missTol": 1}, {"prompt": "<b>Male prisoners, European country</b><br>The number of male prisoners was 18,000 in 1911 and 1921. It plunged to 10,000 in 1931. It recovered gradually to 20,000 by 1961. It stabilized at around 19,000 in 1971. It more than doubled to 38,000 in 1981. It reached 45,000 in 2001.<br><span class='sm'>Use: <b>started at &hellip; a figure that then</b> (7) &middot; <b>and this was followed by</b> (1) &middot; <b>After + -ing</b> (2) &middot; <b>reaching</b> (5)</span>", "model": "The number of male prisoners started at 18,000 in 1911, a figure that remained the same in 1921, and this was followed by a plunge to 10,000 in 1931. After recovering gradually to 20,000 by 1961, it stabilized at around 19,000 in 1971. It then more than doubled to 38,000 in 1981 and continued to climb, reaching 45,000 in 2001.", "pats": ["s7loose", "s1", "s2aing_any", "s5"], "nums": "model", "missTol": 1}]};

/* ================= WRITING COACH ENGINE (rule based) ================= */
const STOP=new Set("the and for was were that with this from into have has had its their they them been being are but not all any also then than who which when while his her our your out can will would could should about over under between during after before".split(" "));
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
function norm(t){return t.toLowerCase().replace(/[’‘]/g,"'").replace(/[–—]/g,"-").replace(/\$/g,"").replace(/(\d),(?=\d{3}\b)/g,"$1").replace(/\s+/g," ").trim().replace(/[.!]+$/,"")}
function numsOf(t){return (norm(t).match(/\d+(?:\.\d+)?/g)||[]).map(x=>String(parseFloat(x)))}
function toks(t){return (norm(t).match(/[a-z]+/g)||[]).filter(w=>w.length>2&&!STOP.has(w))}
function overlap(model,stu){const m=toks(model),s=toks(stu);if(!m.length)return 1;let c=0;for(const w of m){if(s.some(x=>x.slice(0,4)===w.slice(0,4)))c++}return c/m.length}
function uniq(a){return [...new Set(a)]}


/* ---- direction lexicon ---- */
const UP=/\b(ris(?:e|es|ing)|rose|risen|increas\w*|grew|grow\w*|climb\w*|jump\w*|surg\w*|soar\w*|improv\w*|rebound\w*|recover\w*|upward\w*|upturn|doubl\w*|tripl\w*|boom\w*|escalat\w*|skyrocket\w*|rocket\w*|upswing|gain\w*|bounc\w* back|pick\w* up|shot up|went up|go(?:es)? up|more popular|peak\w*)\b/gi;
const DOWN=/\b(fall\w*|fell|fallen|drop\w*|declin\w*|decreas\w*|dip\w*|plung\w*|plummet\w*|collaps\w*|slump\w*|slid\w*|slip\w*|tumbl\w*|downward\w*|downturn|halv\w*|shr[ua]nk|shrink\w*|reduc\w*|went down|go(?:es)? down|sank|sink\w*|diminish\w*|dwindl\w*|less popular)\b/gi;
function dirsOf(t){const out=[];const s=t.replace(/[’‘]/g,"'");const all=[];let m;
  UP.lastIndex=0;DOWN.lastIndex=0;
  while((m=UP.exec(s)))all.push([m.index,"U",m[0]]);
  while((m=DOWN.exec(s)))all.push([m.index,"D",m[0]]);
  all.sort((a,b)=>a[0]-b[0]);return all}

/* ---- vocabulary for spelling guard ---- */
const COMMON=("bought sold paid spent saw took gave made went came got given taken seen gone done lost won built broke chose brought held kept left lent met ran sent set sat stood told thought understood wore wrote drove flew fed felt found heard hit hurt knew led put read said sang sank spoke swam threw woke a able about above across after again against all almost along also although always among amount an and another any are around as at average back be became because become been before began behind being below best better between big both but by call came can cannot case change changed changes cent chart close come compared comparison completely consider continue continued could country data day days decade decades decline declined decrease decreased did different do does down downward dramatically during each early either end ended ending enough even ever every few fewer figure figures final first five for four from further future general given go good great greater group grew growth had half has have he her high higher highest his how however hundred if in increase increased increasing into is it its just keep kept known large larger last late later least less level levels like likely little long lot low lower lowest made main make many may mean million more most much must near nearly need never new next no not nothing number numbers of off often old on once one only open or other our out over own part past people per percent percentage period place point points proportion proportions rate rates rather reach reached real record remain remained remains rest result right rise rises rising rose same say second see seen set several she should show shown shows significantly since slight slightly small smaller so some start started still such take than that the their them then there these they third this those three through time to together too total toward towards two under until up upward us use used very was way we well were what when where which while who whole will with within without would year years yet you your "+
"gradually steadily sharply rapidly dramatically considerably substantially noticeably significantly slightly marginally immediately suddenly sharply moderately approximately roughly around about nearly almost exactly precisely overall generally mainly mostly largely mainly respectively approximately "+
"peak peaked peaking trough fluctuate fluctuated fluctuating fluctuation stable stabilise stabilised stabilize stabilized plateau leveled levelled remain remained remaining unchanged constant steady steadily surge surged soar soared plunge plunged plummet plummeted collapse collapsed slump slumped recover recovered recovery rebound rebounded jump jumped climb climbed dip dipped drop dropped fall fell fallen rise rose risen grow grew grown decline declined decrease decreased increase increased improve improved edge edged edges upward downward upturn downturn "+
"proportion percentage amount number figure rate level total average majority minority quarter third half double doubled triple tripled twice thrice "+
"government spending income expenditure consumption production sales exports imports revenue profit cost price prices unemployment employment population households household passengers visitors tourists students workers women men children adults young old female male people countries country company companies industry sector energy oil gas coal sugar rice wheat water electricity cars car train trains rail coach air travel transport transportation public private tonnes tons million billion thousand hundred dollars pounds euros january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday "+
"former latter respectively whereas while although despite starting started reaching followed following preceded before after which that those these another second third fourth fifth sixth "+
"line graph bar chart table pie diagram process map illustrates shows compares displays gives information summarises summarizes overview detail details highlight highlights feature features trend trends pattern patterns key main significant notable noticeable dramatic substantial considerable slight moderate gradual steady sharp rapid sudden marked").split(/\s+/);
const MISSP={dramaticly:"dramatically",dramaticaly:"dramatically",sligthly:"slightly",slighty:"slightly",signifigant:"significant",signficant:"significant",significent:"significant",significantly:"significantly",increse:"increase",incresed:"increased",increasd:"increased",decrese:"decrease",decresed:"decreased",decreasd:"decreased",percentige:"percentage",precentage:"percentage",perecentage:"percentage",percantage:"percentage",porportion:"proportion",proportoin:"proportion",proporsion:"proportion",flucuate:"fluctuate",flactuate:"fluctuate",flucuated:"fluctuated",fluctuaded:"fluctuated",fluctation:"fluctuation",recieve:"receive",recieved:"received",occured:"occurred",occurence:"occurrence",beggining:"beginning",begining:"beginning",untill:"until",thier:"their",definately:"definitely",seperate:"separate",acheive:"achieve",acheived:"achieved",peeked:"peaked",peeked:"peaked",dropt:"dropped",plumet:"plummet",plumeted:"plummeted",plumetted:"plummeted",sharpley:"sharply",steadly:"steadily",stedily:"steadily",gradualy:"gradually",graduly:"gradually",rapidely:"rapidly",rapidlly:"rapidly",consideraly:"considerably",considerabley:"considerably",substantialy:"substantially",noticably:"noticeably",noticable:"noticeable",approximatly:"approximately",aproximately:"approximately",approximetely:"approximately",appoximately:"approximately",compair:"compare",comparision:"comparison",compaired:"compared",diffrence:"difference",diffrent:"different",diferent:"different",beacuse:"because",becuase:"because",becouse:"because",wich:"which",whitch:"which",whic:"which",wile:"while",whle:"while",teh:"the",adn:"and",alot:"a lot",tendancy:"tendency",stablised:"stabilised",stabalise:"stabilise",stabilize:"stabilize",statistcs:"statistics",statistc:"statistic",numbr:"number",nuber:"number",amoung:"among",amout:"amount",totall:"total",totaly:"totally",higest:"highest",lowset:"lowest",lowst:"lowest",higher:"higher",highr:"higher",hight:"height",increasse:"increase",decrasing:"decreasing",decresing:"decreasing",icrease:"increase",raise:"rise"};
delete MISSP.significantly;delete MISSP.higher;delete MISSP.stabilize;delete MISSP.raise;delete MISSP.hight;
let VOCAB=null;
function buildVocab(D){
  const set=new Set(COMMON.map(w=>w.toLowerCase()));
  const feed=s=>{(String(s).toLowerCase().replace(/<[^>]+>/g," ").match(/[a-z]+/g)||[]).forEach(w=>set.add(w))};
  try{
    for(const k in D.gmeta){const m=D.gmeta[k];feed(m.title);feed(m.unit);(m.series||[]).forEach(feed);(m.sents||[]).forEach(feed)}
    const walk=o=>{if(!o)return;if(typeof o==="string"){feed(o);return}if(Array.isArray(o)){o.forEach(walk);return}if(typeof o==="object"){for(const k in o){if(k==="graphs")continue;walk(o[k])}}};
    for(const k in D){if(k!=="gmeta"&&k!=="graphs")walk(D[k])}
  }catch(e){}
  VOCAB=set;return set}
function stems(w){const o=[w];
  if(w.endsWith("ies"))o.push(w.slice(0,-3)+"y");
  if(w.endsWith("es"))o.push(w.slice(0,-2));
  if(w.endsWith("s"))o.push(w.slice(0,-1));
  if(w.endsWith("ied"))o.push(w.slice(0,-3)+"y");
  if(w.endsWith("ed")){o.push(w.slice(0,-2));o.push(w.slice(0,-1))}
  if(w.endsWith("ing")){o.push(w.slice(0,-3));o.push(w.slice(0,-3)+"e")}
  if(w.endsWith("ly")){o.push(w.slice(0,-2));o.push(w.slice(0,-3)+"y")}
  if(w.endsWith("ally"))o.push(w.slice(0,-4));
  if(w.endsWith("er"))o.push(w.slice(0,-2));
  if(w.endsWith("est"))o.push(w.slice(0,-3));
  if(w.endsWith("ment")||w.endsWith("ness"))o.push(w.slice(0,-4));
  if(/(.)\1ing$/.test(w))o.push(w.slice(0,-4));
  if(/(.)\1ed$/.test(w))o.push(w.slice(0,-3));
  return o}
function known(w){if(VOCAB.has(w))return true;return stems(w).some(s=>VOCAB.has(s))}
function lev(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;const d=Array.from({length:m+1},(_,i)=>[i]);for(let j=1;j<=n;j++)d[0][j]=j;
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n]}
function nearWord(w){let best=null,bd=9;const lim=w.length>=8?2:1;
  for(const v of VOCAB){if(v.length<4||Math.abs(v.length-w.length)>lim)continue;if(v[0]!==w[0]&&v[1]!==w[1])continue;const d=lev(w,v);if(d<bd&&d<=lim){bd=d;best=v}}
  return best}

/* ---- grammar rules (hard errors) ---- */
const CHV="rose|rise|rises|risen|rising|increased?|increases|increasing|fell|fall|falls|fallen|falling|dropped|drops?|dropping|declined?|declines|declining|grew|grows?|growing|climbed|climbs?|climbing|dipped|dips?|decreased?|decreases|decreasing|jumped|jumps?|surged?|soared?|plunged?|plummeted|collapsed|improved?|slumped|recovered|rebounded|peaked";
const SUBJ="figure|figures|number|numbers|amount|percentage|proportion|rate|level|price|cost|total|sales|production|consumption|it|they|exports|imports|spending|income|unemployment|population";
const ADV="(?:\\w+ly\\s+)?";
const RULES=[
 {id:"followedNoArt",re:/\bfollowed by\s+(?:(slight|small|sharp|steady|gradual|dramatic|significant|considerable|rapid|noticeable|substantial|marginal|further|modest|steep|large|big|huge)\s+)?(rise|fall|drop|increase|decrease|decline|dip|jump|growth|recovery|plunge|surge|climb|reduction|slump|rebound)\b/gi,test:m=>true,fix:m=>"followed by "+(/^[aeiou]/i.test(m[1]||m[2])?"an ":"a ")+(m[1]?m[1]+" ":"")+m[2],msg:"Put a / an before the noun after ‘followed by’.",why:"This was followed by + a / an + (adjective) + noun: a fall, a sharp rise, an increase."},
 {id:"rised",re:/\brised\b/gi,msg:"'rised' is not a word.",fix:"rose",why:"Rise is irregular: rise – rose – risen."},
 {id:"falled",re:/\bfalled\b/gi,msg:"'falled' is not a word.",fix:"fell",why:"Fall is irregular: fall – fell – fallen."},
 {id:"growed",re:/\bgrowed\b/gi,msg:"'growed' is not a word.",fix:"grew",why:"Grow is irregular: grow – grew – grown."},
 {id:"raisedI",re:/\braised\s+(?=(?:to|from|slightly|sharply|steadily|significantly|dramatically|gradually|considerably|rapidly|noticeably)\b)/gi,test:(m,t,i)=>!/\b(?:was|were|been|be|being)\s$/i.test(t.slice(0,i)),msg:"'raised' needs an object (someone raises something). A figure on a graph rises by itself.",fix:"rose",why:"Raise (transitive) ≠ rise (intransitive). A line or figure ‘rose’."},
 {id:"risen",re:/\brisen\b/gi,test:(m,t,i)=>{const pre=t.slice(0,i);return !/\b(?:has|have|had|having|been|be)\s$/i.test(pre)&&!/\b(?:has|have|had)\s\w+ly\s$/i.test(pre)},msg:"'risen' is the past participle: it needs has / have / had.",fix:"rose",why:"Past simple = rose. Perfect = has risen."},
 {id:"fallen",re:/\bfallen\b/gi,test:(m,t,i)=>{const pre=t.slice(0,i);return !/\b(?:has|have|had|having|been|be)\s$/i.test(pre)&&!/\b(?:has|have|had)\s\w+ly\s$/i.test(pre)},msg:"'fallen' is the past participle: it needs has / have / had.",fix:"fell",why:"Past simple = fell. Perfect = has fallen."},
 {id:"felt",re:new RegExp("\\b(?:"+SUBJ+")\\s+"+ADV+"(felt)\\b","gi"),grp:1,msg:"'felt' is from ‘feel’. The past of ‘fall’ is ‘fell’.",fix:"fell",why:"Fall – fell – fallen."},
 {id:"svbase",re:new RegExp("\\b(?:figure|number|amount|percentage|proportion|rate|level|total|production|consumption)\\s+"+ADV+"(rise|increase|fall|drop|decline|decrease|grow|climb|dip|jump)(?=\\s+(?:to|from|by|slightly|sharply|steadily|gradually|significantly|dramatically|considerably|and|but|then)\\b)","gi"),grp:1,msg:"The verb is missing its ending (the sentence is in the past).",fix:"add -ed (or use rose / fell / grew)",why:"Task 1 about past years uses the past simple: increased, dropped, rose."},
 {id:"aan1",re:/\ba\s+(?=(?:[aeiou]\w*|8\d*\b|11\b|18\b))(?!(?:uni\w*|use\w*|usual\w*|euro\w*|one\b|once\b|ubiq\w*|util\w*|uran\w*|ut\w*))(\S+)/gi,msg:"Use ‘an’ before a vowel sound.",fix:m=>"an "+m[1],why:"‘an’ goes before a vowel sound: an increase, an upward trend, an 8% rise."},
 {id:"aan2",re:/\ban\s+(?!(?:[aeiou]|hour|honest|honou?r|heir|mp\b|8\b|8\d|11\b|18\b|x-))(\S+)/gi,msg:"Use ‘a’ before a consonant sound.",fix:m=>"a "+m[1],why:"‘a’ goes before a consonant sound: a rise, a decrease, a 20% fall."},
 {id:"nofv",re:/\b(the (?:number|amount|percentage|proportion|figure|rate|level|price|cost|total) (?:of|for) (?:[^,.;()]{1,60}?)\s)(were|are|have)\b/gi,test:m=>!/\b(who|which|that|and|while|but|whereas|as|with|from|to)\b/i.test(m[1]),grp:2,msg:"‘The number of …’ takes a singular verb.",fix:m=>({were:"was",are:"is",have:"has"}[m[2].toLowerCase()]),why:"The head noun is ‘number / amount / percentage’: it is singular. The number of people WAS 5 million."},
 {id:"plsv",re:/\b(figures|numbers|percentages|proportions|rates|levels)\s+(?:for [a-z ]{3,30}?\s)?(was|has|is)\b/gi,grp:2,msg:"The subject is plural, so the verb must be plural.",fix:m=>({was:"were",has:"have",is:"are"}[m[2].toLowerCase()]),why:"The figures WERE …, the numbers HAVE …"},
 {id:"prepAt",re:new RegExp("\\b(?:rose|rise|increased?|fell|fall|dropped|drop|declined?|grew|climbed|dipped|decreased?|jumped|surged|soared|plunged|plummeted)\\s+"+ADV+"(at)\\s+(?=\\$?\\d)","gi"),grp:1,msg:"After a change verb use ‘to’ (the end figure) or ‘by’ (the size of the change), not ‘at’.",fix:"to",why:"rose TO 20 million (end point) · rose BY 5 million (amount). ‘stood at / peaked at’ describe a level."},
 {id:"prepIn",re:new RegExp("\\b(?:rose|increased?|fell|dropped|declined?|grew|climbed|dipped|decreased?|jumped|surged|soared|plunged|plummeted)\\s+"+ADV+"(in|with|of)\\s+(?!(?:19|20)\\d\\d\\b)(?=\\$?\\d)","gi"),grp:1,msg:"Wrong preposition before a figure.",fix:"to (end figure) or by (amount)",why:"rose TO 20% · rose BY 5%. Use ‘in’ only with a year or month."},
 {id:"nounBy",re:/\b(?:an?|the)\s+(?:\w+ly\s+|\w+\s+)?(increase|rise|fall|drop|decline|decrease|growth|dip|jump|surge)\s+(by)\b/gi,grp:2,msg:"After the noun ‘increase / rise / fall’ use ‘of’ (size) or ‘to’ (end figure).",fix:"of",why:"a rise OF 5% · a rise TO 20%. (The verb takes ‘by’: rose BY 5%.)"},
 {id:"despOf",re:/\bdespite of\b/gi,msg:"Do not add ‘of’ after Despite.",fix:"Despite",why:"Despite = in spite of. Use only one of the two."},
 {id:"despClause",re:new RegExp("\\bdespite\\s+(?:the\\s+)?(?:\\w+\\s+){0,5}?(?:"+SUBJ+")\\s+"+ADV+"(?:rose|fell|increased|decreased|dropped|declined|grew|climbed|dipped|jumped|surged|soared|plunged|plummeted|was|were)\\b","gi"),msg:"After Despite use -ing or a noun phrase, not a full clause with a verb.",fix:"Despite rising … / Despite a rise …",why:"Despite + noun/-ing. (Although + clause is the clause version.)"},
 {id:"despV",re:/(^|[.!?]\s+)(despite)\s+(?=(?:rose|fell|increased|decreased|dropped|declined|grew|climbed|dipped|peaked|reached|jumped|surged)\b)/gi,grp:2,msg:"Despite + verb must be Despite + -ing.",fix:"Despite rising / falling …",why:"Despite + -ing / noun: Despite rising to 5%, the figure fell."},
 {id:"runOn",re:new RegExp("(?:\\d|%|million|billion|thousand)\\s+(it|they)\\s+"+ADV+"(?:rose|fell|increased|decreased|dropped|declined|grew|climbed|dipped|jumped|surged|soared|plunged|plummeted|peaked|reached|remained)\\b","gi"),grp:1,msg:"Two clauses run together with no linking word or punctuation (run-on sentence).",fix:"add ‘and’ / ‘but’ / ‘, after which’ or start a new sentence",why:"Join two changes with a linking word (Structures 1, 4, 9) or use a full stop."},
 {id:"afterV",re:/(^|[.!?]\s+)(after)\s+(?=(?:rose|fell|increased|decreased|dropped|declined|grew|climbed|dipped|peaked|reached)\b)/gi,grp:2,msg:"After + verb must be After + -ing.",fix:"After rising / falling …",why:"After + -ing: After rising to 4,000, the figure fell."},
 {id:"whichIng",re:/\bwhich\s+(reaching|rising|falling|leaving|bringing|standing|dropping|increasing|decreasing)\b/gi,msg:"Do not put ‘which’ before an -ing form.",fix:m=>m[1],why:"either ‘, which reached …’ or ‘, reaching …’, never ‘which reaching’."},
 {id:"commaReached",re:/,\s+(reached|hit|brought|left)\s+(?=(?:\d|\$|a\s|an\s|its\b|the\s))/gi,test:(m,t,i)=>!/\b(?:and|but)\s*$/i.test(t.slice(Math.max(0,i-5),i)),grp:1,msg:"A verb after a comma needs a subject or ‘and’. For one subject, use -ing.",fix:m=>({reached:"reaching",hit:"hitting",brought:"bringing",left:"leaving"}[m[1].toLowerCase()]),why:"…rose in 2000, REACHING 200 tons (Structure 5)."},
 {id:"reachTo",re:/\breach(?:ed|es|ing)?\s+(to)\b/gi,grp:1,msg:"‘reach’ takes the figure directly, without ‘to’.",fix:"(delete ‘to’)",why:"reached 200 tons · rose to 200 tons."},
 {id:"riseUp",re:/\b(?:rose|rise|rising|rises|fell|fall|falling|falls|raised)\s+(up|down)\b/gi,grp:1,msg:"‘up / down’ is not needed after rise or fall.",fix:"(delete)",why:"rose already means ‘went up’."},
 {id:"moreHigher",re:/\b(more|most)\s+(higher|lower|bigger|larger|highest|lowest|smaller|better|worse)\b/gi,msg:"Do not use ‘more/most’ with -er / -est words.",fix:m=>m[2],why:"higher (not more higher); the highest (not the most highest)."},
 {id:"advAdj",re:/\ba\s+(significantly|dramatically|sharply|slightly|steadily|gradually|considerably|rapidly|noticeably|substantially|suddenly|moderately)\s+(?=(?:rise|fall|increase|drop|decline|decrease|dip|jump|growth|surge|peak)\b)/gi,grp:1,msg:"Before a noun use an adjective, not an adverb.",fix:m=>m[1].replace(/ly$/,"").replace(/ical$/,"ic").replace(/^significant$/,"significant"),why:"a significant rise (noun phrase) · rose significantly (verb + adverb)."},
 {id:"adjAdv",re:new RegExp("\\b(?:rose|increased|fell|decreased|dropped|declined|grew|climbed|dipped|jumped|surged|soared|plunged)\\s+(slight|sharp|steady|gradual|dramatic|significant|considerable|rapid|noticeable|substantial|sudden|marked|moderate)\\b(?!ly)(?!\\s+(?:rise|fall|increase|drop|decline|decrease|dip|jump|growth|change|peak))","gi"),grp:1,msg:"After a verb use an adverb (-ly), not an adjective.",fix:m=>m[1]+"ly",why:"rose slightly · a slight rise."},
 {id:"yearThe",re:/\bin the\s+((?:19|20)\d\d)\b/gi,msg:"No ‘the’ before a year.",fix:m=>"in "+m[1],why:"in 2005 (not in the 2005)."},
 {id:"yearOn",re:/\b(on|at)\s+((?:19|20)\d\d)\b/gi,grp:1,msg:"Use ‘in’ with a year.",fix:"in",why:"in 2005 · in July · on Monday · at the end of 2005."},
 {id:"betweenTo",re:/\bbetween\s+(?:19|20)\d\d\s+(to|-|until)\s+(?:19|20)\d\d/gi,grp:1,msg:"between … AND …; from … TO …",fix:"and",why:"between 2000 and 2005 · from 2000 to 2005."},
 {id:"fromAnd",re:/\bfrom\s+(?:19|20)\d\d\s+(and)\s+(?:19|20)\d\d/gi,grp:1,msg:"from … TO …; between … AND …",fix:"to",why:"from 2000 to 2005 · between 2000 and 2005."},
 {id:"plNum",re:/\b\d+(?:\.\d+)?\s+(millions|thousands|billions|hundreds)\b/gi,grp:1,msg:"After a number, million / thousand / hundred are singular.",fix:m=>m[1].slice(0,-1),why:"5 million people (but millions of people)."},
 {id:"percents",re:/\bpercents\b/gi,msg:"‘percent’ has no plural -s.",fix:"percent",why:"20 percent · 20%."},
 {id:"amtCount",re:/\b(amount of)\s+(?=(?:people|students|cars|computers|items|visitors|passengers|men|women|children|workers|tourists|companies|households|goods|products|jobs|houses|tourists)\b)/gi,grp:1,msg:"Use ‘number of’ with countable nouns.",fix:"number of",why:"the NUMBER of people · the AMOUNT of money."},
 {id:"numUncount",re:/\b(number of)\s+(?=(?:money|oil|sugar|water|electricity|energy|rice|coal|gas|rain|traffic|pollution|waste|income|revenue|spending)\b)/gi,grp:1,msg:"Use ‘amount of’ with uncountable nouns.",fix:"amount of",why:"the AMOUNT of oil · the NUMBER of barrels."},
 {id:"lessCount",re:/\bless\s+(?=(?:people|students|cars|computers|visitors|passengers|men|women|children|workers|tourists|items|households)\b)/gi,msg:"Use ‘fewer’ with countable nouns.",fix:"fewer",why:"fewer people · less money."},
 {id:"dbl",re:/\b(\w+)\s+\1\b/gi,test:m=>!/^\d+$/.test(m[1])&&!/^(had|that)$/i.test(m[1]),msg:"A word is repeated.",fix:m=>m[1],why:"Read your sentence aloud: you wrote the same word twice."},
 {id:"spB",re:/\s+([,.;:])/g,test:(m,t,i)=>i>0,grp:0,msg:"No space before a comma or full stop.",fix:m=>m[1],why:"Punctuation touches the word before it."},
 {id:"spA",re:/,(?=[A-Za-z])/g,msg:"Put a space after a comma.",fix:", ",why:"Comma + space: 2000, the figure …"},
 {id:"month",re:/\b(?:in|by|from|until|during|of|since)\s+(january|february|april|june|july|august|september|october|november|december)\b/g,grp:1,msg:"Months start with a capital letter.",fix:m=>m[1][0].toUpperCase()+m[1].slice(1),why:"July, September, December."},
 {id:"i",re:/\bi\b(?!\.)/g,msg:"‘I’ is always a capital letter.",fix:"I",why:"I"}
];
/* informal / style tips (not errors) */
const STYLE=[
 {id:"goUp",re:/\b(?:go(?:es|ing)?|went|gone)\s+(up|down)\b/gi,msg:"‘go up / go down’ is informal.",fix:"rise / increase · fall / decrease",why:"Academic Task 1 uses rise, increase, fall, decline."},
 {id:"alot",re:/\b(a lot of|lots of|loads of)\b/gi,msg:"‘a lot of’ is informal.",fix:"a large number of · a great deal of · a high proportion of",why:"Be precise and formal."},
 {id:"big",re:/\b(big|huge)\s+(?=(?:rise|increase|fall|drop|decrease|decline|change|jump)\b)/gi,msg:"‘big’ is vague.",fix:"considerable · significant · dramatic",why:"Use a precise adjective."},
 {id:"kids",re:/\b(kids|stuff|things|guys|bunch)\b/gi,msg:"Informal word.",fix:"children · items · people",why:"Avoid casual words in academic writing."},
 {id:"get",re:/\b(got|gets|getting)\b(?!\s+(?:to|back))/gi,msg:"‘get / got’ is informal for a change.",fix:"reached · rose to · fell to",why:"Use a precise verb."},
 {id:"very",re:/\bvery\s+(?=(?:high|low|big|small|large|good|bad|sharp|slight|fast|quick))/gi,msg:"‘very + adjective’ is weak.",fix:"a single strong word: huge → ‘substantial’; very sharp → ‘dramatic’",why:"Better vocabulary gains marks for Lexical Resource."},
 {id:"cont",re:/\b(?:\w+n't|it's|that's|there's|they're|we're|I'm|can't|won't)\b/gi,msg:"Avoid contractions in academic writing.",fix:"do not · it is · cannot",why:"Formal register."},
 {id:"pct",re:/\d\s+%/g,msg:"Write the % sign next to the number.",fix:"20%",why:"No space between the number and %."}
];

/* ---- sentence-level checks (functions) ---- */
function sentences(t){
  const out=[];const re=/[.!?]\s+(?=[A-Z"“])/g;let last=0,m;const cut=[];
  while((m=re.exec(t)))cut.push([last,m.index+1]),last=m.index+m[0].length;
  cut.push([last,t.length]);
  for(const [a,b] of cut){const raw=t.slice(a,b);const txt=raw.trim();if(txt.length>2&&/[a-z]/i.test(txt))out.push({txt,i:a+raw.indexOf(txt),raw})}
  return out}
const INTRO=/^(after|before|despite|while|although|though|whereas|starting|when|as|since|given)\b/i;

function grammarCheck(text){
  const items=[];
  const add=(kind,i,len,msg,fix,why)=>items.push({kind,i,len,msg,fix,why});
  // regex rules
  for(const r of RULES){
    const re=new RegExp(r.re.source,r.re.flags.includes("g")?r.re.flags:r.re.flags+"g");let m;
    while((m=re.exec(text))){
      if(m[0].length===0){re.lastIndex++;continue}
      if(r.test&&!r.test(m,text,m.index))continue;
      let i=m.index,len=m[0].length;
      if(r.grp){ // highlight the group only
        const g=r.grp===0?m[0]:m[r.grp];if(g===undefined)continue;
        const off=m[0].indexOf(g,r.id==="nofv"?m[1].length:0);i=m.index+(off<0?0:off);len=g.length;if(r.id==="spB"){i=m.index;len=m[0].length}}
      const fix=typeof r.fix==="function"?r.fix(m):r.fix;
      add("grammar",i,len,r.msg,fix,r.why)}
  }
  // sentence-level
  for(const s of sentences(text)){
    const t=s.txt;
    if(/^[a-z]/.test(t)){const w0=(t.match(/^[a-z]+/)||[t[0]])[0];add("grammar",s.i,w0.length,"A sentence starts with a capital letter.",w0[0].toUpperCase()+w0.slice(1),"Capital letter at the start.")}
    const words=t.split(/\s+/).length;
    // intro phrase needs comma
    if(INTRO.test(t)&&!t.replace(/(\d),(?=\d)/g,"$1").includes(",")&&words>6){const mm=t.match(/^(\S+(?:\s+\S+){1,6}?)\s+(?:the|it|this|that|there|they|[a-z]+'s)\b/i);
      add("grammar",s.i,Math.min(t.length,mm?mm[1].length:t.split(" ").slice(0,3).join(" ").length),"Put a comma after the introductory phrase.","…, (comma) before the main clause","An opening phrase (After rising…, Despite…, While …, Starting at…) is followed by a comma.")}
    // comma before 'after which'
    const am=t.match(/[a-z0-9%]\s+(after which)\b/i);if(am){const i=s.i+t.indexOf(am[1],am.index);add("grammar",i,am[1].length,"Put a comma before ‘after which’.",", after which","…in 2001, after which it …")}
    // comma splice: full clause , it/the X change-verb
    if(!INTRO.test(t)||/^starting at/i.test(t)===false){
      const cs=t.match(new RegExp("^(?!(?:after|before|despite|while|although|though|whereas|starting|when|as|since|from|in|by|over|between|during|at|with)\\b)[^,]{10,},\\s+((?:it|this|that)|(?:the|its)\\s+[a-z' ]{3,40}?)\\s+"+ADV+"(?:"+CHV+")\\b","i"));
      if(cs){const i=s.i+t.indexOf(",");add("grammar",i,1,"Two full clauses cannot be joined by a comma (comma splice).","use ‘and’ / ‘but’ / ‘, after which’ / ‘.’ instead of the comma","A comma cannot join two independent sentences. Use a linking word (Structures 1, 4, 9) or start a new sentence.")}}
    // while + same direction
  }
  // tense warning (soft, but listed as grammar-hint)
  const yrs=(text.match(/\b(19|20)\d\d\b/g)||[]).map(Number);
  if(yrs.length&&Math.max(...yrs)<=2024){
    const m=text.match(new RegExp("\\b(?:"+SUBJ+")\\s+"+ADV+"(rises|falls|increases|decreases|drops|declines|grows|reaches|climbs|dips|jumps|peaks|remains)\\b","i"));
    if(m)add("tense",text.indexOf(m[1],m.index),m[1].length,"The years are in the past, so use the past simple.","rose · fell · increased · reached","Describing 2000–2020 data: past simple (rose, fell). Present simple is for facts that are true now.")}
  items.sort((a,b)=>a.i-b.i);
  // remove overlapping duplicates
  const out=[];let end=-1;for(const it of items){if(it.i>=end){out.push(it);end=it.i+it.len}else if(it.kind==="grammar"&&out.length&&out[out.length-1].len<=it.len){}}
  return out}

function styleCheck(text){
  const items=[];
  for(const r of STYLE){const re=new RegExp(r.re.source,r.re.flags.includes("g")?r.re.flags:r.re.flags+"g");let m;
    while((m=re.exec(text))){if(!m[0])continue;
      if(r.id==="cont"&&/'s$/i.test(m[0])&&!/^(it|that|there)'s$/i.test(m[0]))continue;
      items.push({kind:"style",i:m.index,len:m[0].length,msg:r.msg,fix:r.fix,why:r.why})}}
  // repeated change verbs
  const dirs=dirsOf(text).filter(d=>!/peak/i.test(d[2]));const cnt={};
  for(const d of dirs){const k=d[2].toLowerCase().replace(/(ed|ing|s|d)$/,"");cnt[k]=(cnt[k]||[]);cnt[k].push(d)}
  for(const k in cnt)if(cnt[k].length>=2){const d=cnt[k][1];items.push({kind:"style",i:d[0],len:d[2].length,msg:"You used ‘"+d[2].toLowerCase()+"’ twice.",fix:"use a synonym: "+(d[1]==="U"?"rose · climbed · grew · went up to":"fell · dropped · declined · dipped"),why:"Varying vocabulary raises your Lexical Resource score."})}
  const words=text.trim().split(/\s+/).length;
  if(words>45)items.push({kind:"style",i:0,len:0,msg:"This sentence is very long ("+words+" words).",fix:"split it into two sentences",why:"Aim for 20–35 words per sentence so the reader does not get lost."});
  if(!/[.!?]\s*$/.test(text.trim()))items.push({kind:"style",i:Math.max(0,text.trimEnd().length-1),len:1,msg:"End the sentence with a full stop.",fix:".",why:"Punctuation is part of accuracy."});
  return items}

function spellCheck(text){
  const items=[];const re=/[A-Za-z][A-Za-z'’-]*/g;let m;const sents=sentences(text);
  while((m=re.exec(text))){const raw=m[0];const w=raw.toLowerCase().replace(/['’]s$/,"");
    if(w.length<4)continue;
    if(MISSP[w]){items.push({kind:"spelling",i:m.index,len:raw.length,msg:"Spelling: ‘"+raw+"’",fix:MISSP[w],why:"Correct spelling: "+MISSP[w]+".",hard:true});continue}
    if(known(w))continue;
    // capitalised word inside a sentence = a name
    const atStart=sents.some(s=>s.i===m.index);
    if(/^[A-Z]/.test(raw)&&!atStart)continue;
    if(w.includes("-"))continue;
    const near=nearWord(w);
    if(near)items.push({kind:"spelling",i:m.index,len:raw.length,msg:"Possible spelling mistake: ‘"+raw+"’",fix:near,why:"Check the spelling. Did you mean ‘"+near+"’?",hard:false})}
  return items}

/* ---- figures & years ---- */
function yearValues(meta){
  const yv={};if(!meta||!meta.years||!meta.svals)return yv;
  for(const s in meta.svals){meta.svals[s].forEach((v,idx)=>{const y=String(meta.years[idx]);(yv[y]=yv[y]||new Set()).add(String(parseFloat(v)))})}
  return yv}
function figureCheck(text,gid){
  const items=[];const meta=gid&&D.gmeta[gid];const yv=yearValues(meta);
  const n=norm(text);const pairs=[];
  const re=/(\d+(?:\.\d+)?)\s*(?:%|percent|per cent|million|billion|thousand|tonnes|tons|m\b|k\b)?\s*(?:million|billion|thousand|tonnes|tons)?\s+(?:in|by|at the end of|during)\s+((?:19|20)\d\d)\b/g;let m;
  while((m=re.exec(n))){pairs.push({v:String(parseFloat(m[1])),y:m[2],i:m.index,end:m.index+m[0].length})}
  if(meta&&Object.keys(yv).length){
    const allowed=new Set(meta.allowed||[]);
    for(const p of pairs){
      if(!yv[p.y])continue;
      if(allowed.has(p.v)&&!yv[p.y].has(p.v)){
        const real=[...yv[p.y]].join(" / ");
        const i=text.toLowerCase().indexOf(p.y,Math.max(0,text.toLowerCase().indexOf(p.v)));
        items.push({kind:"facts",i:Math.max(0,i),len:4,msg:"Check the figure for "+p.y+": you wrote "+p.v+", but the graph shows "+real+" in "+p.y+".",fix:"read the graph at "+p.y,why:"Each figure belongs to one year. Put your finger on the year, then read up to the line."})}}}
  // direction vs numbers
  for(let k=0;k+1<pairs.length;k++){
    const a=pairs[k],b=pairs[k+1];if(a.y===b.y)continue;
    const between=n.slice(a.end,b.i);const d=dirsOf(between).filter(x=>!/peak/i.test(x[2]));
    if(!d.length)continue;
    const real=parseFloat(b.v)>parseFloat(a.v)?"U":parseFloat(b.v)<parseFloat(a.v)?"D":"";
    if(real&&d.every(x=>x[1]!==real)){items.push({kind:"facts",i:Math.max(0,text.toLowerCase().indexOf(d[0][2].toLowerCase())),len:d[0][2].length,msg:"Direction check: "+a.v+" ("+a.y+") → "+b.v+" ("+b.y+") is a "+(real==="U"?"rise":"fall")+", but you wrote ‘"+d[0][2]+"’.",fix:real==="U"?"rose · increased · climbed":"fell · dropped · declined",why:"Compare the two figures first, then choose the verb."})}}
  // 'from A to B' with a verb before
  const fm=n.match(/\b(\w+(?:\s+\w+){0,2}?)\s+from\s+\$?(\d+(?:\.\d+)?)\S*(?:\s+\w+){0,3}?\s+to\s+\$?(\d+(?:\.\d+)?)/);
  if(fm){const a=parseFloat(fm[2]),b=parseFloat(fm[3]);const d=dirsOf(fm[1]);const real=b>a?"U":b<a?"D":"";
    if(real&&d.length&&d.every(x=>x[1]!==real)&&!(a>=1900&&a<=2100&&b>=1900&&b<=2100))items.push({kind:"facts",i:Math.max(0,text.toLowerCase().indexOf(d[0][2].toLowerCase())),len:d[0][2].length,msg:"Direction check: from "+fm[2]+" to "+fm[3]+" is a "+(real==="U"?"rise":"fall")+", but you wrote ‘"+d[0][2]+"’.",fix:real==="U"?"rose · increased":"fell · dropped",why:"Compare the two figures first, then choose the verb."})}
  return items}
function directionVsModel(it,text){
  const items=[];if(!it.model)return items;
  const m=new Set(dirsOf(it.model).filter(x=>!/peak/i.test(x[2])).map(x=>x[1]));
  const sd=dirsOf(text).filter(x=>!/peak/i.test(x[2]));if(!m.size||!sd.length)return items;
  if(sd.every(x=>!m.has(x[1])))items.push({kind:"facts",i:sd[0][0],len:sd[0][2].length,msg:"Direction check: the facts show "+(m.has("U")?"an increase":"a decrease")+", but you wrote ‘"+sd[0][2]+"’.",fix:m.has("U")?"rose · increased · climbed":"fell · dropped · declined",why:"Re-read the facts. The direction of the verb must match the numbers."});
  return items}

/* ---- main analyser ---- */
function analyze(it,text,gid,inp,opts){
  opts=opts||{};
  const base=inp?checkGraphItem(it,inp,text):checkText(it,text,gid);
  const items=[];const praise=[];
  const structure=[],facts=[];
  for(const s of base.issues){
    if(/^(Missing figure|Use more figures|Your sentence is too different|The figure|Write about this graph|Add the unit)/.test(s))facts.push({kind:"facts",msg:s,why:"Use the figures and years from the graph or the facts. Accuracy of data is part of Task Achievement.",fix:null});
    else structure.push({kind:"structure",msg:s,why:null,fix:null})}
  for(const s of base.warns||[])facts.push({kind:"warn",msg:s,why:"This figure is not in the data. Check it before you continue.",fix:null});
  const nn=it.n||(inp&&it.n);
  if(structure.length&&nn&&LEARN[nn-1]){const L=LEARN[nn-1];structure[0].fix=L.f.replace(/<[^>]+>/g,"").replace(/&nbsp;/g," ");structure[0].why="Structure "+nn+" · "+L.rule.replace(/<[^>]+>/g,"")}
  items.push(...structure,...facts);
  const text0=text;
  const g=grammarCheck(text0);
  const sp=spellCheck(text0);
  const fg=figureCheck(text0,gid);
  const dm=(fg.length?[]:directionVsModel(it,text0));
  const st=styleCheck(text0);
  // A chapter can add its own grammar rules (CHAPTER.grammar: [{re, msg, fix, why}]).
  const cg=[];try{for(const r of ((typeof CHAPTER!=="undefined"&&CHAPTER.grammar)||[])){const re=new RegExp(r.re,"i");const mm=re.exec(text0);if(mm&&!g.some(y=>y.i<mm.index+mm[0].length&&mm.index<y.i+(y.len||1)))cg.push({kind:"grammar",i:mm.index,len:mm[0].length,msg:r.msg,fix:r.fix||null,why:r.why||null})}}catch(e){}
  g.push(...cg);
  // dedupe spelling vs grammar overlap
  items.push(...fg,...dm,...g,...sp.filter(x=>!g.some(y=>y.i===x.i)),...st);
  // positives
  if(!structure.length&&(it.pats||(inp&&inp.pats)||[]).length){praise.push(nn&&LEARN[nn-1]?"Structure "+nn+" ("+LEARN[nn-1].t.replace(/<[^>]+>/g,"")+") is built correctly.":"The required structure is correct.")}
  const nums=uniq(numsOf(text0));if(nums.length>=2&&!facts.length)praise.push("You included the key figures"+(/\b(19|20)\d\d\b/.test(text0)?" and the years":"")+".");
  if(/\b(slightly|sharply|steadily|gradually|dramatically|significantly|considerably|rapidly|noticeably|substantially|marginally|moderately)\b/i.test(text0)||/\b(slight|sharp|steady|gradual|dramatic|significant|considerable|rapid|noticeable|substantial|marginal)\s+(rise|fall|increase|drop|decline|decrease|dip|jump|growth|recovery)/i.test(text0))praise.push("Good vocabulary: you described HOW the change happened (adverb / adjective).");
  if(!g.length&&!sp.some(x=>x.hard))praise.push("No grammar errors found in the rules I check.");
  if(/\b(whereas|although|however|in contrast|by contrast|respectively)\b/i.test(text0))praise.push("Nice linking words.");
  const hard=items.filter(x=>["structure","facts","grammar","tense"].includes(x.kind)||(x.kind==="spelling"&&x.hard));
  const ok=hard.length===0&&base.ok;
  return {ok,items,praise,hard:hard.length,base}}

/* ---- original text check helpers (kept) ---- */
function checkText(it,text,gid){
  const n=norm(text),issues=[],warns=[];
  if(n.split(" ").length<4){return {ok:false,issues:["Write a full sentence."],warns}}
  for(const name of (it.pats||[])){const p=PAT[name];if(!p)continue;const hit=p.re.test(n);if(p.not?hit:!hit)issues.push(p.msg)}
  for(const [re,msg] of (it.forbid||[])){if(new RegExp(re,"i").test(n))issues.push(msg)}
  for(const [re,msg] of (it.kw||[])){if(Array.isArray(re)){}else if(!new RegExp(re,"i").test(n))issues.push(msg)}
  const have=uniq(numsOf(text));
  if(it.nums==="model"){const need=uniq(numsOf(it.model));const miss=need.filter(x=>!have.includes(x));
    if(miss.length>(it.missTol||0))issues.push("Missing figure(s): "+miss.join(", ")+". Use the figures from the facts.");
    const extra=have.filter(x=>!need.includes(x));if(extra.length)warns.push("Check the figure(s): "+extra.join(", "))}
  else if(it.nums==="graph"){const meta=D.gmeta[gid];const al=meta.allowed||[];
    // A graph in thousands: "24,000" is the same figure as "24 thousand".
    if(/thousand/i.test(meta.unit||"")){for(let k=0;k<have.length;k++){const v=parseFloat(have[k]);if(v>=1000&&al.includes(String(v/1000)))have[k]=String(v/1000)}}
    const known=have.filter(x=>al.includes(x));const mn=it.minNums==null?2:it.minNums;
    if(known.length<mn)issues.push("Use more figures and years from the graph: your sentence should include the start and the end of the change ("+mn+" figures or years).");
    // Figures that are not on the graph (differences between figures, like "by 8 million", are fine).
    const vals=[...new Set([].concat(...Object.values(meta.svals||{})).map(Number))],yrs=(meta.years||[]).map(Number),der=new Set();
    for(const a of vals)for(const b of vals){der.add(String(+Math.abs(a-b).toFixed(2)));if(b)der.add(String(+(a/b).toFixed(2)))}
    for(const a of yrs)for(const b of yrs)der.add(String(Math.abs(a-b)));
    const unk=have.filter(x=>!al.includes(x)&&!der.has(x));
    if(unk.length)issues.push("The figure "+unk.join(", ")+" is not on the graph. Read the figure at that year again.");
    // The right graph: name what changed.
    const tw=toks([meta.title].concat(meta.series||[]).join(" ")).filter(w=>!/^(number|amount|figure|total|sold|used|made|level)/.test(w));
    const st=toks(text);
    if(tw.length&&!tw.some(w=>st.some(x=>x.slice(0,4)===w.slice(0,4))))issues.push("Write about this graph: "+meta.title.toLowerCase()+". Name what changed (for example ‘"+meta.title.toLowerCase()+"’).");
    // The unit: 20 million, not just 20.
    const u=String(meta.unit||"").toLowerCase();const need=/billion/.test(u)?[/\b(billion|bn)\b/,"billion"]:/million/.test(u)?[/\b(million|millions|mn|m)\b/,"million"]:/thousand/.test(u)?[/\b(thousand|thousands|k)\b/,"thousand"]:/%|per ?cent/.test(u)?[/%|\bper ?cent\b/,"%"]:null;
    const tnums=numsOf(meta.title||"");const figs=known.filter(x=>!/^(19|20)\d\d$/.test(x)&&!tnums.includes(x));
    if(need&&figs.length){
      // Each figure needs its unit, unless the next figure carries it ("from 12 to 20 million").
      const re=/(\d+(?:\.\d+)?)(?!\d)/g;let m,miss=null;
      while((m=re.exec(n))){const v=String(parseFloat(m[1]));if(/^(19|20)\d\d$/.test(m[1])||!figs.includes(v))continue;
        const after=n.slice(m.index+m[1].length,m.index+m[1].length+14);
        if(need[0].test(after.replace(/^\s*/," ").slice(0,need[1]==="%"?3:14)))continue;
        const shared=n.slice(m.index+m[1].length).match(/^\s*(?:to|and|-|–)\s*\d+(?:\.\d+)?\s*(\S+)/);
        if(shared&&need[0].test(" "+shared[1]))continue;
        miss=m[1];break}
      if(miss)issues.push("Add the unit: "+miss+(need[1]==="%"?"%":" "+need[1])+" (the graph is in "+meta.unit+").")}}
  // Paraphrase: do not copy the question (a long run of the same words).
  if(it.copyOf){const ws=t=>norm(t).replace(/[^a-z0-9' -]/g," ").split(/\s+/).filter(Boolean);const a=ws(text),b=ws(it.copyOf);let best=0,at=0;
    for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){let k=0;while(i+k<a.length&&j+k<b.length&&a[i+k]===b[j+k])k++;if(k>best){best=k;at=i}}
    if(best>=(it.copyMax||10))issues.push("You copied the question (‘"+a.slice(at,at+6).join(" ")+" …’). Change the verb and the topic words; keep only the place, the time and the units.")}
  if(it.overlap&&overlap(it.model,text)<it.overlap)issues.push("Your sentence is too different from the facts given. Keep the same information.");
  return {ok:issues.length===0,issues,warns}
}
function checkGraphItem(it,inp,text){
  const r=checkText({pats:inp.pats,nums:it.nums,minNums:inp.minNums},text,it.graph);
  const n=norm(text);
  if(it.kw){for(const [a,b] of it.kw){if(!new RegExp("\\b("+a+")\\b","i").test(n)||!new RegExp("\\b("+b+")\\b","i").test(n)){r.issues.push("Mention both lines of the graph by name.");r.ok=false}}}
  if(it.bigger&&r.ok){
    const big=it.kw[0][0],sm=it.kw[0][1];const ib=n.search(new RegExp("\\b("+big+")\\b","i")),is=n.search(new RegExp("\\b("+sm+")\\b","i"));
    if(/with the latter\b/.test(n)){if(!(ib>is)){r.issues.push("Check the bigger change: the latter is the second line you mention.")}}
    else if(/with the former\b/.test(n)){if(!(ib<is)){r.issues.push("Check the bigger change: the former is the first line you mention. Which line changed more?")}}
    else{const m=n.match(/with (?:the \w+ for|that for|those for) ([a-z ]+?) seeing/);if(m&&!new RegExp("\\b("+big+")\\b","i").test(m[1]))r.issues.push("Check which line changed more.")}
    r.ok=r.issues.length===0}
  return r}

/* ================= WRITING LAB — screen (shared by every chapter) =================
   2026-11-07. Needs from the chapter file: CHAPTER, LEARN, CHIPS, TRAP, PAT, D
   (LEARN / CHIPS / TRAP may be empty when a chapter has no "learn" block).
   Block types: learn · graphs · drills · write · choose · gaps · html.
   Needs from coach.js: analyze, buildVocab, esc.
   Inside the website the page sits in a sealed frame: progress is kept by
   the site (ielts-lab-save / ielts-lab-load messages) and the score goes to
   the homework ("Hand in"). Opened on its own, it keeps progress in the browser. */
(function(){
const $=(s,e)=>(e||document).querySelector(s),$$=(s,e)=>[...(e||document).querySelectorAll(s)];
const inFrame=(()=>{try{return window.parent!==window}catch(e){return true}})();
const CH=CHAPTER;
let ST={v:1,saved:{},ok:{},tries:{},seen:{},step:0,unit:{}};
const REG=[];let uid=0;

/* ---------- saving ---------- */
let saveT=null;
function save(){clearTimeout(saveT);saveT=setTimeout(()=>{const data=JSON.stringify(ST);
  if(inFrame){try{parent.postMessage({type:"ielts-lab-save",id:CH.id,data},"*")}catch(e){}}
  try{localStorage.setItem("ielts-lab:"+CH.id,data)}catch(e){}},400)}
function restore(data){if(!data)return;try{const o=JSON.parse(data);if(o&&o.v===1){ST=Object.assign(ST,o);applyState()}}catch(e){}}

/* ---------- theme ---------- */
function setTheme(t){document.documentElement.setAttribute("data-theme",t==="dark"?"dark":"light")}
setTheme(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches&&!inFrame?"dark":"light");

/* ---------- charts drawn from the numbers ---------- */
function niceTicks(lo,hi){const span=hi-lo||1;const raw=span/4;const p=Math.pow(10,Math.floor(Math.log10(raw)));const st=[1,2,2.5,5,10].map(x=>x*p).find(x=>x>=raw)||p*10;
  const a=Math.floor(lo/st)*st,b=Math.ceil(hi/st)*st;const t=[];for(let v=a;v<=b+1e-9;v+=st)t.push(+v.toFixed(6));return t}
function fmt(v){return Number.isInteger(v)?String(v):String(+v.toFixed(2))}
function disp(v){const t=fmt(v);return Math.abs(v)>=10000?t.replace(/\B(?=(\d{3})+(?!\d))/g,","):t}
function chartSVG(gid){
  const m=D.gmeta[gid];if(!m||!m.svals||!Object.keys(m.svals).length)return "";
  const series=Object.entries(m.svals),years=m.years;const all=[].concat(...series.map(s=>s[1]));
  let lo=Math.min(...all),hi=Math.max(...all);const pad=(hi-lo)*.12||1;lo=Math.max(lo>=0?0:-Infinity,lo-pad);hi=hi+pad;
  const ticks=m.ticks||niceTicks(lo,hi);lo=ticks[0];hi=ticks[ticks.length-1];
  const W=340,H=210,L=42,R=14,T=16,B=26;const x=i=>L+(W-L-R)*i/(years.length-1),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  const allowed=new Set(m.allowed||[]);const multi=series.length>1;
  let s='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(m.title)+'">';
  if(m.shadeFrom!=null){const x0=x(m.shadeFrom);s+='<rect class="shade" x="'+x0+'" y="'+T+'" width="'+(W-R-x0)+'" height="'+(H-T-B)+'"/><text class="axis" x="'+((x0+W-R)/2)+'" y="'+(T+10)+'" text-anchor="middle">'+esc(m.shadeLabel||"forecast")+'</text>'}
  for(const t of ticks)s+='<line class="grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(t)+'" y2="'+y(t)+'"/><text class="axis" x="'+(L-6)+'" y="'+(y(t)+4)+'" text-anchor="end">'+(t>=10000?(t/1000)+"k":fmt(t))+'</text>';
  const every=m.xEvery||1;years.forEach((yr,i)=>{if(i%every===0)s+='<text class="axis" x="'+x(i)+'" y="'+(H-7)+'" text-anchor="middle">'+yr+'</text>'});
  series.forEach(([name,vals],si)=>{
    const up=vals.every((v,i)=>i===0||v>=vals[i-1]),down=vals.every((v,i)=>i===0||v<=vals[i-1]);
    const col=multi?(si===0?"var(--gUp)":(series.length===2&&/^(var\(--gUp\))$/.test("var(--gUp)")&&vals[vals.length-1]<vals[0]?"var(--gDown)":"var(--g2)")):(up?"var(--gUp)":down?"var(--gDown)":"var(--gMix)");
    const d=vals.map((v,i)=>(i?"L":"M")+x(i).toFixed(1)+" "+y(v).toFixed(1)).join(" ");
    s+='<path class="ln" pathLength="1" d="'+d+'" stroke="'+col+'"/>';
    vals.forEach((v,i)=>{s+='<circle cx="'+x(i)+'" cy="'+y(v)+'" r="3.6" fill="'+col+'"/>';
      if(!m.noLabels&&(m.labelAt?m.labelAt.includes(i):allowed.has(fmt(v)))&&(!multi||i===0||i===vals.length-1))s+='<text class="lbl" x="'+x(i)+'" y="'+(y(v)-8)+'" text-anchor="middle" fill="'+col+'">'+disp(v)+'</text>'});
    if(multi&&name){const ky=T+4+si*16;s+='<line x1="'+(L+8)+'" x2="'+(L+24)+'" y1="'+ky+'" y2="'+ky+'" stroke="'+col+'" stroke-width="3" stroke-linecap="round"/><text class="key" x="'+(L+30)+'" y="'+(ky+4)+'">'+esc(name)+'</text>'}
  });
  (m.marks||[]).forEach(k=>{const v=series[0][1][k.i],cx=x(k.i),cy=Math.min(H-B-10,Math.max(T+10,y(v)+(k.below?20:-30)));s+='<g class="mark"><circle cx="'+cx+'" cy="'+cy+'" r="9"/><text x="'+cx+'" y="'+(cy+3.5)+'" text-anchor="middle">'+esc(k.t)+'</text></g>'});
  return s+"</svg>"}
function animate(el){const c=$("svg.chart",el);if(!c)return;c.classList.remove("draw");void c.getBoundingClientRect();c.classList.add("draw")}

/* ---------- inputs ---------- */
function plain(h){return String(h||"").replace(/<[^>]+>/g,"").replace(/&nbsp;/g," ").replace(/&rarr;/g,"→").replace(/&hellip;/g,"…").replace(/&ndash;/g,"–").replace(/&amp;/g,"&")}
function hintHTML(n,hint){if(hint)return hint;if(!n||!LEARN[n-1])return "Write one clear sentence. Keep every figure.";const L=LEARN[n-1];
  return '<b>Structure '+n+'</b> · '+L.t+'<div class="chiprow">'+CHIPS[n].map(c=>'<span class="chip '+c[1]+'">'+esc(c[0])+"</span>").join("")+'</div><div>'+L.rule+"</div>"}
function mkInput(spec){
  const id="i"+(uid++);
  const reg={id,key:spec.key,step:spec.step,unit:spec.unit,counted:spec.counted!==false,ok:false,tries:0,check:spec.check,model:spec.model,n:spec.n,hint:spec.hint,prompt:spec.prompt||"",kind:"write"};
  REG.push(reg);
  return '<div class="iw" id="w'+id+'">'+(spec.label?'<div class="lab">'+spec.label+"</div>":"")+
    '<textarea id="'+id+'" data-noreport="1" rows="'+(spec.rows||2)+'" placeholder="Write your sentence here…" spellcheck="false" autocomplete="off" autocapitalize="sentences"></textarea>'+
    '<div class="irow"><button class="btn" data-a="check">Check</button><button class="btn ghost" data-a="hint">Hint</button><span class="wc" id="wc'+id+'"></span><span class="done-tag" id="dt'+id+'"></span></div>'+
    '<div class="hint" id="h'+id+'"></div><div class="fb" id="f'+id+'"></div></div>'}
const KIND={structure:"Structure",facts:"Facts",warn:"Check",grammar:"Grammar",tense:"Tense",spelling:"Spelling",style:"Style"};
const isHard=x=>["structure","facts","grammar","tense","warn"].includes(x.kind)||(x.kind==="spelling"&&x.hard);
function annotate(text,items){const sp=items.filter(x=>x.len>0&&x.kind!=="warn").slice().sort((a,b)=>a.i-b.i);let out="",pos=0;
  for(const s of sp){if(s.i<pos)continue;out+=esc(text.slice(pos,s.i))+'<mark class="'+s.kind+'" title="'+esc(s.msg)+'">'+esc(text.slice(s.i,s.i+s.len))+"</mark>";pos=s.i+s.len}
  return out+esc(text.slice(pos))}
function itemHTML(x){return '<div class="it '+x.kind+'"><div><span class="k">'+(KIND[x.kind]||"")+"</span>"+esc(x.msg)+(x.fix?'<div class="tryit">Try: '+esc(x.fix)+"</div>":"")+(x.why?'<div class="why">'+esc(x.why)+"</div>":"")+"</div></div>"}
function fbHTML(r,text,reg){
  const hard=r.items.filter(isHard),soft=r.items.filter(x=>!isHard(x)&&(x.kind==="spelling"||x.kind==="style"));
  const has=k=>r.items.some(x=>(k==="grammar"?["grammar","tense"].includes(x.kind):x.kind===k)&&(k!=="spelling"||x.hard));
  const verdict=r.ok?(soft.length?"✓ Correct — now polish it":"✓ Excellent! Accurate and correct"):(hard.length<=1?"Almost there — fix 1 thing":"Keep going — "+hard.length+" things to fix");
  const m=(l,bad)=>'<span class="'+(bad?"no":"ok")+'">'+(bad?"✗ ":"✓ ")+l+"</span>";
  let h='<div class="hd"><span class="vd">'+verdict+'</span><div class="meter">'+m("Structure",has("structure"))+m("Facts",has("facts")||r.items.some(x=>x.kind==="warn"))+m("Grammar",has("grammar"))+m("Spelling",has("spelling"))+'</div></div><div class="body">';
  h+='<div class="ann">'+annotate(text,r.items)+"</div>";
  if(hard.length)h+='<div class="grp">Fix these first</div>'+hard.map(itemHTML).join("");
  if(soft.length)h+='<div class="grp">Polish</div>'+soft.map(itemHTML).join("");
  if(r.praise.length)h+='<div class="grp">What you did well</div>'+r.praise.map(p=>'<div class="it praise"><div><span class="k">Good</span>'+esc(p)+"</div></div>").join("");
  if(reg.model){const show=r.ok||reg.tries>=2;h+=show?'<div class="mdl"><b>Model answer:</b> '+esc(reg.model)+"</div>":'<div class="irow"><button class="btn ghost" data-a="model">Show model answer</button><span class="wc">or try once more first</span></div>'}
  return h+"</div>"}
function runCheck(reg,count){
  const t=(reg.ta.value||"").trim();
  if(!t){reg.fb.className="fb";reg.ta.className="";setOk(reg,false);return}
  if(count){reg.tries=(reg.tries||0)+1;ST.tries[reg.key]=reg.tries}
  let r;try{r=reg.check(t)}catch(e){r={ok:false,items:[{kind:"structure",msg:"The checker had a problem with this sentence. Try writing it again."}],praise:[]}}
  reg.ta.className=r.ok?"ok":"no";
  const hardN=r.items.filter(isHard).length;
  reg.fb.className="fb on "+(r.ok?"good":hardN<=1?"mid":"bad");reg.fb.innerHTML=fbHTML(r,t,reg);
  const was=reg.ok;setOk(reg,r.ok);if(r.ok&&!was&&count&&reg.counted)toast(reg.tries===1?"Correct on the first try!":"Correct — well done!");
  save()}
function setOk(reg,ok){reg.ok=ok;if(ok)ST.ok[reg.key]=1;else delete ST.ok[reg.key];const dt=document.getElementById("dt"+reg.id);if(dt)dt.textContent=ok&&reg.counted?"✓ Done":"";
  if(reg.kind==="select"){}progress()}
function bindInputs(root){
  for(const reg of REG){if(reg.kind!=="write"||reg.bound)continue;reg.ta=document.getElementById(reg.id);if(!reg.ta)continue;reg.bound=true;reg.fb=document.getElementById("f"+reg.id);
    const wc=document.getElementById("wc"+reg.id);reg.wc=()=>{const w=(reg.ta.value.trim().match(/\S+/g)||[]).length;wc.textContent=w?w+" words":""};
    reg.ta.addEventListener("input",()=>{ST.saved[reg.key]=reg.ta.value;reg.wc();if(reg.ok){setOk(reg,false);reg.ta.className=""}save();sendTexts()});
    reg.ta.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();runCheck(reg,true)}});
    document.getElementById("w"+reg.id).addEventListener("click",e=>{const a=e.target.closest("[data-a]");if(!a)return;
      if(a.dataset.a==="check")runCheck(reg,true);
      else if(a.dataset.a==="hint"){const h=document.getElementById("h"+reg.id);h.innerHTML=hintHTML(reg.n,reg.hint);h.classList.toggle("on")}
      else if(a.dataset.a==="model"){reg.tries=Math.max(reg.tries,2);runCheck(reg,false)}})}}

/* ---------- progress + score for the site ---------- */
let lastPost="";
function progress(){
  const counted=REG.filter(r=>r.counted),ok=counted.filter(r=>r.ok).length,tot=counted.length;
  $("#pbar").style.width=(tot?100*ok/tot:0)+"%";$("#pnum").textContent=ok+" / "+tot+" done";
  const parts=[];
  CH.steps.forEach((s,si)=>{const rs=counted.filter(r=>r.step===si),o=rs.filter(r=>r.ok).length;const b=$("#st"+si);
    if(b){b.querySelector(".ct").textContent=rs.length?o+"/"+rs.length:"";b.classList.toggle("full",rs.length>0&&o===rs.length)}
    if(rs.length)parts.push({label:s.name,score:o,max:rs.length});
    (s._units||[]).forEach((u,ui)=>{const rr=counted.filter(r=>r.step===si&&r.unit===ui),oo=rr.filter(r=>r.ok).length;const c=$("#u"+si+"_"+ui);
      if(c){const sm=c.querySelector("small");if(sm)sm.textContent=rr.length?oo+"/"+rr.length:"";c.classList.toggle("full",rr.length>0&&oo===rr.length)}})});
  const k=ok+"/"+tot;if(inFrame&&k!==lastPost){lastPost=k;try{parent.postMessage({type:"ielts-workshop-score",score:ok,max:tot,parts:parts.slice(0,8),qs:[]},"*")}catch(e){}}}
let textT=null;
function sendTexts(){if(!inFrame)return;clearTimeout(textT);textT=setTimeout(()=>{
  const lines=REG.filter(r=>r.kind==="write"&&r.counted&&(r.ta&&r.ta.value.trim())).map(r=>(r.ok?"✓ ":"✗ ")+plain(r.prompt).slice(0,90)+"\n   "+r.ta.value.trim());
  if(lines.length)try{parent.postMessage({type:"ielts-workshop-text",texts:[{id:"sentences",text:(CH.kicker+" — the student's sentences\n\n"+lines.join("\n")).slice(0,20000)}]},"*")}catch(e){}},900)}
function toast(t){const e=$("#toast");e.textContent=t;e.classList.add("on");clearTimeout(toast._t);toast._t=setTimeout(()=>e.classList.remove("on"),2000)}

/* ---------- blocks ---------- */
function blockBar(regs){
  const bar=document.createElement("div");bar.className="blockbar";
  bar.innerHTML='<button class="btn">Check all</button><button class="btn ghost">Clear</button><span class="score"></span>';
  const upd=()=>{bar.querySelector(".score").textContent=regs.filter(r=>r.ok).length+" / "+regs.length+" correct"};
  bar.children[0].onclick=()=>{regs.forEach(r=>{if(r.kind==="select")runSel(r,true);else if(r.kind==="gap")runGap(r,true);else if((r.ta.value||"").trim())runCheck(r,true)});upd()};
  bar.children[1].onclick=()=>{if(!confirm("Clear your answers in this exercise?"))return;regs.forEach(r=>{if(r.kind==="select"){r.ta.value="";r.ta.className="sel"}else if(r.kind==="gap"){r.ta.value="[]";r.ins.forEach(x=>{x.className="gap"});r.fb.className="fb"}else{r.ta.value="";r.ta.className="";r.fb.className="fb";r.wc()}delete ST.saved[r.key];delete ST.tries[r.key];r.tries=0;setOk(r,false)});save();upd()};
  return bar}
function learnUnit(si,ui,host){
  const card=document.createElement("div");card.className="card";
  card.innerHTML='<div class="nums" id="lnums"></div><div id="lpanel"></div>';host.appendChild(card);
  const nums=$("#lnums",card);nums.innerHTML=LEARN.map(L=>'<button class="sub" data-n="'+L.n+'">'+L.n+"</button>").join("");
  const GENERIC=CH.learnPatterns||{};
  const panels={};
  LEARN.forEach(L=>{const n=L.n;const m=D.gmeta[L.g]||{};const div=document.createElement("div");div.style.display="none";
    const egs=(L.eg||[]).map(x=>'<div class="eg"><span class="tg">Example</span><span>'+x+"</span></div>").join("")+(L.real||[]).map(x=>'<div class="eg real"><span class="tg">Real task</span><span>'+x+"</span></div>").join("");
    const it={pats:GENERIC[n]||[],n,nums:"graph",minNums:(CH.overviewStructures||[]).includes(n)?0:2};
    div.innerHTML='<div class="lhd"><div class="big">'+n+'</div><h3>'+L.t+'</h3></div><div class="chiprow">'+CHIPS[n].map(c=>'<span class="chip '+c[1]+'">'+esc(c[0])+"</span>").join("")+'</div>'+
      '<div class="legend"><span><i style="background:var(--chipSt)"></i>subject</span><span><i style="background:var(--chipVt)"></i>change / verb</span><span><i style="background:var(--chipLt)"></i>key linking words</span><span><i style="background:var(--chipNt)"></i>-ing / noun phrase</span></div>'+
      '<div class="two"><div>'+egs+'<div class="rule"><b>Rule.</b> '+L.rule+'</div><div class="trap"><b>Trap.</b> '+TRAP[n]+'</div></div>'+
      '<div><div class="gbox">'+chartSVG(L.g)+'</div><div class="gcap">'+esc(m.title||"")+(m.unit?" ("+esc(m.unit)+")":"")+'</div><div class="gmodel">'+((m.sents||[])[L.s]||"")+'</div><button class="replay">▶ Replay the line</button></div></div>'+
      '<div class="yourturn"><h4>Your turn · write your own Structure '+n+' sentence about this graph</h4>'+mkInput({key:"turn"+n,step:si,unit:ui,counted:false,n,check:t=>analyze(it,t,L.g,null),model:(m.sents||[])[L.s]})+"</div>";
    $("#lpanel",card).appendChild(div);panels[n]=div;$(".replay",div).onclick=()=>animate(div)});
  const show=n=>{ST.seen[n]=1;$$(".sub",nums).forEach(b=>{b.classList.toggle("on",+b.dataset.n===n);b.classList.toggle("seen",!!ST.seen[b.dataset.n])});for(const k in panels)panels[k].style.display=+k===n?"":"none";animate(panels[n]);save()};
  nums.onclick=e=>{const b=e.target.closest(".sub");if(b)show(+b.dataset.n)};
  card._show=show;setTimeout(()=>show(1),0)}
function graphsUnit(si,ui,host,items){
  const grid=document.createElement("div");grid.className="ggrid";
  items.forEach(it=>{const m=D.gmeta[it.graph];const c=document.createElement("div");c.className="gcard";
    let h='<div class="gt"><i>'+it.graph+"</i>"+esc(m.title)+' <span>('+esc(m.unit)+')</span></div><div class="gbox">'+chartSVG(it.graph)+"</div>";
    it.inputs.forEach((inp,j)=>{h+=mkInput({key:"g"+it.graph+"_"+j,step:si,unit:ui,label:inp.label,model:inp.model,n:it.n,hint:inp.hint||it.hint,prompt:m.title+(inp.label?" · "+plain(inp.label):""),check:t=>analyze(it,t,it.graph,inp)})});
    c.innerHTML=h;grid.appendChild(c)});
  host.appendChild(grid);
  const regs=REG.filter(r=>r.step===si&&r.unit===ui);const wrap=document.createElement("div");wrap.appendChild(blockBar(regs));host.appendChild(wrap)}
function writeUnit(si,ui,host,b,items){
  const card=document.createElement("div");card.className="card";
  let h=(b.title?"<h3>"+b.title+"</h3>":"")+(b.ins?'<div class="ins">'+b.ins+"</div>":"")+graphBox(b.graph)+imgBox(b.img);
  if(b.worked)h+='<div class="wk"><span class="l">Worked example</span><br>'+b.worked[0]+"<br><b>→</b> "+b.worked[1]+"</div>";
  card.innerHTML=h;
  items.forEach((q,i)=>{const e=document.createElement("div");e.className="q";const pr=b.escape?esc(q.prompt):q.prompt;
    e.innerHTML='<div class="p"><span class="num">'+(i+1)+".</span>"+pr+"</div>"+imgBox(q.img)+mkInput({key:b.key+"_"+i,step:si,unit:ui,rows:b.rows||2,model:q.model+(b.modelWhy&&q.why?"  (Mistake: "+q.why+")":""),n:q.n,hint:q.hint||b.hint,prompt:q.prompt,check:t=>analyze(q,t,null,null)});
    card.appendChild(e)});
  card.appendChild(blockBar(REG.filter(r=>r.step===si&&r.unit===ui&&r.key.startsWith(b.key+"_"))));host.appendChild(card)}
function runSel(r,count){const v=r.ta.value;if(!v){r.fb.className="fb";r.ta.className="sel";setOk(r,false);return}
  const answers=[].concat(r.ans).map(String);const ok=answers.includes(v);r.ta.className="sel "+(ok?"ok":"no");
  r.fb.className="fb on "+(ok?"good":"bad");let msg;
  if(r.generic)msg=ok?"Yes — "+esc(v)+"."+(r.why?" "+r.why:""):(r.tried?"The answer is <b>"+answers.map(esc).join("</b> or <b>")+"</b>."+(r.why?" "+r.why:""):(r.clue||"Look again and try once more."));
  else{const L=LEARN[r.ans-1];msg=ok?"Yes — Structure "+r.ans+": "+esc(plain(L.t)):"Look again at the linking words. "+(r.tried?"The answer is Structure "+r.ans+": "+esc(plain(L.t))+".":"Try once more.")}
  r.fb.innerHTML='<div class="hd"><span class="vd">'+(ok?"✓ Correct":"✗ Not yet")+'</span></div><div class="body"><div class="it '+(ok?"praise":"structure")+'"><div>'+msg+"</div></div></div>";
  if(count)r.tried=true;setOk(r,ok);save()}
function chooseUnit(si,ui,host,b,items){
  const card=document.createElement("div");card.className="card";card.innerHTML=(b.title?"<h3>"+b.title+"</h3>":"")+(b.ins?'<div class="ins">'+b.ins+"</div>":"")+graphBox(b.graph)+imgBox(b.img);
  const regs=[];
  items.forEach((q,i)=>{const id="s"+(uid++);const reg={id,key:b.key+"_"+i,step:si,unit:ui,counted:true,ok:false,kind:"select",ans:q.ans,why:q.why,clue:q.clue,generic:!!b.generic,prompt:q.prompt};REG.push(reg);regs.push(reg);
    const d=document.createElement("div");d.className="q";
    d.innerHTML='<div class="p"><span class="num">'+(i+1)+".</span>"+(b.generic?q.prompt:esc(q.prompt))+'</div><select class="sel" id="'+id+'" data-noreport="1"><option value="">'+(b.generic?(b.pick||"Choose"):(b.label||"Choose"))+"…</option>"+(q.options||b.options||[]).map(x=>"<option>"+esc(String(x))+"</option>").join("")+'</select><div class="fb" id="f'+id+'"></div>';
    card.appendChild(d)});
  card.appendChild(blockBar(regs));host.appendChild(card);
  regs.forEach(r=>{r.ta=card.querySelector("#"+r.id);r.fb=card.querySelector("#f"+r.id);r.wc=()=>{};r.ta.addEventListener("change",()=>{ST.saved[r.key]=r.ta.value;runSel(r,true)})})}
const IMG="/practice/writing-lab/img/";
function imgBox(x){if(!x)return "";return [].concat(x).map(o=>{o=typeof o==="string"?{src:o}:o;return '<figure class="gfig"><img loading="lazy" decoding="async" src="'+IMG+esc(o.src)+'" alt="'+esc(o.cap||"Graph")+'">'+(o.cap?"<figcaption>"+esc(o.cap)+"</figcaption>":"")+"</figure>"}).join("")}
function graphBox(gid){if(!gid)return "";return [].concat(gid).map(g=>{const m=D.gmeta[g]||{};return '<div class="gbox wide">'+chartSVG(g)+'</div><div class="gcap">'+esc(m.title||"")+(m.unit?" ("+esc(m.unit)+")":"")+"</div>"}).join("")}
/* gaps: one word (or a short phrase) in each ___ ; every gap must be right */
const gnorm=t=>String(t||"").toLowerCase().replace(/[’‘]/g,"'").replace(/(\d),(?=\d{3}\b)/g,"$1").replace(/\s+/g," ").replace(/\s*%/g,"%").replace(/[.,;!]+$/,"").trim();
function runGap(r,count){const vals=r.ins.map(x=>x.value);const any=vals.some(v=>v.trim());
  if(!any){r.fb.className="fb";r.ins.forEach(x=>x.className="gap");setOk(r,false);return}
  if(count){r.tries=(r.tries||0)+1;ST.tries[r.key]=r.tries}
  let right=r.ans.map((alts,k)=>alts.map(gnorm).includes(gnorm(vals[k])));
  // Some items have answers that must go together (between … and / from … to).
  if(r.combos){const hit=r.combos.find(c=>c.every((w,k)=>gnorm(vals[k])===gnorm(w)));right=hit?right.map(()=>true):right.map((x,k)=>x&&r.combos.some(c=>gnorm(c[k])===gnorm(vals[k])&&c.some((w,j)=>j!==k&&gnorm(vals[j])===gnorm(w))))}
  const ok=right.every(Boolean);
  r.ins.forEach((x,k)=>x.className="gap "+(right[k]?"ok":"no"));
  const show=!ok&&(r.tries||0)>=2;
  r.fb.className="fb on "+(ok?"good":"bad");
  r.fb.innerHTML='<div class="hd"><span class="vd">'+(ok?"✓ Correct":right.some(Boolean)?"Almost — check the red gap":"✗ Not yet")+'</span></div>'+((ok&&r.why)||show?'<div class="body"><div class="it '+(ok?"praise":"structure")+'"><div>'+(show?"Answer: <b>"+r.ans.map(a=>a.map(esc).join(" / ")).join("</b> … <b>")+"</b>. ":"")+(r.why?esc(r.why):"")+"</div></div></div>":"");
  const was=r.ok;setOk(r,ok);if(ok&&!was&&count)toast(r.tries===1?"Correct on the first try!":"Correct — well done!");save()}
function gapsUnit(si,ui,host,b,items){
  const card=document.createElement("div");card.className="card";card.innerHTML=(b.title?"<h3>"+b.title+"</h3>":"")+(b.ins?'<div class="ins">'+b.ins+"</div>":"")+graphBox(b.graph);
  const regs=[];
  items.forEach((q,i)=>{const id="g"+(uid++);const parts=q.text.split(/_{3,}/);const ans=q.ans.map(a=>[].concat(a));
    const reg={id,key:b.key+"_"+i,step:si,unit:ui,counted:true,ok:false,kind:"gap",ans,combos:q.combos,why:q.why,prompt:q.text.replace(/_{3,}/g,"___"),tries:0};REG.push(reg);regs.push(reg);
    const w=Math.max(4,...ans.map(a=>Math.max(...a.map(x=>x.length))));
    let html=esc(parts[0]);for(let k=1;k<parts.length;k++)html+='<input class="gap" data-noreport="1" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:'+Math.min(24,w+3)+'ch" aria-label="gap '+k+'">'+esc(parts[k]);
    const d=document.createElement("div");d.className="q";
    d.innerHTML='<div class="p gp"><span class="num">'+(i+1)+".</span><span>"+html+'</span></div><div class="irow"><button class="btn" data-a="check">Check</button><span class="done-tag" id="dt'+id+'"></span></div><div class="fb" id="f'+id+'"></div>';
    card.appendChild(d);
    reg.ins=[...d.querySelectorAll("input.gap")];
    reg.ta={get value(){return JSON.stringify(reg.ins.map(x=>x.value))},set value(v){let a=[];try{a=JSON.parse(v||"[]")}catch(e){}reg.ins.forEach((x,k)=>{x.value=a[k]||""})},set className(c){}};
    reg.fb=d.querySelector(".fb");reg.wc=()=>{};
    reg.ins.forEach((x,k)=>{x.addEventListener("input",()=>{ST.saved[reg.key]=reg.ta.value;if(reg.ok)setOk(reg,false);x.className="gap";save()});
      x.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();if(k<reg.ins.length-1)reg.ins[k+1].focus();else runGap(reg,true)}})});
    d.querySelector("[data-a=check]").onclick=()=>runGap(reg,true)});
  card.appendChild(blockBar(regs));host.appendChild(card)}
function drillUnit(si,ui,host,d,bkey){
  writeUnit(si,ui,host,{key:bkey+d.n,title:"Drill "+d.n+" · "+d.title,ins:d.formula+" — "+d.rule,worked:d.worked},d.items)}

/* ---------- page ---------- */
function build(){
  document.title=CH.title.replace(/<[^>]+>/g,"")+" · "+CH.kicker+" · Mr.Ikromov's IELTS";
  document.body.innerHTML='<header class="band"><div class="wrap"><div class="kick">'+CH.kicker+'</div><h1>'+CH.title+'</h1><p>'+CH.lead+'</p><div class="prog"><div class="bar"><i id="pbar"></i></div><b id="pnum"></b></div></div></header>'+
    '<nav class="steps"><div class="wrap"><div class="row" id="steps"></div></div></nav><main class="wrap" id="main"></main><div class="foot">'+(CH.footer||"")+'</div><div id="toast"></div>';
  const nav=$("#steps"),main=$("#main");
  CH.steps.forEach((s,si)=>{
    nav.insertAdjacentHTML("beforeend",'<button class="step" id="st'+si+'" data-i="'+si+'"><span class="no">'+s.no+"</span>"+s.name+' <span class="ct"></span></button>');
    const sec=document.createElement("section");sec.className="sec";sec.id="sec"+si;sec.style.display="none";
    sec.innerHTML='<div class="sec-title"><span class="n">'+s.no+"</span><h2>"+s.title+"</h2></div>"+(s.lead?'<p class="lead">'+s.lead+"</p>":"")+(s.note?'<div class="note">'+s.note+"</div>":"");
    main.appendChild(sec);
    // units: each shown on its own (sub menu) when the step has more than one
    const units=[];
    for(const b of s.blocks){
      if(b.type==="graphs"){const groups=[];for(const it of D[b.data]){let g=groups.find(x=>x.k===it.group);if(!g){g={k:it.group,label:it.groupLabel,items:[]};groups.push(g)}g.items.push(it)}
        groups.forEach(g=>units.push({label:(g.label||"").replace(/^Structures? /,"").replace(/ ·.*/,""),title:g.label,render:(ui,h)=>graphsUnit(si,ui,h,g.items)}))}
      else if(b.type==="drills")D[b.data].forEach(d=>units.push({label:String(d.n),title:"Drill "+d.n,render:(ui,h)=>drillUnit(si,ui,h,d,b.key||"d")}));
      else if(b.type==="learn")units.push({label:"Learn",render:(ui,h)=>learnUnit(si,ui,h)});
      else if(b.type==="html")units.push({label:b.label||"Info",inline:true,render:(ui,h)=>{const c=document.createElement("div");c.innerHTML=(b.title?'<h3 class="sub-h" style="font-size:16px;margin:18px 0 8px">'+b.title+"</h3>":"")+(b.graph?'<div class="card">'+graphBox(b.graph)+"</div>":"")+(b.img?'<div class="figs n'+[].concat(b.img).length+'">'+imgBox(b.img)+"</div>":"")+(b.html||"");h.appendChild(c)}});
      else if(b.type==="gaps")units.push({label:b.label||b.title,render:(ui,h)=>gapsUnit(si,ui,h,b,D[b.data])});
      else if(b.type==="write")units.push({label:b.label||b.title,render:(ui,h)=>writeUnit(si,ui,h,b,D[b.data])});
      else if(b.type==="choose")units.push({label:b.label||b.title,render:(ui,h)=>chooseUnit(si,ui,h,b,D[b.data])});
    }
    s._units=units;
    const tabs=units.filter(u=>!u.inline);
    const sub=document.createElement("div");sub.className="subnav";if(s.subnav&&tabs.length>1)sec.appendChild(sub);
    const host=document.createElement("div");sec.appendChild(host);
    units.forEach((u,ui)=>{const box=document.createElement("div");box.className="unit";box.dataset.u=ui;u.render(ui,box);host.appendChild(box);u.box=box;
      if(s.subnav&&!u.inline&&tabs.length>1)sub.insertAdjacentHTML("beforeend",'<button class="sub" id="u'+si+'_'+ui+'" data-u="'+ui+'">'+esc(u.label)+" <small></small></button>")});
    if(s.subnav&&tabs.length>1){sub.onclick=e=>{const b=e.target.closest(".sub");if(b)showUnit(si,+b.dataset.u,true)}}
    const nb=document.createElement("div");nb.className="nextbar";
    nb.innerHTML=(si>0?'<button class="btn ghost" data-go="'+(si-1)+'">← '+CH.steps[si-1].name+"</button>":"<span></span>")+(si<CH.steps.length-1?'<button class="btn go" data-go="'+(si+1)+'">Next: '+CH.steps[si+1].name+" →</button>":'<span class="wc">This is the last step. Check your progress at the top.</span>');
    nb.onclick=e=>{const b=e.target.closest("[data-go]");if(b){showStep(+b.dataset.go);window.scrollTo(0,0)}};sec.appendChild(nb);
  });
  nav.onclick=e=>{const b=e.target.closest(".step");if(b){showStep(+b.dataset.i);window.scrollTo(0,0)}};
  bindInputs();buildVocab(D);
}
function showUnit(si,ui,scroll){const s=CH.steps[si];if(!s.subnav)return;ST.unit[si]=ui;
  s._units.forEach((u,k)=>{if(u.inline)return;u.box.style.display=k===ui?"":"none";const b=$("#u"+si+"_"+k);if(b)b.classList.toggle("on",k===ui)});
  $$("svg.chart",s._units[ui].box).forEach(c=>{c.classList.remove("draw");void c.getBoundingClientRect();c.classList.add("draw")});
  if(scroll){const t=$("#sec"+si);window.scrollTo({top:Math.max(0,t.getBoundingClientRect().top+window.scrollY-70)})}save()}
function showStep(si){ST.step=si;CH.steps.forEach((s,k)=>{$("#sec"+k).style.display=k===si?"":"none";$("#st"+k).classList.toggle("on",k===si)});
  const b=$("#st"+si);if(b&&b.scrollIntoView)b.scrollIntoView({block:"nearest",inline:"center"});
  const s=CH.steps[si];if(s.subnav){const first=Math.max(0,s._units.findIndex(u=>!u.inline));let u=ST.unit[si];if(u==null||!s._units[u]||s._units[u].inline)u=first;showUnit(si,u,false)}save()}
function applyState(){
  for(const r of REG){const v=ST.saved[r.key];if(v==null||!r.ta)continue;r.ta.value=v;r.tries=ST.tries[r.key]||0;
    if(r.kind==="select"){if(v)runSel(r,false)}else if(r.kind==="gap"){r.tries=ST.tries[r.key]||0;if(ST.ok[r.key])runGap(r,false)}else{r.wc();if(ST.ok[r.key]){r.ta.className="ok";setOk(r,true)}}}
  showStep(Math.min(ST.step||0,CH.steps.length-1));progress();sendTexts()}

build();
// load saved progress: from the site (in the frame) or from this browser
let got=false;
window.addEventListener("message",e=>{const d=e.data;if(!d||d.type!=="ielts-lab-state"||d.id!==CH.id)return;if(d.theme)setTheme(d.theme);if(!got){got=true;restore(d.data);if(!d.data)fallback()}});
function fallback(){try{restore(localStorage.getItem("ielts-lab:"+CH.id))}catch(e){}}
showStep(0);progress();
if(inFrame){try{parent.postMessage({type:"ielts-lab-load",id:CH.id},"*")}catch(e){}setTimeout(()=>{if(!got){got=true;fallback()}},900)}else{got=true;fallback()}
})();
  })();
}
