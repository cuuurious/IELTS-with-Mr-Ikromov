/* eslint-disable */
// Made by tools/native-pages/ports.mjs from public/practice/task1-lessons/lesson-01.html. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
/* Writing Task 1 · Lesson 1 · Know your task. Same Writing Lab shell as Chapters 3–7. */
const CHAPTER={"id": "wt1-lesson01", "kicker": "Writing Task 1 · Lesson 1", "title": "Know your <span style=\"color:#ffd27a\">task</span>", "lead": "Five types. One method. Four paragraphs. Learn how to tell the type of any Task 1 in seconds, then train your eye on 30 real graphs. The answer always depends on <b>what the data does</b>, never on the picture.", "footer": "Mr.Ikromov's IELTS · Writing Task 1 · Lesson 1.", "steps": [{"no": "1.1–1.6", "name": "Learn", "title": "Know your task", "subnav": true, "lead": "Six short parts: the task, the five types, the types on real graphs, four questions, the four paragraphs and the plan for each type.", "blocks": [{"type": "html", "tab": "The task", "html": "<p class=\"lead\">In Academic IELTS Writing Task 1 you get a picture of information. You have <b>20 minutes</b> to write <b>at least 150 words</b> that describe the main features and make comparisons.</p><div class=\"three\"><div class=\"card good\"><h3>You do</h3><ul><li>Report the data</li><li>Select the main features</li><li>Compare</li></ul></div><div class=\"card bad\"><h3>You never</h3><ul><li>Give your opinion</li><li>Guess the reasons</li><li>Describe everything</li></ul></div><div class=\"card\"><h3>Time plan</h3><ul><li>2 min: study the data</li><li>3 min: plan</li><li>13 min: write</li><li>2 min: check</li></ul></div></div>"}, {"type": "html", "tab": "Five types", "html": "<div class=\"note\"><b>The most important sentence in this lesson.</b> Bar chart, pie chart, line graph and table are <b>not</b> the types of Task 1. They are only the way the information is shown. The type depends on <b>what the data does</b>.</div><div class=\"tyg\"><div class=\"card\"><h3><span class=\"ty change\">1 · Change</span></h3><p>The data covers <b>several years</b> (or dates, or months).</p><p class=\"sm\">Line graph, bar chart, table or pies. The key word is <b>time</b>.</p></div><div class=\"card\"><h3><span class=\"ty comparative\">2 · Comparative</span></h3><p><b>One year</b>, or <b>no year</b> at all.</p><p class=\"sm\">You compare categories: who is highest, lowest, similar?</p></div><div class=\"card\"><h3><span class=\"ty map\">3 · Maps</span></h3><p>Usually <b>two maps</b> of one place at different times.</p><p class=\"sm\">In extreme cases there is one map, or three.</p></div><div class=\"card\"><h3><span class=\"ty process\">4 · Processes</span></h3><p>A series of <b>pictures with steps</b>: how something is made or works.</p><p class=\"sm\">Factories, natural cycles, machines.</p></div><div class=\"card\"><h3><span class=\"ty mixed\">5 · Mixed</span></h3><p><b>Two graphs</b> together, of any kind.</p><p class=\"sm\">Change + change, change + comparative, comparative + comparative.</p></div></div>"}, {"type": "html", "tab": "Real graphs", "html": "<p class=\"lead\">The same kind of picture appears in different types. Read the label under each one.</p><div class=\"tfg\"><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/7fb0d2d69612a3c6.jpg\" alt=\"\"></div><figcaption><b>Graph 1</b> Line graph · 2000–2012<span class=\"ty change\">Change</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/2b047d6007c7592b.jpg\" alt=\"\"></div><figcaption><b>Graph 35</b> Table · 1986, 1996, 2006<span class=\"ty change\">Change</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/e0d65013dd265ec7.jpg\" alt=\"\"></div><figcaption><b>Graph 15</b> Bar chart · 4 years<span class=\"ty change\">Change</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/e3ccbc921e75c4ba.jpg\" alt=\"\"></div><figcaption><b>Graph 39</b> Two pies · 1988 and 2008<span class=\"ty change\">Change</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/fb9569748e124850.jpg\" alt=\"\"></div><figcaption><b>Graph 45</b> Bar chart · one year (2004)<span class=\"ty comparative\">Comparative</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/672168eb5fbd3dfb.jpg\" alt=\"\"></div><figcaption><b>Graph 46</b> Table · no year at all<span class=\"ty comparative\">Comparative</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/38952f3fea0e79df.jpg\" alt=\"\"></div><figcaption><b>Graph 44</b> Line graph · but no years (speed)<span class=\"ty comparative\">Comparative</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/53ca47dcd6c9a331.jpg\" alt=\"\"></div><figcaption><b>Graph 50</b> Three pies · one year<span class=\"ty comparative\">Comparative</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/a353780299d622dc.jpg\" alt=\"\"></div><figcaption><b>Graph 67</b> Two maps<span class=\"ty map\">Map</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/0905e8d76ee8558e.jpg\" alt=\"\"></div><figcaption><b>Graph 76</b> Pictures with steps<span class=\"ty process\">Process</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/53330cf203a2590c.jpg\" alt=\"\"></div><figcaption><b>Graph 59</b> Line graph + pie chart<span class=\"ty mixed\">Mixed</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/d72dd9662f179e5c.jpg\" alt=\"\"></div><figcaption><b>Graph 65</b> Two line graphs<span class=\"ty mixed\">Mixed</span></figcaption></figure></div><div class=\"note bad\"><b>The trap: a line graph with no years.</b> Graph 44 is a line graph, but the x-axis shows <i>speed</i>, not time. Nothing changes <i>over time</i>, so it is <b>comparative</b>. Always ask <b>“is there more than one year?”</b> and never “is it a line graph?”.</div>"}, {"type": "html", "tab": "Four questions", "html": "<p class=\"lead\">Ask the four questions in this order. Stop at the first YES.</p><div class=\"fstack\"><div class=\"fs\"><b>Q1</b><div><div class=\"ff\">Are there pictures with <u>steps</u>, showing how something is made or works?</div><div class=\"fe\">YES → <span class=\"ty process\">Process</span></div></div></div><div class=\"fs\"><b>Q2</b><div><div class=\"ff\">Are there <u>maps or plans</u> of a place?</div><div class=\"fe\">YES → <span class=\"ty map\">Maps</span></div></div></div><div class=\"fs\"><b>Q3</b><div><div class=\"ff\">Are there <u>two graphs</u> that show different data (or different kinds of graph)?</div><div class=\"fe\">YES → <span class=\"ty mixed\">Mixed</span></div></div></div><div class=\"fs\"><b>Q4</b><div><div class=\"ff\">Is there <u>more than one year</u> in the data?</div><div class=\"fe\">YES → <span class=\"ty change\">Change</span> &nbsp; NO → <span class=\"ty comparative\">Comparative</span></div></div></div></div><div class=\"note\"><b>Same measure = not Mixed.</b> Two panels that show the same measure (two pies for two years; one bar chart for men and one for women) stay in Change or Comparative. Graph 39 is two pies, one measure, two years: a Change task.</div><h3 class=\"sub-h\">The three kinds of Mixed task</h3><div class=\"three\"><div class=\"card\"><h3>a) Change + change</h3><p>Both graphs have years.</p><p class=\"sm\">Two line graphs (Graph 65); two bar charts (Graph 63).</p></div><div class=\"card\"><h3>b) Change + comparative</h3><p>One graph has years, the other has one year.</p><p class=\"sm\">Graph 59: line graph 2000–2008 and a pie chart for 2008.</p></div><div class=\"card\"><h3>c) Comparative + comparative</h3><p>Neither graph changes over time.</p><p class=\"sm\">Graph 64: two bar charts for the year 2000.</p></div></div>"}, {"type": "html", "tab": "Four paragraphs", "html": "<p class=\"lead\">Every Task 1 answer has the same four paragraphs. Each one has a clear job.</p><div class=\"fstack\"><div class=\"fs\"><b>1</b><div><div class=\"ff\">Intro · 1 sentence</div><div class=\"fe\">Paraphrase the question: what is shown, where, and when? Change the verb and the topic words.</div></div></div><div class=\"fs\"><b>2</b><div><div class=\"ff\">Overview · 2 sentences</div><div class=\"fe\">The <b>big picture</b>: general trends or patterns. <b>No numbers.</b> The most important paragraph.</div></div></div><div class=\"fs\"><b>3</b><div><div class=\"ff\">Body 1 · 4–5 sentences</div><div class=\"fe\">Details grouped by a clear <b>principle</b>, introduced by a <b>topic sentence</b>.</div></div></div><div class=\"fs\"><b>4</b><div><div class=\"ff\">Body 2 · 4–5 sentences</div><div class=\"fe\">The remaining details, grouped by the second part of the principle.</div></div></div></div><h3 class=\"sub-h\">A real answer · Graph 1, female members of parliament</h3><div class=\"eg\"><span class=\"tg\">Intro</span><span>The line graph shows changes in the share of female members of parliament in five European countries between 2000 and 2012.</span></div><div class=\"eg\"><span class=\"tg\">Overview</span><span>Overall, the proportion of women in parliament rose in every country, with Italy seeing by far the most dramatic change. It is also clear that Germany, Spain and Belgium consistently showed higher figures than the UK and Italy.</span></div><div class=\"eg\"><span class=\"tg\">Body 1</span><span>Germany, Spain and Belgium consistently exhibited much bigger figures compared to the other two countries. Starting at about 30% in 2000, the figure for Germany edged up to roughly 32% by 2012. Spain and Belgium began at lower levels, about 26% and 23%, but both climbed sharply to around 36% and 34% respectively in 2004, after which Spain settled at about 35%, whereas Belgium continued to rise, reaching 38% in 2012, the highest figure of all five countries.</span></div><div class=\"eg\"><span class=\"tg\">Body 2</span><span>In contrast, the UK and Italy had relatively smaller numbers. The UK’s figure stayed at 17% until 2004 and then grew gradually to about 22% by the end. Italy started at just 2%, a figure that then surged to 22.5% in 2008, overtaking the UK, and remained at that level, so that the two countries’ figures were almost identical in 2012.</span></div><div class=\"note\"><b>Notice:</b> the overview has <b>no numbers</b>; Body 1 begins with a topic sentence that names the group; Body 2 begins with the other group (<i>In contrast, the UK and Italy…</i>). The principle: high countries first, low countries second.</div>"}, {"type": "html", "tab": "Plan by type", "html": "<p class=\"lead\">The four paragraphs never change. What changes is <b>what the overview says</b> and <b>how you split the details</b>.</p><div class=\"pgrid\"><div class=\"card\"><h3><span class=\"ty change\">Change</span></h3><p><b>Overview:</b> the general trends (rise, fall, fluctuation) and the highest or lowest group overall.</p><p><b>Bodies:</b> group by a <b>principle</b> (for example rising and falling, or high and low) with a topic sentence each.</p></div><div class=\"card\"><h3><span class=\"ty comparative\">Comparative</span></h3><p><b>Overview:</b> the main pattern and which category stands out.</p><p><b>Bodies:</b> <b>bigger numbers first</b>, <b>item by item</b>, or <b>biggest difference first</b>.</p></div><div class=\"card\"><h3><span class=\"ty map\">Maps</span></h3><p><b>Overview:</b> the place changed significantly, the general description (for example “more recreational”) and a few additions, removals or replacements.</p><p><b>Bodies:</b> by <b>type of change</b>, by <b>map</b> (map 1, then the changes) or by <b>area</b>.</p></div><div class=\"card\"><h3><span class=\"ty process\">Processes</span></h3><p><b>Overview:</b> how many <b>stages</b> there are, named in order from start to end.</p><p><b>Bodies:</b> Body 1 is the first stage or stages; Body 2 is the next. Link the steps in order.</p></div><div class=\"card\"><h3><span class=\"ty mixed\">Mixed</span></h3><p><b>Intro:</b> mention <b>both</b> graphs. <b>Overview:</b> one point for each graph.</p><p><b>Bodies:</b> plan which graph goes in which body paragraph.</p></div></div><div class=\"note\"><b>Remember.</b> Type depends on the data, not the picture. Ask: is there more than one year? Four paragraphs: intro, overview, body 1, body 2. 20 minutes, 150 words or more, facts only.</div>"}]}, {"no": "1A–1B", "name": "Warm-up", "title": "Which type is it?", "subnav": true, "lead": "Name the type of eight tasks, then say why for four descriptions.", "blocks": [{"type": "choice", "label": "1A · Which type is it?", "key": "c1a", "title": "Try it 1A · Which type is it?", "ins": "Look at each task and choose Change, Comparative, Map, Process or Mixed.", "opts": [["change", "Change"], ["comparative", "Comparative"], ["map", "Map"], ["process", "Process"], ["mixed", "Mixed"]], "items": [{"prompt": "<b>1.</b> Graph 69: Riverside Park, 2010 and now", "img": "/native/pictures/2b3b4bfd144fcd39.jpg", "ans": "map", "why": "Two maps of one place at two times.", "cat": "map"}, {"prompt": "<b>2.</b> Graph 22: Bars: 1989–2009", "img": "/native/pictures/4e4713a645f08794.jpg", "ans": "change", "why": "Years on the axis: 1989–2009.", "cat": "change"}, {"prompt": "<b>3.</b> Graph 47: Bars: 2010, two age groups", "img": "/native/pictures/9636c04dbebca6fb.jpg", "ans": "comparative", "why": "One year only (2010).", "cat": "comparative"}, {"prompt": "<b>4.</b> Graph 79: Pictures and arrows", "img": "/native/pictures/2304f5d2503ad36a.jpg", "ans": "process", "why": "Pictures with arrows show the steps.", "cat": "process"}, {"prompt": "<b>5.</b> Graph 63: Two bar charts, 1999–2003", "img": "/native/pictures/5888c1f1aceebe65.jpg", "ans": "mixed", "why": "Two bar charts that show different data. Both have years (change + change).", "cat": "mixed"}, {"prompt": "<b>6.</b> Graph 37: Table: 1975–2005", "img": "/native/pictures/8f3f1a024efbd3bd.jpg", "ans": "change", "why": "Several years: 1975–2005.", "cat": "change"}, {"prompt": "<b>7.</b> Graph 44: Line graph: speed on the x-axis", "img": "/native/pictures/38952f3fea0e79df.jpg", "ans": "comparative", "why": "The x-axis is speed, so nothing changes over time.", "cat": "comparative"}, {"prompt": "<b>8.</b> Graph 42: Two pies: 2007 and 2010", "img": "/native/pictures/46570277606ae75a.jpg", "ans": "change", "why": "Two pies, one measure, two years: Change.", "cat": "change"}]}, {"type": "choice", "label": "1B · Say why", "key": "c1b", "title": "Try it 1B · Say why", "ins": "Choose the type that matches the description.", "opts": [["change", "Change"], ["comparative", "Comparative"], ["mixed", "Mixed"]], "items": [{"prompt": "A <b>table</b> shows exports in <b>2003, 2005 and 2009</b>. What type is it?", "ans": "change", "why": "It covers several years."}, {"prompt": "A <b>pie chart</b> shows sales in <b>2018 only</b>. What type is it?", "ans": "comparative", "why": "There is only one year."}, {"prompt": "A <b>line graph</b> has <b>temperature</b> on the x-axis. What type is it?", "ans": "comparative", "why": "The x-axis is not time, so nothing changes over time."}, {"prompt": "A <b>bar chart</b> and a <b>table</b> with different data are in one task. What type is it?", "ans": "mixed", "why": "There are two graphs of different kinds."}]}]}, {"no": "P1–P30", "name": "Practice", "title": "Identify 30 graphs", "subnav": true, "lead": "Choose the type of each graph. Ask the four questions: steps? maps? two different graphs? more than one year? The strip at the top shows your score for each type.", "blocks": [{"type": "choice", "label": "Round 1 · Graphs 1–10", "key": "c30a", "title": "Round 1 · Graphs 1–10", "ins": "Look at the data, not the picture.", "opts": [["change", "Change"], ["comparative", "Comparative"], ["map", "Map"], ["process", "Process"], ["mixed", "Mixed"]], "items": [{"prompt": "<b>1.</b> Graph 36", "img": "/native/pictures/c701d7cbf0ead131.jpg", "ans": "change", "why": "Table 1980–2000: several years.", "cat": "change"}, {"prompt": "<b>2.</b> Graph 46", "img": "/native/pictures/672168eb5fbd3dfb.jpg", "ans": "comparative", "why": "Table with no year at all.", "cat": "comparative"}, {"prompt": "<b>3.</b> Graph 29", "img": "/native/pictures/736b7d212005c33d.jpg", "ans": "change", "why": "Table with two years (1994 and 2004): change.", "cat": "change"}, {"prompt": "<b>4.</b> Graph 65", "img": "/native/pictures/d72dd9662f179e5c.jpg", "ans": "mixed", "why": "Two line graphs about different things (passengers and punctuality): Mixed.", "cat": "mixed"}, {"prompt": "<b>5.</b> Graph 43", "img": "/native/pictures/a7a4536d01a4ab96.jpg", "ans": "change", "why": "Two pies: 2008 and the predicted 2030. The same measure at two dates: change.", "cat": "change"}, {"prompt": "<b>6.</b> Graph 44", "img": "/native/pictures/38952f3fea0e79df.jpg", "ans": "comparative", "why": "A line graph, but the x-axis is speed, not time. Nothing changes over time.", "cat": "comparative"}, {"prompt": "<b>7.</b> Graph 39", "img": "/native/pictures/e3ccbc921e75c4ba.jpg", "ans": "change", "why": "Two pies, one measure, two years (1988 and 2008): change.", "cat": "change"}, {"prompt": "<b>8.</b> Graph 47", "img": "/native/pictures/9636c04dbebca6fb.jpg", "ans": "comparative", "why": "Bar chart for one year (2010).", "cat": "comparative"}, {"prompt": "<b>9.</b> Graph 9", "img": "/native/pictures/5d58370e067945eb.jpg", "ans": "change", "why": "Line graph 1960–2050: years on the x-axis.", "cat": "change"}, {"prompt": "<b>10.</b> Graph 58", "img": "/native/pictures/a10d6d1e86a5230c.jpg", "ans": "mixed", "why": "Two line graphs with different data (urban and rural population): Mixed.", "cat": "mixed"}], "breakdown": true}, {"type": "choice", "label": "Round 2 · Graphs 11–20", "key": "c30b", "title": "Round 2 · Graphs 11–20", "ins": "Watch for line graphs with no years and tables with no year.", "opts": [["change", "Change"], ["comparative", "Comparative"], ["map", "Map"], ["process", "Process"], ["mixed", "Mixed"]], "items": [{"prompt": "<b>11.</b> Graph 81", "img": "/native/pictures/016e4b11bc5085f4.jpg", "ans": "comparative", "why": "Table with no year at all.", "cat": "comparative"}, {"prompt": "<b>12.</b> Graph 20", "img": "/native/pictures/b8a04c51dd515030.jpg", "ans": "change", "why": "Bar chart 2007–2009: several years.", "cat": "change"}, {"prompt": "<b>13.</b> Graph 66", "img": "/native/pictures/6990fedebe90a100.jpg", "ans": "mixed", "why": "A line graph plus a table with different data: Mixed.", "cat": "mixed"}, {"prompt": "<b>14.</b> Graph 45", "img": "/native/pictures/fb9569748e124850.jpg", "ans": "comparative", "why": "Bar chart for one year (2004).", "cat": "comparative"}, {"prompt": "<b>15.</b> Graph 15", "img": "/native/pictures/e0d65013dd265ec7.jpg", "ans": "change", "why": "Bar chart with 4 years (1985–2000): several years.", "cat": "change"}, {"prompt": "<b>16.</b> Graph 63", "img": "/native/pictures/5888c1f1aceebe65.jpg", "ans": "mixed", "why": "Two bar charts about different things (punctuality and complaints): Mixed.", "cat": "mixed"}, {"prompt": "<b>17.</b> Graph 53", "img": "/native/pictures/3550989bddd8cbf7.jpg", "ans": "comparative", "why": "Four bar charts, one year (2012). Same measure, so not Mixed.", "cat": "comparative"}, {"prompt": "<b>18.</b> Graph 79", "img": "/native/pictures/2304f5d2503ad36a.jpg", "ans": "process", "why": "Pictures and arrows: how cheese is made.", "cat": "process"}, {"prompt": "<b>19.</b> Graph 1", "img": "/native/pictures/7fb0d2d69612a3c6.jpg", "ans": "change", "why": "Line graph, years 2000–2012: the data covers several years.", "cat": "change"}, {"prompt": "<b>20.</b> Graph 72", "img": "/native/pictures/1d9f5096756cdf9b.jpg", "ans": "map", "why": "Two maps: 1910 and 2010.", "cat": "map"}], "breakdown": true}, {"type": "choice", "label": "Round 3 · Graphs 21–30", "key": "c30c", "title": "Round 3 · Graphs 21–30", "ins": "Two panels with the same measure are not Mixed.", "opts": [["change", "Change"], ["comparative", "Comparative"], ["map", "Map"], ["process", "Process"], ["mixed", "Mixed"]], "items": [{"prompt": "<b>21.</b> Graph 76", "img": "/native/pictures/0905e8d76ee8558e.jpg", "ans": "process", "why": "Pictures with steps: how an igloo is made.", "cat": "process"}, {"prompt": "<b>22.</b> Graph 69", "img": "/native/pictures/2b3b4bfd144fcd39.jpg", "ans": "map", "why": "Two maps: 2010 and now.", "cat": "map"}, {"prompt": "<b>23.</b> Graph 50", "img": "/native/pictures/53ca47dcd6c9a331.jpg", "ans": "comparative", "why": "Three pies, one year (2003).", "cat": "comparative"}, {"prompt": "<b>24.</b> Graph 62", "img": "/native/pictures/6ef93e2d761dc4e2.jpg", "ans": "mixed", "why": "A bar chart plus pie charts: different graphs, so Mixed.", "cat": "mixed"}, {"prompt": "<b>25.</b> Graph 52", "img": "/native/pictures/3391f84478c1aa80.jpg", "ans": "comparative", "why": "Bar chart for one year (2000).", "cat": "comparative"}, {"prompt": "<b>26.</b> Graph 14", "img": "/native/pictures/b6f9fe229ee74a82.jpg", "ans": "change", "why": "Two line graphs, but the same measure (men and women) over 1911–2001: still Change.", "cat": "change"}, {"prompt": "<b>27.</b> Graph 80", "img": "/native/pictures/71dce882fec773f2.jpg", "ans": "process", "why": "Pictures with steps: how a solar panel works.", "cat": "process"}, {"prompt": "<b>28.</b> Graph 26", "img": "/native/pictures/d9786cb57d2ba091.jpg", "ans": "change", "why": "Table for 2003 and 2004: more than one year.", "cat": "change"}, {"prompt": "<b>29.</b> Graph 67", "img": "/native/pictures/a353780299d622dc.jpg", "ans": "map", "why": "Two maps: 1995 and the present.", "cat": "map"}, {"prompt": "<b>30.</b> Graph 59", "img": "/native/pictures/53330cf203a2590c.jpg", "ans": "mixed", "why": "A line graph (years) plus a pie chart (one year): Mixed.", "cat": "mixed"}], "breakdown": true}]}]};
const DATA={"T": []};
const D={"gmeta": {}, "texts": ["In Academic IELTS Writing Task 1 you get a picture of information. You have 20 minutes to write at least 150 words that describe the main features and make comparisons.You doReport the dataSelect the main featuresCompareYou neverGive your opinionGuess the reasonsDescribe everythingTime plan2 min: study the data3 min: plan13 min: write2 min: check", "The most important sentence in this lesson. Bar chart, pie chart, line graph and table are not the types of Task 1. They are only the way the information is shown. The type depends on what the data does.1 · ChangeThe data covers several years (or dates, or months).Line graph, bar chart, table or pies. The key word is time.2 · ComparativeOne year, or no year at all.You compare categories: who is highest, lowest, similar?3 · MapsUsually two maps of one place at different times.In extreme cases there is one map, or three.4 · ProcessesA series of pictures with steps: how something is made or works.Factories, natural cycles, machines.5 · MixedTwo graphs together, of any kind.Change + change, change + comparative, comparative + comparative.", "The same kind of picture appears in different types. Read the label under each one.Task 1 Line graph · 2000–2012ChangeTask 35 Table · 1986, 1996, 2006ChangeTask 15 Bar chart · 4 yearsChangeTask 39 Two pies · 1988 and 2008ChangeTask 45 Bar chart · one year (2004)ComparativeTask 46 Table · no year at allComparativeTask 44 Line graph · but no years (speed)ComparativeTask 50 Three pies · one yearComparativeTask 67 Two mapsMapTask 76 Pictures with stepsProcessTask 59 Line graph + pie chartMixedTask 65 Two line graphsMixedThe trap: a line graph with no years. Graph 44 is a line graph, but the x-axis shows speed, not time. Nothing changes over time, so it is comparative. Always ask “is there more than one year?” and never “is it a line graph?”.", "Ask the four questions in this order. Stop at the first YES.Q1Are there pictures with steps, showing how something is made or works?YES → ProcessQ2Are there maps or plans of a place?YES → MapsQ3Are there two graphs that show different data (or different kinds of graph)?YES → MixedQ4Is there more than one year in the data?YES → Change &nbsp; NO → ComparativeSame measure = not Mixed. Two panels that show the same measure (two pies for two years; one bar chart for men and one for women) stay in Change or Comparative. Graph 39 is two pies, one measure, two years: a Change task.The three kinds of Mixed taska) Change + changeBoth graphs have years.Two line graphs (Graph 65); two bar charts (Graph 63).b) Change + comparativeOne graph has years, the other has one year.Graph 59: line graph 2000–2008 and a pie chart for 2008.c) Comparative + comparativeNeither graph changes over time.Graph 64: two bar charts for the year 2000.", "Every Task 1 answer has the same four paragraphs. Each one has a clear job.1Intro · 1 sentenceParaphrase the question: what is shown, where, and when? Change the verb and the topic words.2Overview · 2 sentencesThe big picture: general trends or patterns. No numbers. The most important paragraph.3Body 1 · 4–5 sentencesDetails grouped by a clear principle, introduced by a topic sentence.4Body 2 · 4–5 sentencesThe remaining details, grouped by the second part of the principle.A real answer · Graph 1, female members of parliamentIntroThe line graph shows changes in the share of female members of parliament in five European countries between 2000 and 2012.OverviewOverall, the proportion of women in parliament rose in every country, with Italy seeing by far the most dramatic change. It is also clear that Germany, Spain and Belgium consistently showed higher figures than the UK and Italy.Body 1Germany, Spain and Belgium consistently exhibited much bigger figures compared to the other two countries. Starting at about 30% in 2000, the figure for Germany edged up to roughly 32% by 2012. Spain and Belgium began at lower levels, about 26% and 23%, but both climbed sharply to around 36% and 34% respectively in 2004, after which Spain settled at about 35%, whereas Belgium continued to rise, reaching 38% in 2012, the highest figure of all five countries.Body 2In contrast, the UK and Italy had relatively smaller numbers. The UK’s figure stayed at 17% until 2004 and then grew gradually to about 22% by the end. Italy started at just 2%, a figure that then surged to 22.5% in 2008, overtaking the UK, and remained at that level, so that the two countries’ figures were almost identical in 2012.Notice: the overview has no numbers; Body 1 begins with a topic sentence that names the group; Body 2 begins with the other group (In contrast, the UK and Italy…). The principle: high countries first, low countries second.", "The four paragraphs never change. What changes is what the overview says and how you split the details.ChangeOverview: the general trends (rise, fall, fluctuation) and the highest or lowest group overall.Bodies: group by a principle (for example rising and falling, or high and low) with a topic sentence each.ComparativeOverview: the main pattern and which category stands out.Bodies: bigger numbers first, item by item, or biggest difference first.MapsOverview: the place changed significantly, the general description (for example “more recreational”) and a few additions, removals or replacements.Bodies: by type of change, by map (map 1, then the changes) or by area.ProcessesOverview: how many stages there are, named in order from start to end.Bodies: Body 1 is the first stage or stages; Body 2 is the next. Link the steps in order.MixedIntro: mention both graphs. Overview: one point for each graph.Bodies: plan which graph goes in which body paragraph.Remember. Type depends on the data, not the picture. Ask: is there more than one year? Four paragraphs: intro, overview, body 1, body 2. 20 minutes, 150 words or more, facts only."], "lesson": ["<p class=\"lead\">In Academic IELTS Writing Task 1 you get a picture of information. You have <b>20 minutes</b> to write <b>at least 150 words</b> that describe the main features and make comparisons.</p><div class=\"three\"><div class=\"card good\"><h3>You do</h3><ul><li>Report the data</li><li>Select the main features</li><li>Compare</li></ul></div><div class=\"card bad\"><h3>You never</h3><ul><li>Give your opinion</li><li>Guess the reasons</li><li>Describe everything</li></ul></div><div class=\"card\"><h3>Time plan</h3><ul><li>2 min: study the data</li><li>3 min: plan</li><li>13 min: write</li><li>2 min: check</li></ul></div></div>", "<div class=\"note\"><b>The most important sentence in this lesson.</b> Bar chart, pie chart, line graph and table are <b>not</b> the types of Task 1. They are only the way the information is shown. The type depends on <b>what the data does</b>.</div><div class=\"tyg\"><div class=\"card\"><h3><span class=\"ty change\">1 · Change</span></h3><p>The data covers <b>several years</b> (or dates, or months).</p><p class=\"sm\">Line graph, bar chart, table or pies. The key word is <b>time</b>.</p></div><div class=\"card\"><h3><span class=\"ty comparative\">2 · Comparative</span></h3><p><b>One year</b>, or <b>no year</b> at all.</p><p class=\"sm\">You compare categories: who is highest, lowest, similar?</p></div><div class=\"card\"><h3><span class=\"ty map\">3 · Maps</span></h3><p>Usually <b>two maps</b> of one place at different times.</p><p class=\"sm\">In extreme cases there is one map, or three.</p></div><div class=\"card\"><h3><span class=\"ty process\">4 · Processes</span></h3><p>A series of <b>pictures with steps</b>: how something is made or works.</p><p class=\"sm\">Factories, natural cycles, machines.</p></div><div class=\"card\"><h3><span class=\"ty mixed\">5 · Mixed</span></h3><p><b>Two graphs</b> together, of any kind.</p><p class=\"sm\">Change + change, change + comparative, comparative + comparative.</p></div></div>", "<p class=\"lead\">The same kind of picture appears in different types. Read the label under each one.</p><div class=\"tfg\"><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/7fb0d2d69612a3c6.jpg\" alt=\"\"></div><figcaption><b>Graph 1</b> Line graph · 2000–2012<span class=\"ty change\">Change</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/2b047d6007c7592b.jpg\" alt=\"\"></div><figcaption><b>Graph 35</b> Table · 1986, 1996, 2006<span class=\"ty change\">Change</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/e0d65013dd265ec7.jpg\" alt=\"\"></div><figcaption><b>Graph 15</b> Bar chart · 4 years<span class=\"ty change\">Change</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/e3ccbc921e75c4ba.jpg\" alt=\"\"></div><figcaption><b>Graph 39</b> Two pies · 1988 and 2008<span class=\"ty change\">Change</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/fb9569748e124850.jpg\" alt=\"\"></div><figcaption><b>Graph 45</b> Bar chart · one year (2004)<span class=\"ty comparative\">Comparative</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/672168eb5fbd3dfb.jpg\" alt=\"\"></div><figcaption><b>Graph 46</b> Table · no year at all<span class=\"ty comparative\">Comparative</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/38952f3fea0e79df.jpg\" alt=\"\"></div><figcaption><b>Graph 44</b> Line graph · but no years (speed)<span class=\"ty comparative\">Comparative</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/53ca47dcd6c9a331.jpg\" alt=\"\"></div><figcaption><b>Graph 50</b> Three pies · one year<span class=\"ty comparative\">Comparative</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/a353780299d622dc.jpg\" alt=\"\"></div><figcaption><b>Graph 67</b> Two maps<span class=\"ty map\">Map</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/0905e8d76ee8558e.jpg\" alt=\"\"></div><figcaption><b>Graph 76</b> Pictures with steps<span class=\"ty process\">Process</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/53330cf203a2590c.jpg\" alt=\"\"></div><figcaption><b>Graph 59</b> Line graph + pie chart<span class=\"ty mixed\">Mixed</span></figcaption></figure><figure class=\"tf\"><div class=\"gimg sm\"><img src=\"/native/pictures/d72dd9662f179e5c.jpg\" alt=\"\"></div><figcaption><b>Graph 65</b> Two line graphs<span class=\"ty mixed\">Mixed</span></figcaption></figure></div><div class=\"note bad\"><b>The trap: a line graph with no years.</b> Graph 44 is a line graph, but the x-axis shows <i>speed</i>, not time. Nothing changes <i>over time</i>, so it is <b>comparative</b>. Always ask <b>“is there more than one year?”</b> and never “is it a line graph?”.</div>", "<p class=\"lead\">Ask the four questions in this order. Stop at the first YES.</p><div class=\"fstack\"><div class=\"fs\"><b>Q1</b><div><div class=\"ff\">Are there pictures with <u>steps</u>, showing how something is made or works?</div><div class=\"fe\">YES → <span class=\"ty process\">Process</span></div></div></div><div class=\"fs\"><b>Q2</b><div><div class=\"ff\">Are there <u>maps or plans</u> of a place?</div><div class=\"fe\">YES → <span class=\"ty map\">Maps</span></div></div></div><div class=\"fs\"><b>Q3</b><div><div class=\"ff\">Are there <u>two graphs</u> that show different data (or different kinds of graph)?</div><div class=\"fe\">YES → <span class=\"ty mixed\">Mixed</span></div></div></div><div class=\"fs\"><b>Q4</b><div><div class=\"ff\">Is there <u>more than one year</u> in the data?</div><div class=\"fe\">YES → <span class=\"ty change\">Change</span> &nbsp; NO → <span class=\"ty comparative\">Comparative</span></div></div></div></div><div class=\"note\"><b>Same measure = not Mixed.</b> Two panels that show the same measure (two pies for two years; one bar chart for men and one for women) stay in Change or Comparative. Graph 39 is two pies, one measure, two years: a Change task.</div><h3 class=\"sub-h\">The three kinds of Mixed task</h3><div class=\"three\"><div class=\"card\"><h3>a) Change + change</h3><p>Both graphs have years.</p><p class=\"sm\">Two line graphs (Graph 65); two bar charts (Graph 63).</p></div><div class=\"card\"><h3>b) Change + comparative</h3><p>One graph has years, the other has one year.</p><p class=\"sm\">Graph 59: line graph 2000–2008 and a pie chart for 2008.</p></div><div class=\"card\"><h3>c) Comparative + comparative</h3><p>Neither graph changes over time.</p><p class=\"sm\">Graph 64: two bar charts for the year 2000.</p></div></div>", "<p class=\"lead\">Every Task 1 answer has the same four paragraphs. Each one has a clear job.</p><div class=\"fstack\"><div class=\"fs\"><b>1</b><div><div class=\"ff\">Intro · 1 sentence</div><div class=\"fe\">Paraphrase the question: what is shown, where, and when? Change the verb and the topic words.</div></div></div><div class=\"fs\"><b>2</b><div><div class=\"ff\">Overview · 2 sentences</div><div class=\"fe\">The <b>big picture</b>: general trends or patterns. <b>No numbers.</b> The most important paragraph.</div></div></div><div class=\"fs\"><b>3</b><div><div class=\"ff\">Body 1 · 4–5 sentences</div><div class=\"fe\">Details grouped by a clear <b>principle</b>, introduced by a <b>topic sentence</b>.</div></div></div><div class=\"fs\"><b>4</b><div><div class=\"ff\">Body 2 · 4–5 sentences</div><div class=\"fe\">The remaining details, grouped by the second part of the principle.</div></div></div></div><h3 class=\"sub-h\">A real answer · Graph 1, female members of parliament</h3><div class=\"eg\"><span class=\"tg\">Intro</span><span>The line graph shows changes in the share of female members of parliament in five European countries between 2000 and 2012.</span></div><div class=\"eg\"><span class=\"tg\">Overview</span><span>Overall, the proportion of women in parliament rose in every country, with Italy seeing by far the most dramatic change. It is also clear that Germany, Spain and Belgium consistently showed higher figures than the UK and Italy.</span></div><div class=\"eg\"><span class=\"tg\">Body 1</span><span>Germany, Spain and Belgium consistently exhibited much bigger figures compared to the other two countries. Starting at about 30% in 2000, the figure for Germany edged up to roughly 32% by 2012. Spain and Belgium began at lower levels, about 26% and 23%, but both climbed sharply to around 36% and 34% respectively in 2004, after which Spain settled at about 35%, whereas Belgium continued to rise, reaching 38% in 2012, the highest figure of all five countries.</span></div><div class=\"eg\"><span class=\"tg\">Body 2</span><span>In contrast, the UK and Italy had relatively smaller numbers. The UK’s figure stayed at 17% until 2004 and then grew gradually to about 22% by the end. Italy started at just 2%, a figure that then surged to 22.5% in 2008, overtaking the UK, and remained at that level, so that the two countries’ figures were almost identical in 2012.</span></div><div class=\"note\"><b>Notice:</b> the overview has <b>no numbers</b>; Body 1 begins with a topic sentence that names the group; Body 2 begins with the other group (<i>In contrast, the UK and Italy…</i>). The principle: high countries first, low countries second.</div>", "<p class=\"lead\">The four paragraphs never change. What changes is <b>what the overview says</b> and <b>how you split the details</b>.</p><div class=\"pgrid\"><div class=\"card\"><h3><span class=\"ty change\">Change</span></h3><p><b>Overview:</b> the general trends (rise, fall, fluctuation) and the highest or lowest group overall.</p><p><b>Bodies:</b> group by a <b>principle</b> (for example rising and falling, or high and low) with a topic sentence each.</p></div><div class=\"card\"><h3><span class=\"ty comparative\">Comparative</span></h3><p><b>Overview:</b> the main pattern and which category stands out.</p><p><b>Bodies:</b> <b>bigger numbers first</b>, <b>item by item</b>, or <b>biggest difference first</b>.</p></div><div class=\"card\"><h3><span class=\"ty map\">Maps</span></h3><p><b>Overview:</b> the place changed significantly, the general description (for example “more recreational”) and a few additions, removals or replacements.</p><p><b>Bodies:</b> by <b>type of change</b>, by <b>map</b> (map 1, then the changes) or by <b>area</b>.</p></div><div class=\"card\"><h3><span class=\"ty process\">Processes</span></h3><p><b>Overview:</b> how many <b>stages</b> there are, named in order from start to end.</p><p><b>Bodies:</b> Body 1 is the first stage or stages; Body 2 is the next. Link the steps in order.</p></div><div class=\"card\"><h3><span class=\"ty mixed\">Mixed</span></h3><p><b>Intro:</b> mention <b>both</b> graphs. <b>Overview:</b> one point for each graph.</p><p><b>Bodies:</b> plan which graph goes in which body paragraph.</p></div></div><div class=\"note\"><b>Remember.</b> Type depends on the data, not the picture. Ask: is there more than one year? Four paragraphs: intro, overview, body 1, body 2. 20 minutes, 150 words or more, facts only.</div>"], "models": []};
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
 {id:"aan1",test:m=>m[0][0]==="a",re:/\ba\s+(?=(?:[aeiou]\w*|8\d*\b|11\b|18\b))(?!(?:uni\w*|use\w*|usual\w*|euro\w*|one\b|once\b|ubiq\w*|util\w*|uran\w*|ut\w*))(\S+)/gi,msg:"Use ‘an’ before a vowel sound.",fix:m=>"an "+m[1],why:"‘an’ goes before a vowel sound: an increase, an upward trend, an 8% rise."},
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

