import { useEffect, useRef, useState } from 'react'
import PageFrame from '../homework/PageFrame'
import { petDance } from '../pets/pets'
import SpeakingTask from '../speaking/SpeakingTask'
import { foundationSpeaking } from '../../lib/fcourseSpeaking'
import { fetchLessonVoice } from '../../lib/speaking'
import {
  createSaver,
  essayStart,
  loadProgress,
  openLesson,
  scorePart,
  revealKey,
  openVault,
  signedUrl,
  stateKey,
  submitForMarking,
  uploadRecording,
} from '../../lib/fcourse'

/*
 * FOUNDATION lesson player (class page or Workbook page) in the full-screen frame.
 *
 * The page lives in a same-origin frame. Before the page's own script runs, the host adds a small script
 * (bootstrap below) that gives the page these things and nothing else:
 *   MRI_NAME, MRI_SPEAK_BASE, MRI_AUDIO_BASE   the student's name and virtual audio folders. The host swaps each audio file for a
 *                                              short-lived signed link, so only enrolled students can hear it.
 *   MRIRecordingReady(id, blob)                uploads the recording, then calls MRIMarkUploaded(id).
 *   MRISubmitSpeaking({lesson, kind, ids})     hands the recordings in; the server marks them; the result comes back through MRISpeakResult.
 *   MRI_SPK                                    Speaking runs in the site's own screen (SpeakingTask): the page only shows a start card.
 *   MRI_HOST.score / .mark / .essayStart       the server marks the other parts (percentages, Translation, Ideas talk, Essay).
 *   MRI_HOST.parts()                           what the SERVER says is finished (the page's own flags are only for show).
 * The page's saved object (localStorage mri_l<N>_v1 / mri_w<N>_v1) is read every 2.5 s and sent to the server.
 */
const NO_TASK = { id: null, html_url: '' }
const VIRTUAL = 'https://fcourse.invalid/'

