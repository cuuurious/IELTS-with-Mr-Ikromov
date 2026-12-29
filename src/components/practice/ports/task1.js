/* eslint-disable */
// Made by tools/native-pages/ports.mjs from the task1 pages. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
const CFG = DATA_.CFG;
const KEY = 'mrikromov-ielts-task1-' + CFG.no;
let secs = CFG.minutes * 60, timer = null, submitted = false;

/* ---------- storage (safe) ---------- */
function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
function load() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }

/* ---------- timer ---------- */
function tick() {
  secs--; if (secs < 0) secs = 0;
  const m = Math.floor(secs / 60), s = secs % 60;
  const el = document.getElementById('timer');
  el.textContent = m + ':' + (s < 10 ? '0' : '') + s;
  el.classList.toggle('low', secs <= 120);
  if (secs <= 0) { clearInterval(timer); timer = null; doSubmit(true); }
}
function startTimer() { if (!timer) timer = setInterval(tick, 1000); }

/* ---------- typing ---------- */
const ta = document.getElementById('answer');
function countWords(t) { t = t.trim(); return t ? t.split(/\s+/).length : 0; }
function onType() {
  ta.style.height = 'auto'; ta.style.height = Math.max(300, ta.scrollHeight) + 'px';
  const n = countWords(ta.value);
  document.getElementById('wordCount').textContent = n;
  document.getElementById('attempted').textContent = n + ' of ' + CFG.minWords + ' words';
  document.getElementById('nav').style.setProperty('--done', Math.min(100, n / CFG.minWords * 100) + '%');
  save(ta.value);
}
window.addEventListener('load', () => { ta.value = load(); onType(); startTimer(); });

/* ---------- submit ---------- */
function askSubmit() {
  const n = countWords(ta.value);
  if (!n) { document.getElementById('confirmText').textContent = 'Please write your report first.'; }
  else { document.getElementById('confirmText').textContent = 'You have written ' + n + ' words. After you submit, you can read it next to the sample answer.'; }
  document.getElementById('confirm').classList.add('show');
}
function closeConfirm() { document.getElementById('confirm').classList.remove('show'); }
function doSubmit(auto) {
  closeConfirm();
  const text = ta.value;
  if (!text.trim()) { if (!auto) return; }
  if (timer) { clearInterval(timer); timer = null; }
  submitted = true;
  showResults(text);
}
function backToEdit() {
  document.getElementById('results').style.display = 'none';
  document.getElementById('mainContainer').style.display = 'flex';
  document.getElementById('nav').style.display = 'flex';
  if (secs > 0) startTimer();
  window.scrollTo(0, 0);
}
function retake() {
  if (!confirm('This clears your report and restarts the timer. Continue?')) return;
  ta.value = ''; save(''); secs = CFG.minutes * 60; document.getElementById('timer').textContent = CFG.minutes + ':00';
  document.getElementById('timer').classList.remove('low'); backToEdit(); onType(); startTimer();
}

/* ---------- text helpers ---------- */
function paragraphs(t) { return t.split(/\n+/).map(s => s.trim()).filter(Boolean); }
function sentences(t) { return t.replace(/([.!?])\s+/g, '$1|').split('|').map(s => s.trim()).filter(Boolean); }
function esc(s) { return s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }

/* ---------- results screen ---------- */
function showResults(text) {
  const P = paragraphs(text);
  const words = countWords(text), sents = sentences(text).length;
  document.getElementById('stats').innerHTML =
    [[words, 'Words'], [P.length, 'Paragraphs'], [sents, 'Sentences'], [Math.max(0, CFG.minutes * 60 - secs) >= 60 ? Math.round((CFG.minutes * 60 - secs) / 60) + ' min' : '< 1 min', 'Time used']]
      .map(a => '<div class="word-stat"><div class="word-stat-number">' + a[0] + '</div><div class="word-stat-label">' + a[1] + '</div></div>').join('');
  const tagNames = ['Introduction', 'Overview', 'Body 1', 'Body 2'], tagCls = ['', 'o', 'b1', 'b2'];
  document.getElementById('mine').innerHTML = P.length ? P.map((p, i) => '<div class="p"><span class="tag ' + (tagCls[i] || '') + '">' + (tagNames[i] || 'Extra paragraph') + '</span><br>' + esc(p) + '</div>').join('') : '<div class="p">(nothing written)</div>';
  document.getElementById('myWords').textContent = words + ' words';
  document.getElementById('model').innerHTML = CFG.model.map((m, i) => '<div class="p"><span class="tag ' + (tagCls[i] || '') + '">' + tagNames[i] + '</span><br>' + m + '</div>').join('');
  document.getElementById('modelWords').textContent = CFG.modelWords + ' words';
  document.getElementById('mainContainer').style.display = 'none';
  document.getElementById('nav').style.display = 'none';
  document.getElementById('results').style.display = 'block';
  window.scrollTo(0, 0);
  try { parent.postMessage({ type: 'ielts-essay-submitted', text: text }, '*'); } catch (e) {}
}
function downloadReport() {
  let t = "Mr.Ikromov's IELTS · Writing Task 1 · Task " + CFG.no + '\n' + CFG.title + '\n\n';
  t += 'YOUR ANSWER\n' + ta.value + '\n';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); a.download = 'Task_' + CFG.no + '_report.txt'; a.click();
}

  env.connect({ onType, backToEdit, downloadReport, retake, askSubmit, closeConfirm, doSubmit });
  })();
}