/* ===== Overview coach (Chapter 5) ===== */
const UP2=/\b(gain\w*|expand\w*|more popular|more widespread|more common|widespread|higher than|ended higher|ended up|edged up\w*|upward\w*|growth|surg\w*)\b/gi;
const DOWN2=/\b(los[et]|lower|disappear\w*|ended lower|less popular|less common|edged down\w*|lag\w*|below)\b/gi;
const STABLE=/\b(stable|stability|unchanged|same level|same as|remained|stayed|constant|steady|steadily|level|flat|no change|did not change|almost the same|broadly)\b/i;
const DET=/\b(most|least|biggest|largest|smallest|highest|lowest|greatest|fastest|slowest|dramatic\w*|overtook|overtake\w*|overtaken|gap|narrow\w*|widen\w*|outnumber\w*|dominant|consistently|every year|throughout|remained the|ended as|became the|far more|far fewer|by far|substantial\w*|sharpest|steepest|replace\w*|exceed\w*|surpass\w*|leading|main source|stands? out|stood out|majority|larger|smaller|more than|fewer than|disappear\w*|biggest|only)\b/i;
function dset(s){
  const d=new Set();let m;const t=s.replace(/[’‘]/g,"'");
  for(const re of [UP,UP2]){re.lastIndex=0;while((m=re.exec(t))){if(!/peak/i.test(m[0]))d.add("U")}}
  for(const re of [DOWN,DOWN2]){re.lastIndex=0;while((m=re.exec(t)))d.add("D")}
  if(STABLE.test(t))d.add("S");
  return d}
