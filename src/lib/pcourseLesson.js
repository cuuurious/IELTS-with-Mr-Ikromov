/*
 * PRACTICE COURSE — the lesson file (2026-12-18).
 * Pure text work, no network: taking a lesson file apart when the teacher uploads it, and putting the page
 * together again when a student opens it.
 *
 * On upload the file is split into
 *   html    : the page WITHOUT answers, explanations, audioscript, word cards, model essays or speaking models
 *   answers : all of those (kept in the table pcourse_answers, which students cannot read)
 *   audios  : the four recordings
 * A part's answers are put back into the page only after the server has received that part (fillLesson on
 * opening, or the PAGE_SCRIPT below right after submitting). The teacher's original files are never changed.
 */
export const AUDIO_MARK = (i) => `__PCOURSE_AUDIO_${i}__`

/* Two small corrections every lesson needs (Mr Ikromov, 17 Dec): Reading submits itself at 60 minutes, so the
 * "Stop timer" button is hidden and the start screen says so. */
const FIXES = [
  [
    '<li>The <b>Stop timer</b> button pauses it; the timer keeps counting into extra time if you go over 60 minutes.</li>',
    '<li>When the 60 minutes are over, your answers are <b>submitted automatically</b>.</li>',
  ],
  // Writing now gets a band, so the page must not say the opposite.
  [
    'It does not give a band score: ask your teacher to mark your writing, and compare it with the band 9 models.',
    'Your band and feedback open on the course page in about a minute, under <b>My results and feedback</b>. Meanwhile, compare your writing with the band 9 models.',
  ],
  ['<button class="ebtn" id="etb_R">', '<button class="ebtn" id="etb_R" style="display:none">'],
]

/* ---------- reading and writing pieces of the page ---------- */

/** Where a JSON value that starts at `i` ends. */
function jsonEnd(s, i) {
  let depth = 0
  let str = false
  for (let k = i; k < s.length; k += 1) {
    const c = s[k]
    if (str) {
      if (c === '\\') k += 1
      else if (c === '"') str = false
    } else if (c === '"') str = true
    else if (c === '{' || c === '[') depth += 1
    else if (c === '}' || c === ']') {
      depth -= 1
      if (!depth) return k + 1
    }
  }
  return -1
}

function findVar(html, name) {
  const at = html.indexOf(`var ${name}=`)
  if (at < 0) return null
  const from = at + name.length + 5
  const to = jsonEnd(html, from)
  return to < 0 ? null : { from, to }
}
const readVar = (html, name) => {
  const p = findVar(html, name)
  return p ? JSON.parse(html.slice(p.from, p.to)) : null
}
const writeVar = (html, name, value) => {
  const p = findVar(html, name)
  return html.slice(0, p.from) + JSON.stringify(value).replace(/</g, '\\u003c') + html.slice(p.to)
}

/** The inside of the <div> that contains `mark` in its opening tag: [from, to]. */
function divInner(html, mark, start = 0) {
  const at = html.indexOf(mark, start)
  if (at < 0) return null
  const from = html.indexOf('>', at) + 1
  const re = /<div\b|<\/div>/g
  re.lastIndex = from
  let depth = 1
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0] === '</div>' ? -1 : 1
    if (!depth) return [from, m.index]
  }
  return null
}
const setInner = (html, span, value) => html.slice(0, span[0]) + value + html.slice(span[1])

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', apos: "'" }
export function plain(html) {
  return String(html || '')
    .replace(/<div class="wcn">[\s\S]*?<\/div>/g, '')
    .replace(/<\/p>|<br\s*\/?>/g, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
      if (e[0] !== '#') return ENT[e.toLowerCase()] ?? all
      return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
    })
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
const line = (html) => plain(html).replace(/\s+/g, ' ').trim()
const all = (re, s) => [...s.matchAll(re)]

/* ---------- speaking: the lesson's questions as the site's own speaking sets ---------- */