function bootstrap({ lesson, kind, name, parts }) {
  const key = stateKey(lesson, kind)
  return `<script>(function(){
var P=window.parent,V=${JSON.stringify(VIRTUAL)},KEY=${JSON.stringify(key)},last=null,PARTS=${JSON.stringify(parts || [])};
window.MRI_NAME=${JSON.stringify(name || 'Student')};window.MRI_SPEAK_BASE=V+'spk/';window.MRI_AUDIO_BASE=V+'art/';
var OA=window.Audio,d=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src'),OP=HTMLMediaElement.prototype.play;
// the signed link arrives a moment later: a play() asked for before it is kept and done when the link is in (29 Dec: the examiner was silent)
function setSrc(el,v){if(typeof v==='string'&&v.indexOf(V)===0){el.__mw=1;P.__fc.sign(v.slice(V.length)).then(function(u){d.set.call(el,u);el.__mw=0;if(el.__mp){el.__mp=0;var p=OP.call(el);if(p&&p.catch)p.catch(function(){el.dispatchEvent(new Event('error'))})}},function(){el.__mw=0;el.dispatchEvent(new Event('error'))})}else d.set.call(el,v)}
HTMLMediaElement.prototype.play=function(){if(this.__mw){this.__mp=1;return Promise.resolve()}return OP.call(this)};
window.Audio=function(u){var a=new OA();window.__mriA=a;if(u!=null)setSrc(a,u);return a};window.Audio.prototype=OA.prototype;
Object.defineProperty(HTMLMediaElement.prototype,'src',{configurable:true,get:d.get,set:function(v){setSrc(this,v)}});
function push(){try{var s=localStorage.getItem(KEY);if(s&&s!==last){last=s;P.__fc.state(s)}}catch(e){}}
setInterval(push,2500);addEventListener('pagehide',push);document.addEventListener('visibilitychange',function(){if(document.hidden)push()});
var paths={};
// the place of every recording is kept in the page's saved object (ST.up), so a reload or another phone can still hand it in
function saved(){try{return JP(localStorage.getItem(KEY)||'{}')||{}}catch(e){return {}}}
function pathOf(id){if(paths[id])return paths[id];var u=(saved().up||{})[id];return typeof u==='string'?u:null}
function secsOf(id){var s=(saved().sp||{})[id];return s&&s.s?Math.round(s.s):undefined}
window.MRIRecordingReady=function(id,blob){delete paths[id];P.__fc.recording(id,blob).then(function(p){paths[id]=p;if(window.MRIMarkUploaded)window.MRIMarkUploaded(id,p)},function(e){var el=document.getElementById('sv_'+id);if(el){el.style.display='';el.textContent='Upload failed: '+(e&&e.message||'try again')}})};
function qOf(id){try{var S=(window.DATA||{}).speak||{},m;if(id==='p2'){var C=S.card||{},ex=String(C.expl||'');return (C.title||'Part 2 cue card')+'. You should say: '+(C.bul||[]).join('; ')+(ex?'; '+(/^and /i.test(ex)?ex:'and explain '+ex):'')}
 if(m=/^p1_(\\d+)$/.exec(id)){var q=S.p1[+m[1]];return typeof q==='string'?q:q.q}
 if(m=/^p3_(\\d+)$/.exec(id)){var l=S.p3&&(S.p3.qs||S.p3),q3=l[+m[1]];return typeof q3==='string'?q3:q3.q}}catch(e){}return ''}
window.MRISubmitSpeaking=function(o){var ids=o.ids||[];var clips=ids.map(function(id){return{key:id,path:pathOf(id),secs:secsOf(id),part:id.charAt(1)==='2'?'2':id.charAt(1)==='3'?'3':'1',q:qOf(id)}}).filter(function(c){return c.path});
 if(!clips.length){if(window.MRISpeakResult)window.MRISpeakResult({error:'No recording has reached the site yet. Check your connection and record again.'});return}
 P.__fc.mark('speak',{clips:clips}).then(function(r){if(window.MRISpeakResult)window.MRISpeakResult(r)},function(e){if(window.MRISpeakResult)window.MRISpeakResult({error:e&&e.message||'Marking failed'})})};
window.MRISubmitArtP=function(id){return new Promise(function(res,rej){var n=0;(function w(){if(pathOf(id)){var A=(window.DATA||{}).art||{};P.__fc.mark('art',{clips:[{key:id,path:pathOf(id),secs:secsOf(id),part:'2',q:'Talk alone for up to 5 minutes about this question: '+(A.q||A.title||'the Ideas article')}]}).then(res,rej)}else if(++n>40){rej(new Error('Your recording is not uploaded yet. Record it, wait a moment, then press the button again.'))}else setTimeout(w,750)})()})};
// SPEAKING (Jasur, 29 Dec 2026): the questions, the hint words and the topic text are never on the page before the test is passed.
// The page shows one start card; the site's speaking screen asks the questions one by one. The list below is what MAY show.
var css=document.createElement('style');css.textContent='html:not(.mri-spk-ok) #p_speak>*:not(.pbn):not(#mri_go):not(#spx_lock):not(#spgo){display:none!important}#p_speak #bsend,#p_speak #msend,#p_speak .spk,#p_speak .timer,#p_speak .lis,#mri_go+.card.sand:not(#spx_lock),#rs_speak,#p_speak textarea,html:not(.mri-spk-res) #spgo{display:none!important}#mri_go b.t{display:block;font-size:20px;margin-bottom:4px}#mri_go p{margin:0 0 12px}';document.documentElement.appendChild(css);
// the page keeps its saved object (ST) inside its own script and reads it once, with JSON.parse: that is where we get hold of it
var STO=null,JP=JSON.parse,JS=JSON.stringify,first=null;try{first=localStorage.getItem(KEY);if(!first){first=last='{}';localStorage.setItem(KEY,first)}}catch(e){}
JSON.parse=function(t){var o=JP.apply(this,arguments);if(!STO&&first&&t===first&&o&&typeof o==='object'){STO=o;JSON.parse=JP}return o};
function stObj(){return STO}
window.MRI_SPK={speak:function(){return (window.DATA||{}).speak||null},saved:function(){return stObj()||saved()},
 setRun:function(x){var o=stObj(),s=saved();if(o)o.xr=x;s=o||s;s.xr=x;try{localStorage.setItem(KEY,JS(s))}catch(e){}push()},
 result:function(r){if(window.MRISpeakResult)window.MRISpeakResult(r);card()}};
function card(){var p=document.getElementById('p_speak');if(!p)return;var S=window.MRI_SPK.saved()||{},ok=PARTS.indexOf('speak')>=0||!!(S.spk&&S.spk.passed),H=document.documentElement;
 H.classList.toggle('mri-spk-ok',ok);H.classList.toggle('mri-spk-res',!!S.spk);
 var sp=(window.DATA||{}).speak;if(!sp||!p.firstElementChild)return;
 var g=document.getElementById('mri_go');if(!g||g.parentNode!==p){g=document.createElement('div');g.id='mri_go';g.className='card pink';var b=p.querySelector('.pbn');p.insertBefore(g,b?b.nextSibling:p.firstChild);g.__k=''}
 var n=S.xr&&!S.xr.sent?Object.keys(S.xr.clips||{}).length:0,k=(ok?'o':'n')+n+(S.spk?'r':'');if(g.__k===k)return;g.__k=k;
 g.innerHTML='<b class="t">'+(ok?'You passed Speaking':'Speaking test: Parts 1, 2 and 3')+'</b><p>'+(ok?'You can take the test again for practice.':n?'You answered '+n+' question'+(n>1?'s':'')+'. Your recordings are saved. Go on with the next question.':'The examiner asks the questions one by one, and each answer is recorded straight away. The questions are not written here. It takes 11 to 14 minutes, so find a quiet place first. You pass at band 6.0.')+'</p><button class="btn">'+(ok?'Practise again':n?'Go on with the test':S.spk?'Take the test again':'Start the Speaking test')+'</button>';
 g.querySelector('button').onclick=function(){P.__fc.openSpeaking()}}
setInterval(card,700);document.addEventListener('DOMContentLoaded',card);
window.MRI_HOST={score:function(part,a){return P.__fc.score(part,a)},mark:function(part,p){return P.__fc.mark(part,p)},essayStart:function(){return P.__fc.essayStart()},reveal:function(part,c){return P.__fc.reveal(part,c)},parts:function(){return PARTS},setParts:function(a){PARTS=a||[]}};
})()</script>`
}