function numOK(t,m){const w=m[0];
  if(/%$/.test(w))return false;
  if(/^(19|20|21)\d\d$/.test(w))return true;                       // years: 1960, 2050
  const i=m.index,end=i+w.length,after=t.slice(end,end+28);
  if(/^(st|nd|rd|th)\b/i.test(after))return true;
  const UNIT=/^\s*(million|thousand|billion|tonnes?|percent|per cent|units?|dollars?|euros?|pounds?|kg|litres?)\b/i;
  const rg=after.match(/^\s*[–-]\s*(\d+)(?![\d%.,]|\s*%)(.*)$/);
  if(+w<=99&&rg&&!UNIT.test(rg[2]))return true;                      // age range 15–64 (first number)
  if(+w<=99&&/\d\s*[–-]\s*$/.test(t.slice(Math.max(0,i-4),i))&&!UNIT.test(t.slice(end))&&!/^\s*%/.test(t.slice(end)))return true;   // second number of a range                    // 21st century
  const sent=t.slice(0,i).split(/[.!?]\s/).pop();                    // text before it, same sentence
  const AGE=/\b(aged?|ages|age groups?|under|over|below|above|younger than|older than|those aged|people aged)\b/gi;let k,last=-1,lastEnd=-1;
  while((k=AGE.exec(sent))){last=k.index;lastEnd=k.index+k[0].length}
  // a number that comes straight after an age word, or in a chain: aged 15 to 64 / 15–24 and 25–34 / 0-14, 15-64 and 65
  if(last>=0&&/^[\s\d,–\-+]*((\band\b|\bto\b|\bor\b|,)[\s\d,–\-+]*)*$/i.test(sent.slice(lastEnd)))return true;
  // age words AFTER the number: 65+ · 65 and over · 15–24 age group · 15 years old · 25-34 year olds
  if(/^\s*(?:(?:[-–]|\bto\b|\band\b|\bor\b|,)\s*\d+\s*)*(\+|(?:years?[- ]olds?|years of age|age[- ]?groups?|groups?|age bracket|and (?:over|above|older|under|below|younger)|or (?:over|above|older|under|below|younger)))/i.test(after))return true;
  // small whole numbers used as labels or counts: Type 1, organisations 2 and 3, 2 cars, top 3, all 4 countries
  if(+w<=99&&!/[.,]/.test(w)&&!UNIT.test(after)&&!/^\s*(points?|pp|percentage points?)\b/i.test(after)){
    const pre=t.slice(Math.max(0,i-16),i);
    if(!/\b(by|from|to|at|reached|reaching|of|around|about|approximately|roughly|nearly|just|than|rose|fell|dropped|grew|reaches|stood|stands)\s+$/i.test(pre)&&!/\bbetween\s+\d+\s+and\s+$/i.test(pre))return true}
  return false}