export function speakingSets(html) {
  const at = html.indexOf('id="p_speak"')
  const end = html.indexOf('id="p_ans"', at)
  if (at < 0 || end < 0) return []
  const cards = html.slice(at, end).split('<div class="card2">').slice(1)
  return cards.map((part) => {
    const spm = part.indexOf('<div class="spm"')
    const ask = spm < 0 ? part : part.slice(0, spm)
    const models = spm < 0 ? '' : part.slice(spm)
    const cue = line(/<div class="ct">([\s\S]*?)<\/div>/.exec(ask)?.[1])
    const mods = all(/<div class="mod">([\s\S]*?<\/p>)\s*(?:<div class="wcn">[\s\S]*?<\/div>)?<\/div>/g, models).map((m) => plain(m[1]))
    const questions = all(/<div class="pqh"><span class="qn">[^<]*<\/span>([\s\S]*?)<\/div>/g, ask).map((m) => line(m[1]))
    const phrases = all(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g, models).map((m) => [line(m[1]), line(m[2])])
    const model = (answer, ph = []) => (answer ? { answer, phrases: ph, grammar: [] } : null)
    return {
      part1: [],
      part2: {
        cue,
        bullets: all(/<li>([\s\S]*?)<\/li>/g, ask.slice(0, ask.indexOf('</ul>'))).map((m) => line(m[1])),
        explain: line(/<\/ul><div>([\s\S]*?)<\/div>/.exec(ask)?.[1]),
        rounding: { q: line(/Rounding-off question:([\s\S]*?)<\/div>/.exec(ask)?.[1]), model: model(mods[1]) },
        model: model(mods[0], phrases),
      },
      part3: {
        theme: cue.replace(/^Describe (an?|the|your|some)?\s*/i, ''),
        intro: line(/<b>EXAMINER<\/b>(We(?:’|'|&#x27;)ve been talking[\s\S]*?)<\/div>/.exec(ask)?.[1]),
        questions: questions.map((q, i) => ({ q, model: model(mods[i + 2]) })),
      },
    }
  })
}
const withoutModels = (c) => ({
  ...c,
  part2: { cue: c.part2.cue, bullets: c.part2.bullets, explain: c.part2.explain, rounding: { q: c.part2.rounding.q } },
  part3: { ...c.part3, questions: c.part3.questions.map((q) => ({ q: q.q })) },
})

/* ---------- upload: take the file apart ---------- */

const PLACE = { audscript: 'id="audscript"', m1: 'class="mdl" id="m1"', m2: 'class="mdl" id="m2"' }

export function splitLesson(text) {
  const audios = []
  let html = text.replace(/(<audio[^>]*?\bsrc=")data:audio\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=]+)(")/g, (m, a, b64, c) => {
    audios.push(b64)
    return `${a}${AUDIO_MARK(audios.length)}${c}`
  })
  for (const [from, to] of FIXES) html = html.split(from).join(to)

  const data = readVar(html, 'DATA')
  const lang = readVar(html, 'LANG')
  if (!data?.lesson || !data.key || !Array.isArray(lang)) throw new Error('This is not a lesson file of the course.')

  const box = (kind) => Object.fromEntries(lang.filter((b) => b.kind === kind).map((b) => [b.id, { words: b.words, grammar: b.grammar }]))
  const take = (mark) => {
    const span = divInner(html, mark)
    if (!span) throw new Error('A part of this lesson file is missing (model answers or audioscript).')
    const inner = html.slice(span[0], span[1])
    html = setInner(html, span, '')
    return inner
  }
  const sets = speakingSets(html)
  const ww = html.slice(html.indexOf('id="exam_W"'))
  const tasks = all(/<div class="tp">([\s\S]*?)<\/div>/g, ww).map((m) => plain(m[1]))
  const image = /<div class="im">\s*<img src="(data:image\/[^"]+)"/.exec(ww)?.[1] || null
  const answers = {
    R: { key: data.key.R, either: data.either?.R || [], expl: data.expl.R, lang: box('R') },
    L: { key: data.key.L, either: data.either?.L || [], expl: data.expl.L, lang: box('L'), audscript: take(PLACE.audscript) },
    W: { m1: take(PLACE.m1), m2: take(PLACE.m2), q1: tasks[0] || '', q2: tasks[1] || '', image },
    S: { sets, plain: sets.map(withoutModels) },
  }
  for (let span = divInner(html, 'class="spm"'), guard = 0; span && guard < 6; guard += 1) {
    html = setInner(html, span, '')
    span = divInner(html, 'class="spm"', span[0])
  }
  html = writeVar(html, 'DATA', { ...data, key: { L: {}, R: {} }, expl: { L: {}, R: {} } })
  html = writeVar(html, 'LANG', lang.map((b) => ({ ...b, words: [], grammar: [] })))

  const problems = []
  if (mainScriptEnd(html) < 0) problems.push('the page script was not recognised')
  if (audios.length !== 4) problems.push(`${audios.length} recordings instead of 4`)
  for (const t of ['R', 'L']) {
    const n = Object.values(answers[t].key).filter((k) => Array.isArray(k) && k.length).length
    if (n !== 40) problems.push(`${n} ${t === 'R' ? 'Reading' : 'Listening'} answers instead of 40`)
  }
  if (!answers.W.q1 || !answers.W.q2) problems.push('a Writing question was not found')
  if (!sets.length || sets.some((s) => !s.part2.cue || s.part3.questions.length < 3)) problems.push('the Speaking questions were not found')
  return { lesson: Number(data.lesson), html, audios, answers, problems }
}

/* ---------- opening: put the page together ---------- */

/** Puts back the answers of the parts this student has already submitted. */
export function fillLesson(html, unlocked) {
  const u = unlocked || {}
  let out = html
  if (u.reading || u.listening) {
    const data = readVar(out, 'DATA')
    const lang = readVar(out, 'LANG')
    for (const [t, part] of [['R', u.reading], ['L', u.listening]]) {
      if (!part) continue
      data.key[t] = part.key
      data.expl[t] = part.expl
      lang.forEach((b) => Object.assign(b, part.lang?.[b.id] || {}))
    }
    out = writeVar(writeVar(out, 'DATA', data), 'LANG', lang)
  }
  const put = (mark, value) => {
    const span = value && divInner(out, mark)
    if (span) out = setInner(out, span, value)
  }
  put(PLACE.audscript, u.listening?.audscript)
  put(PLACE.m1, u.writing?.m1)
  put(PLACE.m2, u.writing?.m2)
  return out
}

/* At the very start of the page. Watches the page's own saved state and tells the site (a) the whole state, so it
 * follows the student to another device, and (b) which parts are finished: Reading / Listening (submitted AND every
 * mistake reviewed) and the Language Boxes (every matching game completed and every card seen). */
const HOOK = `(function(){
var P=null,t=null,last='';
function pre(){try{return 'mri_pb'+window.DATA.lesson+'_'}catch(e){return null}}
function g(k){try{return localStorage.getItem(P+k)}catch(e){return null}}
function J(k){try{return JSON.parse(g(k))}catch(e){return null}}
function testDone(x){
  if(g('fin_'+x)!=='1')return false;
  var rg=false;try{rg=!!window.DATA.revgate}catch(e){}
  if(!rg)return true;
  var c=(J('checked')||{})[x]||{};
  for(var q=1;q<=40;q++){if(!c[q]&&g('rv_'+x+'_'+q)!=='1')return false}
  return true}
function boxes(kind){
  var L=window.LANG||[],n=0,ok=0;
  L.forEach(function(b){if(b.kind!==kind)return;n++;var m=g('lb_'+b.id+'_m'),s=J('lb_'+b.id+'_seen')||[];if(b.words.length&&m!==null&&s.length>=b.words.length)ok++});
  return n>0&&ok===n}
function snap(){
  P=pre();if(!P)return null;
  var st={},parts=[];
  for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf(P)===0)st[k]=localStorage.getItem(k)}
  if(testDone('R'))parts.push('reading');
  if(testDone('L'))parts.push('listening');
  if(boxes('R'))parts.push('lb_reading');
  if(boxes('L'))parts.push('lb_listening');
  return {type:'pcourse-state',lesson:window.DATA.lesson,state:st,parts:parts}}
function send(){var m=snap();if(!m)return;var s=JSON.stringify(m);if(s===last)return;last=s;parent.postMessage(m,'*')}
function later(){clearTimeout(t);t=setTimeout(send,700)}
var o=Storage.prototype.setItem;
Storage.prototype.setItem=function(k){var r=o.apply(this,arguments);try{if(String(k).indexOf('mri_pb')===0)later()}catch(e){}return r};
window.addEventListener('pagehide',send);
document.addEventListener('visibilitychange',function(){if(document.hidden)send()});
window.addEventListener('load',function(){setTimeout(send,1500)});
})();`

/* Goes INSIDE the page's own script, at its end, because the page keeps its functions private. The page marks a test itself, but it has no answers: so "submit" first sends the
 * student's answers to the site, waits for the key, and only then lets the page show the results. Writing is sent
 * the same way. When time runs out under the minimum words, the page's own message keeps the writing open. */
const PAGE_SCRIPT = `(function(){
var n=0,wait={},busy={};
function ask(part,payload,done,fail){var id=++n;wait[id]={done:done,fail:fail};parent.postMessage({type:'pcourse-submit',lesson:DATA.lesson,id:id,part:part,payload:payload},'*')}
window.addEventListener('message',function(e){if(e.source!==parent||!e.data||e.data.type!=='pcourse-reply')return;var w=wait[e.data.id];if(!w)return;delete wait[e.data.id];if(e.data.ok)w.done(e.data.unlock||{});else w.fail(e.data.error||'')});
function sending(){modalOpen('<h2>Sending your answers…</h2><p>Please keep this page open.</p>')}
function closeModal(){$('#modal').classList.remove('on')}
function failed(msg,again){modalOpen('<h2>Your answers were not sent</h2><p>'+esc(msg||'Check your internet connection.')+'</p><p>Nothing is lost: your answers are still here.</p><button class="btn" id="pcagain">Send again</button>');$('#pcagain').onclick=again}
function answers(t){var o={};for(var q=1;q<=40;q++){var g=eitherGroup(t,q);o[q]=g?chkSel(t,g):getA(t,q)}return o}
function lmin(){var a=+(sg('pc_l0')||0);return a?Math.min(9999,Math.round((Date.now()-a)/60000)):0}
if(AU[0])AU[0].addEventListener('play',function(){if(!+(sg('pc_l0')||0))ss('pc_l0',String(Date.now()))});
var own='';
[[w1,'pc_p1'],[w2,'pc_p2']].forEach(function(x){
  function keep(){own=x[0].value.slice(x[0].selectionStart,x[0].selectionEnd)}
  x[0].addEventListener('copy',keep);x[0].addEventListener('cut',keep);
  x[0].addEventListener('paste',function(e){var t='';try{t=e.clipboardData.getData('text')}catch(z){}if(t&&t.trim()!==own.trim())ss(x[1],String(+(sg(x[1])||0)+t.length))})});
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
  function go(){sending();ask('writing',{t1:w1.value,t2:w2.value,info:{paste1:+(sg('pc_p1')||0),paste2:+(sg('pc_p2')||0),minutes:Math.round((3600-Math.max(WX.rem||0,0))/60),late:WX.rem!==null&&WX.rem<=0}},function(u){
    if(u.m1)$('#m1').innerHTML=u.m1;if(u.m2)$('#m2').innerHTML=u.m2;
    busy.W=false;closeModal();after()},function(m){busy.W=false;failed(m,function(){busy.W=true;go()})})}
  go()}
var wfinish0=wfinish,wtimeUp0=wtimeUp;
wfinish=function(){sendW(wfinish0)};
wtimeUp=function(){ss('rem_W','0');if(wgate(true))return;sendW(wtimeUp0)};
var sp=$('#p_speak');if(sp){var d=document.createElement('div');d.className='note pcsp';d.innerHTML='<b>Speaking is a real test on the site.</b> The examiner asks each question out loud, you answer by microphone, and you get a band with feedback. The band 8 model answers open after you hand it in.<br><br><button class="btn" id="pcspeak">Open the Speaking test</button>';sp.appendChild(d);$('#pcspeak').onclick=function(){parent.postMessage({type:'pcourse-speaking',lesson:DATA.lesson},'*')}}
})();`
const PAGE_STYLE = '<style>#p_speak>*:not(.banner):not(.pcsp){display:none!important}#p_speak .pcsp{display:block!important}</style>'

/** The closing line of the page's main script (it stands just before the LANG script). */
function mainScriptEnd(html) {
  const lang = html.indexOf('<script>var LANG=')
  const at = lang < 0 ? -1 : html.lastIndexOf('})();', lang)
  return at > 0 && /^\}\)\(\);\s*<\/script>\s*$/.test(html.slice(at, lang)) ? at : -1
}

/* Only one part of the lesson, for normal homework: no tabs, no other parts, no lesson progress bar. */
const PART_PANE = { reading: 'read', listening: 'listen' }
export function dressPart(html, part) {
  const keep = PART_PANE[part]
  if (!keep) throw new Error('This lesson page cannot be opened.')
  const style = `<style>${['start', 'listen', 'read', 'write', 'speak', 'ans'].map((k) => `#t_${k}`).join(',')},[data-go],#pt,:has(>#pb){display:none!important}</style>`
  return dressLesson(html, style, `show('${keep}');show=function(){};`)
}

export function dressLesson(html, style = '', script = '') {
  const head = `<script>${HOOK}</script>${PAGE_STYLE}${style}`
  const withHead = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + head) : head + html
  const at = mainScriptEnd(withHead)
  if (at < 0) throw new Error('This lesson page cannot be opened.')
  return `${withHead.slice(0, at)}\n${PAGE_SCRIPT}\n${script}\n${withHead.slice(at)}`
}
