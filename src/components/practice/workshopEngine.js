/*
 * The Reading Workshop, moved into the site (2026-12-19). This is the old pages' Workshop script, kept close to
 * the original so it behaves the same: word cards (with read-aloud), meaning match, translation match, use the
 * words, the paraphrase table and the evidence hunt. Changes:
 *   - it works inside one element of the site instead of the whole page;
 *   - the parts that show answers (paraphrase table, evidence hunt) only get their data after the hand-in
 *     (Jasur, 19 Dec: "words before, evidence after"); the server sends it (native_page_extras);
 *   - finished parts are reported to the site through onMark.
 * All text from the content file goes through esc() before it is put on the screen.
 */
export const BEFORE_STEPS = ['cards', 'mean', 'uz', 'use']
const STEP_TITLES = { cards: '1 Word cards', mean: '2 Meaning match', uz: '3 Translation match', use: '4 Use the words', para: '5 Paraphrase table', evid: '6 Evidence hunt' }

export function mountWorkshop(root, D, { onMark, done: doneIn = [], after = null, heldBack = false } = {}) {
  const $ = (s, r) => (r || root).querySelector(s)
  root.innerHTML = '<div class="ws-tabs"></div><div class="ws-main"></div>'
  const main = $('.ws-main')
  const tabsEl = $('.ws-tabs')
  const done = Object.fromEntries(doneIn.map((d) => [d, 1]))
  let extra = after // { ptab, evid } after the hand-in
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  function shuffle(a) {
    a = a.slice()
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  // ---------- read aloud (Web Speech API)
  const TTS = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
  let voice = null
  let speakTok = 0
  function pickVoice() {
    try {
      const v = speechSynthesis.getVoices()
      voice = v.find((x) => /^en[-_]GB/i.test(x.lang)) || v.find((x) => /^en[-_]US/i.test(x.lang)) || v.find((x) => /^en/i.test(x.lang)) || null
    } catch {
      /* no voices */
    }
  }
  if (TTS) {
    pickVoice()
    try {
      speechSynthesis.addEventListener('voiceschanged', pickVoice)
    } catch {
      /* old browser */
    }
  }
  const sayText = (t) => String(t).replace(/\([^)]*\)/g, ' ').replace(/\//g, ' or ').replace(/[\u2026_]+/g, ' ').replace(/\s+/g, ' ').trim()
  let readStop = null
  function stopSpeech() {
    if (!TTS) return
    speakTok++
    try {
      speechSynthesis.cancel()
    } catch {
      /* ignore */
    }
    root.querySelectorAll('.ws-say.on').forEach((b) => b.classList.remove('on'))
  }
  function stopSay() {
    if (readStop) readStop()
    stopSpeech()
  }
  function say(t, rate, after2, btn) {
    if (!TTS) {
      if (after2) after2()
      return
    }
    stopSpeech()
    const tok = speakTok
    const u = new SpeechSynthesisUtterance(sayText(t))
    u.lang = voice ? voice.lang : 'en-GB'
    if (voice) u.voice = voice
    u.rate = rate || 0.9
    if (btn) btn.classList.add('on')
    u.onend = u.onerror = () => {
      if (btn) btn.classList.remove('on')
      if (after2 && tok === speakTok) after2()
    }
    try {
      speechSynthesis.speak(u)
    } catch {
      if (after2) after2()
    }
  }
  function sayBtn(txt, cls, rate) {
    if (!TTS) return null
    const b = document.createElement('button')
    b.type = 'button'
    b.className = `ws-say ${cls || ''}`
    b.innerHTML = '&#128266;'
    b.title = 'Listen'
    b.setAttribute('aria-label', 'Listen')
    b.onclick = (e) => {
      e.stopPropagation()
      e.preventDefault()
      say(txt, rate, null, b)
    }
    return b
  }
  const steps = () => [...BEFORE_STEPS, ...(extra ? [...(extra.ptab?.length ? ['para'] : []), ...(extra.evid?.length ? ['evid'] : [])] : [])]
  function mark(id) {
    done[id] = 1
    drawTabs()
    onMark?.(id)
  }
  let cur = 'cards'
  function drawTabs() {
    tabsEl.innerHTML = ''
    for (const id of steps()) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = `ws-tab${cur === id ? ' on' : ''}`
      b.innerHTML = esc(STEP_TITLES[id]) + (done[id] ? '<span class="ws-done">&#10003;</span>' : '')
      b.onclick = () => go(id)
      tabsEl.appendChild(b)
    }
    if (!extra) {
      const n = document.createElement('span')
      n.className = 'ws-later'
      n.textContent = heldBack
        ? 'The paraphrase table and the evidence hunt open when every question has an answer. Press Try again and fill in the empty ones.'
        : 'Paraphrase table and evidence hunt open after you hand in.'
      tabsEl.appendChild(n)
    }
  }
  function go(id) {
    stopSay()
    if (!steps().includes(id)) id = 'cards'
    cur = id
    drawTabs()
    main.innerHTML = ''
    ;({ cards, mean: () => match('mean'), uz: () => match('uz'), use, para, evid })[id]()
    root.scrollTop = 0
  }
  // ---------- flashcards
  function cards() {
    let order = D.words.map((w, i) => i)
    let i = 0
    const known = new Set()
    let auto = true
    let reading = false
    readStop = () => {
      reading = false
    }
    main.innerHTML =
      '<div class="ws-card-h">Word cards</div><p class="ws-help">Read the word, say it aloud, then click the card to see the meaning, the Uzbek translation and an example. Press the speaker to <b>hear</b> the word or the example sentence. Mark each card as <b>Know it</b> or <b>Still learning</b>.</p><div class="ws-prog" id="fcp"></div><div class="ws-fc"><div class="ws-fc-in" id="fci"></div></div><div class="ws-row"><button type="button" class="ws-btn" id="fcprev">&larr; Back</button><button type="button" class="ws-btn bad" id="fcno">Still learning</button><button type="button" class="ws-btn good" id="fcyes">Know it</button><button type="button" class="ws-btn" id="fcnext">Next &rarr;</button></div><div class="ws-row"><button type="button" class="ws-btn" id="fcsh">Shuffle</button>' +
      (TTS ? '<button type="button" class="ws-btn pri" id="fcall">&#9654; Read all words aloud</button>' : '') +
      '</div>' +
      (TTS ? '<label class="ws-tick"><input type="checkbox" id="fcauto" checked> Say each new word automatically</label>' : '<div class="ws-prog">Your browser has no speech voice, so the listen buttons are hidden.</div>')
    const fci = $('#fci')
    function draw(speak) {
      const w = D.words[order[i]]
      fci.classList.remove('flip')
      fci.innerHTML = `<div class="ws-face"><div class="ws-word">${esc(w.head)}</div><div class="ws-pos">${esc(w.pos)}</div><div class="ws-faceRow" id="fsf"></div><div class="ws-hint">Click to flip</div></div><div class="ws-face ws-back"><div class="ws-uz">${esc(w.uz)}</div><div class="ws-def">${esc(w.df)}</div><div class="ws-ex">${esc(w.ex)}</div><div class="ws-faceRow" id="fsb"></div></div>`
      if (TTS) {
        const a = sayBtn(w.head, '', 0.8)
        $('#fsf').appendChild(a)
        const b1 = sayBtn(w.head, '', 0.8)
        const b2 = sayBtn(w.ex, '', 0.9)
        const bx = $('#fsb')
        const l1 = document.createElement('span')
        l1.className = 'ws-hint'
        l1.style.margin = '0'
        l1.textContent = 'word'
        const l2 = document.createElement('span')
        l2.className = 'ws-hint'
        l2.style.margin = '0'
        l2.textContent = 'example'
        bx.append(b1, l1, b2, l2)
        if (speak && auto && !reading) say(w.head, 0.8, null, a)
      }
      $('#fcp').textContent = `Card ${i + 1} of ${order.length} • Known: ${known.size}`
    }
    fci.onclick = () => fci.classList.toggle('flip')
    function stopAll() {
      reading = false
      stopSay()
      const b = $('#fcall')
      if (b) b.innerHTML = '&#9654; Read all words aloud'
    }
    $('#fcprev').onclick = () => {
      stopAll()
      i = (i - 1 + order.length) % order.length
      draw(true)
    }
    $('#fcnext').onclick = () => {
      stopAll()
      i = (i + 1) % order.length
      draw(true)
    }
    $('#fcyes').onclick = () => {
      stopAll()
      known.add(order[i])
      if (known.size === order.length) mark('cards')
      i = (i + 1) % order.length
      draw(true)
    }
    $('#fcno').onclick = () => {
      stopAll()
      known.delete(order[i])
      i = (i + 1) % order.length
      draw(true)
    }
    $('#fcsh').onclick = () => {
      stopAll()
      order = shuffle(order)
      i = 0
      draw(true)
    }
    const ca = $('#fcauto')
    if (ca)
      ca.onchange = () => {
        auto = ca.checked
      }
    const all = $('#fcall')
    if (all)
      all.onclick = () => {
        if (reading) {
          stopAll()
          return
        }
        reading = true
        all.innerHTML = '&#9632; Stop'
        i = 0
        draw(false)
        ;(function step() {
          if (!reading) return
          const w = D.words[order[i]]
          fci.classList.remove('flip')
          say(w.head, 0.8, () => {
            if (!reading) return
            setTimeout(() => {
              if (!reading) return
              fci.classList.add('flip')
              say(w.ex, 0.9, () => {
                if (!reading) return
                setTimeout(() => {
                  if (!reading) return
                  if (i < order.length - 1) {
                    i++
                    draw(false)
                    step()
                  } else stopAll()
                }, 700)
              })
            }, 500)
          })
        })()
      }
    draw(true)
  }
  // ---------- matching (meaning / uzbek / paraphrase)
  function matchUI(title, help, pairs, doneKey) {
    const CH = 6
    let round = 0
    let total = 0
    const rounds = []
    for (let k = 0; k < pairs.length; k += CH) rounds.push(pairs.slice(k, k + CH))
    function draw() {
      const R = rounds[round]
      let sel = null
      let ok = 0
      const left = R.map((p, i) => ({ i, t: p[0], s: p[2] }))
      const right = shuffle(R.map((p, i) => ({ i, t: p[1] })))
      main.innerHTML = `<div class="ws-card-h">${title}</div><p class="ws-help">${help}</p><div class="ws-prog">Round ${round + 1} of ${rounds.length} • Matched so far: ${total} / ${pairs.length}</div><div class="ws-cols"><div id="mL"></div><div id="mR"></div></div><div class="ws-score" id="msc"></div><div class="ws-row"><button type="button" class="ws-btn" id="mre">Restart this round</button></div>`
      function mk(arr, box, side) {
        arr.forEach((o) => {
          const d = document.createElement('div')
          d.className = 'ws-item'
          d.innerHTML = o.t
          d.dataset.i = o.i
          if (side === 'L' && o.s) {
            const sb = sayBtn(o.s, 'sm')
            if (sb) {
              sb.style.float = 'right'
              d.appendChild(sb)
            }
          }
          d.onclick = () => {
            if (d.classList.contains('ok')) return
            if (!sel || sel.side === side) {
              if (sel) sel.el.classList.remove('sel')
              sel = { el: d, side, i: o.i }
              d.classList.add('sel')
              return
            }
            const a = sel
            sel = null
            a.el.classList.remove('sel')
            if (a.i === o.i) {
              a.el.classList.add('ok')
              d.classList.add('ok')
              ok++
              total++
              if (ok === R.length) {
                if (round < rounds.length - 1) {
                  $('#msc').innerHTML = 'Round complete! <button type="button" class="ws-btn pri" id="mnx">Next round &rarr;</button>'
                  $('#mnx').onclick = () => {
                    round++
                    draw()
                  }
                } else {
                  $('#msc').textContent = `✓ All ${pairs.length} matched – well done!`
                  mark(doneKey)
                }
              }
            } else {
              a.el.classList.add('no')
              d.classList.add('no')
              setTimeout(() => {
                a.el.classList.remove('no')
                d.classList.remove('no')
              }, 450)
            }
          }
          box.appendChild(d)
        })
      }
      mk(left, $('#mL'), 'L')
      mk(right, $('#mR'), 'R')
      $('#mre').onclick = () => {
        total -= ok
        draw()
      }
    }
    draw()
  }
  function match(kind) {
    if (kind === 'mean') matchUI('Meaning match', 'Click a word, then click its meaning. Wrong pairs shake – try again.', D.words.map((w) => [`<b>${esc(w.head)}</b>`, esc(w.df), w.head]), 'mean')
    else matchUI('Translation match', 'Click an English word, then click its Uzbek translation.', D.words.map((w) => [`<b>${esc(w.head)}</b>`, `<span class="ws-uzb">${esc(w.uz)}</span>`, w.head]), 'uz')
  }
  function para() {
    matchUI(
      'Paraphrase table',
      'The questions never copy the passage. Match each <b>word or phrase from the questions</b> with the <b>words used in the passage</b> that mean the same thing.',
      (extra?.ptab || []).map((p) => [esc(p[0]), esc(p[1])]),
      'para'
    )
  }
  // ---------- evidence hunt
  const mkEv = (t) => esc(t).split(String.fromCharCode(1)).join("<mark>").split(String.fromCharCode(2)).join("</mark>")
  function wrongFlash(el) {
    el.classList.add('no')
    setTimeout(() => el.classList.remove('no'), 500)
  }
  function evid() {
    const Q = extra?.evid || []
    let okc = 0
    main.innerHTML =
      '<div class="ws-card-h">Evidence hunt</div><p class="ws-help">Your answers are handed in, so now <b>prove them</b>. In IELTS every answer is supported by one place in the passage. Each question below shows its <b>correct answer</b>. Your job: <b>find the sentence in the passage that gives the evidence</b>. If the answer is Not Given, choose &ldquo;None of these sentences answers the question.&rdquo;</p><div class="ws-prog" id="evp"></div><div id="evb"></div><div class="ws-prog" id="evs"></div>'
    const box = $('#evb')
    function upd() {
      $('#evp').textContent = `Completed ${okc} of ${Q.length}`
      if (okc === Q.length) {
        $('#evs').textContent = '✓ Every piece of evidence found – well done!'
        mark('evid')
      }
    }
    Q.forEach((q) => {
      const c = document.createElement('div')
      c.className = 'ev-card'
      let evOk = false
      let wrongE = 0
      let ans = q.g || ''
      if (!ans) {
        if (q.k === 'TF3' || q.k === 'WP' || q.k === 'GAP') ans = q.a
        else if (q.k === 'MC') {
          const o = (q.opts || []).find((x) => x[0] === q.a)
          ans = q.a + (o ? `  ${o[1]}` : '')
        }
      }
      c.innerHTML = `<div><b>${/[–-]/.test(String(q.n)) ? 'Questions ' : 'Question '}${esc(String(q.n).replace(/[A-Z]$/, ''))}</b> · <span class="ev-tag">${esc(q.lab)}</span></div><div class="ev-q">${esc(q.q)}</div>${ans ? `<div class="ev-given"><b>Correct answer:</b> ${esc(ans)}</div>` : ''}<div class="ev-task">${esc(q.t || 'Which sentence in the passage gives the evidence?')}</div><div class="ev-opts"></div><div class="ev-why"></div>`
      const ob = c.querySelector('.ev-opts')
      const why = c.querySelector('.ev-why')
      function hint() {
        if (!why.dataset.h && wrongE >= 2) {
          why.dataset.h = 1
          why.style.display = 'block'
          why.innerHTML = 'Hint: the question never copies the passage. Look for a sentence with <b>different words that mean the same thing</b> – and check every detail (names, numbers, direction) before you decide.'
        }
      }
      const idx = (q.o || []).map((_, i) => i)
      shuffle(idx).forEach((i) => {
        const d = document.createElement('div')
        d.className = 'ev-opt'
        d.textContent = q.o[i]
        d.onclick = () => {
          if (evOk) return
          if (i === q.c) {
            evOk = true
            d.classList.add('ok')
            ob.querySelectorAll('.ev-opt').forEach((x) => x.classList.add('lock'))
            if (i === q.o.length - 1) {
              why.innerHTML = '<b>Correct – NOT GIVEN.</b> These sentences are on the same topic, but none of them says what the question asks. If the passage never states it (and never states the opposite), the answer is Not Given.'
            } else {
              d.innerHTML = mkEv(q.ev)
              why.innerHTML = '<b>Evidence found.</b> The highlighted words are the ones that match the question – notice how the passage paraphrases it.'
            }
            why.style.display = 'block'
            okc++
            upd()
          } else {
            wrongE++
            wrongFlash(d)
            hint()
          }
        }
        ob.appendChild(d)
      })
      box.appendChild(c)
    })
    upd()
  }
  // ---------- use the words (cloze)
  function use() {
    const S = D.cloze || []
    let picked = null
    main.innerHTML =
      '<div class="ws-card-h">Use the words</div><p class="ws-help">Click a word in the bank, then click the gap where it fits. The Uzbek hint is under each sentence. You may need to change the shape of a word – the bank already shows the correct form.</p><div class="ws-bank" id="bank"></div><div id="sents"></div><div class="ws-score" id="usc"></div>'
    const bank = $('#bank')
    const box = $('#sents')
    let correct = 0
    shuffle(S.map((s, i) => i)).forEach((i) => {
      const c = document.createElement('span')
      c.className = 'ws-chip'
      c.textContent = S[i].tok
      c.dataset.i = i
      c.onclick = () => {
        bank.querySelectorAll('.ws-chip').forEach((x) => x.classList.remove('sel'))
        if (picked === i) {
          picked = null
          return
        }
        picked = i
        c.classList.add('sel')
      }
      bank.appendChild(c)
    })
    S.forEach((s, i) => {
      const d = document.createElement('div')
      d.className = 'ws-sent'
      d.innerHTML = `${esc(s.pre)}<span class="ws-blank" data-i="${i}">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>${esc(s.post)}<span class="ws-clue">${esc(s.uz)} – ${esc(s.df)}</span>`
      const b = d.querySelector('.ws-blank')
      b.onclick = () => {
        if (b.classList.contains('ok') || picked === null) return
        if (picked === i) {
          b.textContent = S[i].tok
          b.classList.remove('no')
          b.classList.add('ok')
          const chip = bank.querySelector(`.ws-chip[data-i="${picked}"]`)
          chip.classList.remove('sel')
          chip.classList.add('used')
          picked = null
          correct++
          say(S[i].pre + S[i].tok + S[i].post, 0.95)
          if (correct === S.length) {
            $('#usc').textContent = '✓ All sentences complete!'
            mark('use')
          }
        } else {
          b.classList.add('no')
          b.textContent = bank.querySelector(`.ws-chip[data-i="${picked}"]`).textContent
          setTimeout(() => {
            b.classList.remove('no')
            b.innerHTML = '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'
          }, 700)
        }
      }
      box.appendChild(d)
    })
  }

  go('cards')
  return {
    go,
    setAfter(next) {
      extra = next
      drawTabs()
    },
    destroy() {
      stopSay()
      try {
        speechSynthesis.removeEventListener('voiceschanged', pickVoice)
      } catch {
        /* ignore */
      }
      root.innerHTML = ''
    },
  }
}