function splitOv(t){const ss=sentences(t);return ss}
function ovAnalyze(text,g,opt){
  opt=opt||{};
  const t=text.trim(),items=[],praise=[];
  const add=(kind,i,len,msg,fix,why)=>items.push({kind,i,len,msg,fix,why});
  const ss=splitOv(t);
  const s1=ss[0]?ss[0].txt:"",s2=ss[1]?ss[1].txt:"";
  const mss=sentences(g.model),m1=mss[0]?mss[0].txt:"",m2=mss[1]?mss[1].txt:"";
  if(t.split(/\s+/).length<8)return {ok:false,items:[{kind:"structure",msg:"Write the two sentences of the overview: Overall, … It is also clear that …",fix:"Overall, + general trends. It is also clear that + detail.",why:"An overview has two sentences."}],praise:[],hard:1};
  // ---- structure ----
  const wb=/what stands? out/i.exec(t);
  if(wb)add("structure",wb.index,wb[0].length,"Do not begin with ‘What stands out from the graph is that…’.","Overall, + the general trends","Start with Overall, and give the information directly. This phrase wastes words and examiners see it in thousands of scripts.");
  const starts=/^overall,/i.test(s1);
  if(!starts&&!wb){const w=(s1.match(/^\S+/)||[""])[0];add("structure",ss[0]?ss[0].i:0,w.length,"Sentence 1 must begin with “Overall,”.","Overall, + what happened to every item (up, down or stable)","Formula: Sentence 1 = Overall, + general trends.")}
  if(/^overall\s+(?!,)/i.test(s1))add("grammar",0,7,"Put a comma after “Overall”.","Overall,","A linking word at the start of a sentence is followed by a comma.");
  if(ss.length<2)add("structure",Math.max(0,t.length-1),1,"Write a second sentence: It is also clear that + one or two complementary details.","It is also clear that + biggest change / size / what stands out","Formula: Sentence 2 = complementary detail.");
  else{
    if(!/^it is also (clear|noticeable|evident|apparent|notable|obvious)\s+that\b/i.test(s2))add("structure",ss[1].i,Math.min(s2.length,24),"Sentence 2 should begin “It is also clear that”.","It is also clear that + biggest change / size / what stands out","Use the formula from 5.1 so the detail is clearly separate from the trends.");
    if(ss.length>2)items.push({kind:"style",i:ss[2].i,len:Math.min(ss[2].txt.length,30),msg:"An overview is two sentences. Cut the third one.",fix:"keep the trends and ONE or TWO details",why:"More sentences usually means minor details and numbers."});
  }
  // ---- no numbers ----
  const re=/\d+(?:[.,]\d+)*%?/g;let m;
  while((m=re.exec(t))){if(numOK(t,m))continue;
    add("facts",m.index,m[0].length,"No figures in an overview.","say ‘rose’ / ‘the biggest increase’ / ‘far higher’ instead","An overview gives the general picture only. Figures (numbers, percentages) belong in the detail paragraphs. A year such as ‘by 2050’ is fine.")}
  // ---- direction accuracy in sentence 1 ----
  if(ss.length&&starts||true){
    const sd=dset(s1),md=dset(m1);
    if(!sd.has("U")&&!sd.has("D")&&!sd.has("S"))add("structure",ss[0]?ss[0].i:0,0,"Sentence 1 must say what happened: up, down or stable.","rose · fell · remained stable","The trends are the most important part of the overview.");
    else{
      const nm={U:"rose / increased",D:"fell / decreased",S:"stayed the same"};
      for(const k of ["U","D"]){
        if(md.has(k)&&!sd.has(k))add("facts",ss[0].i,0,"Check the graph again: some items "+(k==="U"?"went UP":"went DOWN")+", but your first sentence does not say so.","include a verb like ‘"+nm[k]+"’","Sentence 1 must cover EVERY line, bar or row, not just one trend.");
        else if(!md.has(k)&&sd.has(k)&&!/fluctuat|vari(?:ed|ation)|ups and downs/i.test(m1)){const mm=k==="U"?(()=>{UP.lastIndex=0;UP2.lastIndex=0;return UP.exec(s1)||UP2.exec(s1)})():(()=>{DOWN.lastIndex=0;DOWN2.lastIndex=0;return DOWN.exec(s1)||DOWN2.exec(s1)})();
          add("facts",mm?ss[0].i+mm.index:ss[0].i,mm?mm[0].length:5,"Check the direction: according to the graph nothing "+(k==="U"?"went UP":"went DOWN")+" overall.","look at the first and last point of each line/bar","The verb must match the graph: this is part of Task Achievement (accuracy).")}}
      if(md.has("S")&&/\b(unchanged|same level|stayed the same|remained (?:stable|unchanged|constant|almost)|no change|stable)\b/i.test(m1)&&!sd.has("S"))items.push({kind:"style",i:ss[0].i,len:0,msg:"One item stayed the same on the graph. Mention it too.",fix:"…, while X remained stable / unchanged",why:"Every item should appear in the general trends."})}
  }
  // names need capital letters
  for(const w of String(g.ent||"").split("|")){if(!/^[A-Z][a-z]+(?: [A-Z][a-z]+)*$/.test(w))continue;
    const lo=new RegExp("\\b"+w.toLowerCase()+"\\b","g");let mm2;while((mm2=lo.exec(t))){if(t.slice(mm2.index,mm2.index+w.length)===w)continue;add("grammar",mm2.index,w.length,"Names of countries and places start with a capital letter.",w,"Capital letters: Finland, the United States, Sweden.")}}
  // ---- complementary detail ----
  if(s2){
    const entRe=new RegExp("\\b(?:"+(g.ent||"zzzzz")+")","i");
    if(!DET.test(s2)&&!entRe.test(s2))add("structure",ss[1].i,0,"Sentence 2 needs a complementary detail.","the biggest (or smallest) change · the size of the changes · what stands out (highest, overtook, the gap)","Look for: which item changed most? Which is always higher? Did one overtake another?");
  }
  // ---- names covered in S1 (tip) ----
  // ---- praise ----
  if(starts)praise.push("Sentence 1 begins with “Overall,” as in the formula.");
  if(!/\d/.test(t)&&ss.length>=2)praise.push("No figures: it is a true overview.");
  if(!items.some(x=>x.kind==="facts"&&/direction|went/.test(x.msg))&&ss.length)praise.push("Your trends match the graph.");
  if(s2&&!items.some(x=>x.msg.startsWith("Sentence 2")))praise.push("Sentence 2 adds a complementary detail.");
  // ---- language ----
  const gr=grammarCheck(t),sp=spellCheck(t),st=styleCheck(t);
  items.push(...gr,...sp.filter(x=>!gr.some(y=>y.i===x.i)),...st.filter(x=>!(x.msg&&/very long/.test(x.msg)&&false)));
  if(!gr.length&&!sp.some(x=>x.hard))praise.push("No grammar errors found in the rules I check.");
  if(/\b(whereas|while|although|however|in contrast|by contrast)\b/i.test(t))praise.push("Nice linking words.");
  const hard=items.filter(x=>["structure","facts","grammar","tense"].includes(x.kind)||(x.kind==="spelling"&&x.hard));
  return {ok:hard.length===0,items,praise,hard:hard.length}}