export default function FoundationPlayer({ lesson, kind, studentId, studentName, title, onClose }) {
  const [html, setHtml] = useState(null)
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [tryNo, setTryNo] = useState(0)
  const [status, setStatus] = useState('Your work is saved on the site as you go.')
  const saver = useRef(null)
  const holdStatus = useRef(0) // until when a message stays instead of "Saved."
  const frame = useRef(null)
  const runRef = useRef(null)
  const partsRef = useRef([])
  const [speaking, setSpeaking] = useState(null) // the open Speaking test
  const leaveSpeaking = useRef(null)

  useEffect(() => {
    let cancelled = false
    setError('')
    openLesson(lesson, kind, studentId).then(
      (r) => {
        if (cancelled) return
        saver.current = createSaver({
          lesson,
          kind,
          studentId,
          rev: r.rev,
          onStatus: (x) => {
            if (x.stale) setStale(true)
            else if (x.error) setError('Your work could not be saved yet. Check your connection; it keeps trying.')
            else {
              setError('')
              if (Date.now() > holdStatus.current) setStatus('Saved.')
            }
          },
        })
        partsRef.current = r.parts
        const boot = bootstrap({ lesson, kind, name: studentName, parts: r.parts })
        // the bootstrap must run before the page's own scripts
        const at = r.html.search(/<script/i)
        setHtml(at >= 0 ? r.html.slice(0, at) + boot + r.html.slice(at) : boot + r.html)
      },
      (e) => !cancelled && setError(e.message || 'This lesson could not be opened.')
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson, kind, tryNo])

  // the bridge the injected script calls
  useEffect(() => {
    const syncParts = async () => {
      try {
        const p = await loadProgress()
        const l = (p?.lessons || []).find((x) => x.lesson === lesson)
        const parts = (kind === 'class' ? l?.class_parts : l?.workbook_parts) || []
        if (parts.some((x) => !partsRef.current.includes(x))) petDance('Part finished. Well done!')
        partsRef.current = parts
        frame.current?.MRI_HOST?.setParts(parts)
      } catch {
        /* the next result tries again */
      }
    }
    const win = () => document.querySelector('iframe[data-ielts-page]')?.contentWindow
    const recording = async (id, blob) => {
      // a weak connection: three tries before the student is asked to record again
      for (let i = 0; ; i++) {
        try {
          return await uploadRecording(studentId, lesson, kind, id.startsWith('art_') ? 'art' : 'speak', id, blob)
        } catch (e) {
          if (i >= 2) throw e
          await new Promise((r) => setTimeout(r, 3000 * (i + 1)))
        }
      }
    }
    const mark = async (part, payload) => {
      const r = await submitForMarking(lesson, kind, part, payload, part === 'write' ? runRef.current : null)
      syncParts()
      return r
    }
    window.__fc = {
      openSpeaking: () => {
        const page = win()?.MRI_SPK
        const speak = page?.speak()
        if (!speak) return
        setSpeaking(
          foundationSpeaking({
            lesson,
            kind,
            title: `${title} · Speaking`,
            // plain copies: the page may be closed while the test is open
            page: { speak: () => JSON.parse(JSON.stringify(speak)), saved: () => JSON.parse(JSON.stringify(page.saved() || {})), setRun: (x) => win()?.MRI_SPK?.setRun(x), result: (r) => win()?.MRI_SPK?.result(r) },
            upload: recording,
            sign: (rel) => signedUrl(lesson, rel),
            read: (texts) => fetchLessonVoice(lesson, kind, texts),
            mark: (clips) => mark('speak', { clips }),
          })
        )
      },
      sign: (rel) => signedUrl(lesson, rel),
      state: (s) => {
        try {
          saver.current?.push(JSON.parse(s))
        } catch {
          /* ignore a half-written value */
        }
      },
      recording,
      score: async (part, answers) => {
        const r = await scorePart(lesson, kind, part, answers)
        if (r?.passed) syncParts()
        // migration_189: a small spelling slip in the Writing challenge counts as right; tell the student where.
        const slips = Array.isArray(r?.slips) ? r.slips : []
        if (r?.passed && slips.length) {
          holdStatus.current = Date.now() + 60000
          setStatus(`Passed. ${slips.length === 1 ? 'One answer had' : `${slips.length} answers had`} a small spelling slip, accepted this time (question ${slips.map((s) => Number(s) + 1 || s).join(', ')}). Check the spelling.`)
        }
        return r
      },
      reveal: async (part, cipher) => openVault(await revealKey(lesson, kind, part), cipher),
      essayStart: async () => {
        const r = await essayStart(lesson)
        runRef.current = r.run
        return r
      },
      mark,
    }
    frame.current = { get MRI_HOST() { return win()?.MRI_HOST } }
    return () => {
      delete window.__fc
      saver.current?.flush() // leaving the lesson: send whatever was not saved yet
    }
  }, [lesson, kind, studentId, title])

  // the lesson page covers itself while it has no focus (its writing guard), so the focus goes back to it
  const closeSpeaking = () => {
    setSpeaking(null)
    setTimeout(() => document.querySelector('iframe[data-ielts-page]')?.contentWindow?.focus(), 100)
  }

  const cover = stale ? (
    <div className="mx-auto max-w-md p-6 text-center">
      <p className="font-brand text-[20px] font-semibold text-paper">This lesson was opened somewhere else</p>
      <p className="mt-2 text-sm font-semibold text-paper-dim">You have newer work from another tab or device. Close this one and open the lesson again to continue from there.</p>
      <button type="button" onClick={onClose} className="focus-ring mt-4 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron">
        Close this lesson
      </button>
    </div>
  ) : error && !html ? (
    <div className="mx-auto max-w-md p-6 text-center">
      <button type="button" onClick={() => setTryNo((n) => n + 1)} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron">
        Try again
      </button>
    </div>
  ) : speaking ? (
    <SpeakingTask key={speaking.key} task={NO_TASK} studentId={studentId} course={speaking} leaveRef={leaveSpeaking} onClose={closeSpeaking} />
  ) : null

  return <PageFrame title={title} kicker="Foundation course" html={html} sameOrigin mic error={error} onClose={onClose} status={status} cover={cover} onCloseCover={speaking && !stale ? () => leaveSpeaking.current?.() : onClose} />
}