/* ---- introductions ---- */
const PRES=/\b(show|shows|illustrate|illustrates|compare|compares|give|gives|present|presents|depict|depicts|display|displays|provide|provides|outline|outlines|summari[sz]es?|indicate|indicates|represent|represents|detail|details|describe|describes|track|tracks|reveal|reveals)\b/i;
const TYPES={line:[/\bline (graph|chart)s?\b/i,"line graph"],bar:[/\bbar (chart|graph)s?\b/i,"bar chart"],table:[/\btables?\b/i,"table"],pie:[/\bpie (chart|graph)s?\b/i,"pie chart"]};
function runLen(a,b){ // longest common run of words
  const x=(norm(a).match(/[a-z0-9]+/g)||[]),y=(norm(b).match(/[a-z0-9]+/g)||[]);let best=0;
  for(let i=0;i<x.length;i++)for(let j=0;j<y.length;j++){let k=0;while(i+k<x.length&&j+k<y.length&&x[i+k]===y[j+k])k++;if(k>best)best=k}
  return best}
function introAnalyze(text,g){
  const t=text.trim(),items=[],praise=[];
  const add=(kind,i,len,msg,fix,why)=>items.push({kind,i,len,msg,fix,why});
  if(t.split(/\s+/).length<7)return {ok:false,items:[{kind:"structure",msg:"Write a full introduction sentence.",fix:"The "+TYPES[g.type][1]+" shows … in … between … and …",why:"Introduction = type of graph + presenting verb + what + where + when."}],praise:[],hard:1};
  const ss=sentences(t);
  if(ss.length>1)items.push({kind:"style",i:ss[1].i,len:Math.min(20,ss[1].txt.length),msg:"The introduction is one sentence.",fix:"Keep to one sentence: type + verb + what + where + when",why:"Details belong in the overview and body paragraphs."});
  // type of graph
  const own=TYPES[g.type];
  if(!own[0].test(t)){
    const other=Object.keys(TYPES).filter(k=>k!==g.type&&TYPES[k][0].test(t))[0];
    if(other){const mm=TYPES[other][0].exec(t);add("facts",mm.index,mm[0].length,"This is a "+own[1]+", not a "+TYPES[other][1]+".","The "+own[1]+(g.type==="pie"||g.type==="line"&&false?"s":"")+" shows …","Name the correct type of graph. Check the picture.")}
    else add("structure",0,Math.min(12,t.length),"Name the type of graph.","The "+own[1]+" shows …","Introduction = type of graph + presenting verb + what + where + when.")}
  if(!PRES.test(t))add("structure",0,Math.min(14,t.length),"Use a presenting verb: shows, illustrates, compares, gives information about.","The "+own[1]+" illustrates …","You must tell the reader what the graph does, using a verb.");
  // years
  const need=(g.intro.match(/\b(19|20)\d\d\b/g)||[]);
  const have=(t.match(/\b\d{4}\b/g)||[]);
  const miss=need.filter(y=>!have.includes(y));
  if(miss.length)add("facts",Math.max(0,t.length-1),1,"Add the time period: "+miss.length+" year"+(miss.length>1?"s":"")+" missing (check the title).","… between YEAR and YEAR / in YEAR and YEAR","The time is part of the introduction.");
  const re=/\d+(?:[.,]\d+)*%?/g;let m;
  while((m=re.exec(t))){if(numOK(t,m))continue;add("facts",m.index,m[0].length,"No figures in an introduction.","just the time period (years)","Figures come later, in the detail paragraphs.")}
  const extra=have.filter(y=>!need.includes(y));
  for(const y of extra){const i=t.indexOf(y);add("facts",i,4,"The year "+y+" is not in the title. Check it.","use the years from the title","Accuracy: only use the time period shown.")}
  // not copied, but on topic
  if(runLen(t,g.title)>=10)add("structure",0,Math.min(t.length,30),"You copied the title. Paraphrase it with different words.","e.g. share → proportion / percentage · six countries → six nations","The introduction must be a paraphrase, not a copy.");
  const ov1=Math.max(overlap(g.title,t),overlap(g.intro,t));
  if(ov1<0.28)add("facts",0,0,"Your sentence does not say clearly what the graph is about. Re-read the title.","paraphrase the title: same information, different words","Name the subject, the place and the time.");
  // praise
  if(own[0].test(t)&&PRES.test(t))praise.push("Type of graph and a presenting verb: correct.");
  if(!miss.length&&need.length)praise.push("The time period is complete.");
  if(runLen(t,g.title)<10&&ov1>=0.28)praise.push("You paraphrased the title.");
  const gr=grammarCheck(t),sp=spellCheck(t),st=styleCheck(t);
  items.push(...gr,...sp.filter(x=>!gr.some(y=>y.i===x.i)),...st);
  if(!gr.length&&!sp.some(x=>x.hard))praise.push("No grammar errors found in the rules I check.");
  const hard=items.filter(x=>["structure","facts","grammar","tense"].includes(x.kind)||(x.kind==="spelling"&&x.hard));
  return {ok:hard.length===0,items,praise,hard:hard.length}}

/* ---- trend / detail notes (guided graphs) ---- */
function noteAnalyze(text,g,which){
  const t=text.trim(),items=[],praise=[];
  if(t.split(/\s+/).length<2)return {ok:false,items:[{kind:"structure",msg:"Write short notes, for example: ‘Germany: up · Chile: up · Iceland: down’.",why:"Notes help you plan before you write the sentence."}],praise:[],hard:1};
  if(which==="trend"){
    const d=dset(t);
    if(!d.has("U")&&!d.has("D")&&!d.has("S"))items.push({kind:"structure",msg:"Say for each item: up, down or stable.",fix:"X: up · Y: down · Z: stable"});
    else praise.push("You noted the direction of the changes.");
    if(/\d/.test(t))items.push({kind:"facts",msg:"No figures, even in notes. Just up / down / stable.",why:"Train yourself to see the general trend."});
  }else{
    const entRe=new RegExp("\\b(?:"+(g.ent||"zzzzz")+")","i");
    if(!DET.test(t)&&!entRe.test(t))items.push({kind:"structure",msg:"Note ONE detail: the biggest change, the size of the changes, or what stands out.",fix:"X: the biggest change · Y: always highest"});
    else praise.push("You chose a detail to add to sentence 2.");
  }
  const hard=items.filter(x=>["structure","facts"].includes(x.kind));
  return {ok:hard.length===0,items,praise,hard:hard.length}}

buildVocab(D);
/* ================= WRITING LAB — screen (shared by every chapter) =================
   2026-11-07. Needs from the chapter file: CHAPTER, LEARN, CHIPS, TRAP, PAT, D.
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

/* ---------- inputs ---------- */
function plain(h){return String(h||"").replace(/<[^>]+>/g,"").replace(/&nbsp;/g," ").replace(/&rarr;/g,"→").replace(/&hellip;/g,"…").replace(/&ndash;/g,"–").replace(/&amp;/g,"&")}
function mkInput(spec){
  const id="i"+(uid++);
  const reg={id,key:spec.key,step:spec.step,unit:spec.unit,counted:spec.counted!==false,ok:false,tries:0,check:spec.check,model:spec.model,n:spec.n,prompt:spec.prompt||"",kind:"write"};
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
      else if(a.dataset.a==="hint"){const h=document.getElementById("h"+reg.id);h.innerHTML=hintHTML(reg.n);h.classList.toggle("on")}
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
  bar.children[0].onclick=()=>{regs.forEach(r=>{if(r.kind==="select")runSel(r,true);else if((r.ta.value||"").trim())runCheck(r,true)});upd()};
  bar.children[1].onclick=()=>{if(!confirm("Clear your answers in this exercise?"))return;regs.forEach(r=>{if(r.kind==="select"){r.ta.value="";r.ta.className="sel"}else{r.ta.value="";r.ta.className="";r.fb.className="fb";r.wc()}delete ST.saved[r.key];delete ST.tries[r.key];r.tries=0;setOk(r,false)});save();upd()};
  return bar}
/* ---------- Lesson 1 units: choose the type ---------- */
const TYN={change:"Change",comparative:"Comparative",map:"Map",process:"Process",mixed:"Mixed"};
function cardOf(b){const c=document.createElement("div");c.className="card";c.innerHTML=(b.title?"<h3>"+b.title+"</h3>":"")+(b.ins?'<div class="ins">'+b.ins+"</div>":"");return c}
function brkUpdate(){
  const regs=REG.filter(r=>r.cat);if(!regs.length)return;
  const by={};regs.forEach(r=>{(by[r.cat]=by[r.cat]||{ok:0,n:0,seen:0});by[r.cat].n++;if(r.ok)by[r.cat].ok++;if(r.done)by[r.cat].seen++});
  const tot=regs.filter(r=>r.ok).length,seen=regs.filter(r=>r.done).length;
  const h='<b>All graphs:</b> '+tot+" / "+regs.length+" correct"+(seen?" · "+seen+" answered":"")+'<div class="brkrow">'+Object.keys(TYN).filter(k=>by[k]).map(k=>'<span class="ty '+k+'">'+TYN[k]+' '+by[k].ok+"/"+by[k].n+"</span>").join("")+"</div>"+
   (()=>{const w=Object.keys(by).filter(k=>by[k].seen===by[k].n&&by[k].ok<by[k].n);return w.length?'<div class="brkw">Revise: '+w.map(k=>TYN[k]).join(", ")+".</div>":""})();
  document.querySelectorAll(".brk").forEach(e=>{e.innerHTML=h;e.classList.add("on")})}
function runSel(r,count){const v=r.ta.value;
  r.btns.forEach(b=>{b.className="tb"});
  if(!v){r.fb.className="fb";setOk(r,false);r.done=false;brkUpdate();return}
  const ok=r.cmp(v);if(count)r.tries=(r.tries||0)+1;
  r.btns.forEach(b=>{if(b.dataset.v===v)b.className="tb "+(ok?"ok":"no")});
  const show=ok||r.tries>=2;r.done=ok||r.tries>=2;
  if(show&&!ok)r.btns.forEach(b=>{if(b.dataset.v===r.ans)b.className="tb show"});
  r.fb.className="fb on "+(ok?"good":"bad");
  r.fb.innerHTML='<div class="hd"><span class="vd">'+(ok?"✓ Correct":"✗ Not yet")+'</span></div><div class="body"><div class="it '+(ok?"praise":"structure")+'"><div>'+(show?(ok?"Yes — ":"It is ")+"<b>"+TYN[r.ans]+"</b>. "+esc(r.why):"Use the four questions: steps? maps? two different graphs? more than one year? Try again.")+"</div></div></div>";
  setOk(r,ok);brkUpdate();save()}
function choiceUnit(si,ui,host,b){
  const card=cardOf(b);const regs=[];
  if(b.breakdown){const d=document.createElement("div");d.className="brk";card.appendChild(d)}
  b.items.forEach((q,i)=>{const id="s"+(uid++);
    const reg={id,key:b.key+"_"+i,step:si,unit:ui,counted:true,ok:false,kind:"select",ans:q.ans,cmp:v=>v===q.ans,why:q.why,cat:b.breakdown?q.cat:null,prompt:plain(q.prompt),tries:0};REG.push(reg);regs.push(reg);
    const d=document.createElement("div");d.className="q tq";
    d.innerHTML='<div class="tqg">'+(q.img?'<div class="gimg"><img src="'+q.img+'" alt=""></div>':"")+'<div><div class="p">'+q.prompt+'</div>'
     +'<select class="sel" id="'+id+'" data-noreport="1" hidden><option value=""></option>'+b.opts.map(o=>'<option value="'+o[0]+'">'+o[1]+"</option>").join("")+"</select>"
     +'<div class="tbs">'+b.opts.map(o=>'<button type="button" class="tb" data-v="'+o[0]+'">'+o[1]+"</button>").join("")+"</div>"
     +'<div class="fb" id="f'+id+'"></div></div></div>';
    card.appendChild(d);
    reg.ta=d.querySelector("#"+id);reg.fb=d.querySelector("#f"+id);reg.btns=[...d.querySelectorAll(".tb")];reg.wc=()=>{};
    reg.btns.forEach(bt=>bt.addEventListener("click",()=>{if(reg.done&&reg.ok)return;reg.ta.value=bt.dataset.v;ST.saved[reg.key]=bt.dataset.v;ST.tries[reg.key]=(reg.tries||0)+1;runSel(reg,true)}))});
  card.appendChild(blockBar(regs));host.appendChild(card)}

window.__lab={REG:REG};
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
      if(b.type==="html")units.push({label:b.tab||"Info",render:(ui,h)=>{const c=document.createElement("div");c.innerHTML=b.html;h.appendChild(c)}});
      else if(b.type==="choice")units.push({label:b.label,render:(ui,h)=>choiceUnit(si,ui,h,b)});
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
  bindInputs();
}
function showUnit(si,ui,scroll){const s=CH.steps[si];if(!s.subnav)return;ST.unit[si]=ui;
  s._units.forEach((u,k)=>{if(u.inline)return;u.box.style.display=k===ui?"":"none";const b=$("#u"+si+"_"+k);if(b)b.classList.toggle("on",k===ui)});
  $$("svg.chart",s._units[ui].box).forEach(c=>{c.classList.remove("draw");void c.getBoundingClientRect();c.classList.add("draw")});
  if(scroll){const t=$("#sec"+si);window.scrollTo({top:Math.max(0,t.getBoundingClientRect().top+window.scrollY-70)})}save()}
function showStep(si){ST.step=si;CH.steps.forEach((s,k)=>{$("#sec"+k).style.display=k===si?"":"none";$("#st"+k).classList.toggle("on",k===si)});
  const b=$("#st"+si);if(b&&b.scrollIntoView)b.scrollIntoView({block:"nearest",inline:"center"});
  const s=CH.steps[si];if(s.subnav)showUnit(si,Math.min(ST.unit[si]||0,s._units.length-1),false);save()}
function applyState(){
  for(const r of REG){const v=ST.saved[r.key];if(v==null||!r.ta)continue;r.ta.value=v;r.tries=ST.tries[r.key]||0;
    if(r.kind==="select"){if(v)runSel(r,false)}else{r.wc();if(ST.ok[r.key]){r.ta.className="ok";setOk(r,true)}}}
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
