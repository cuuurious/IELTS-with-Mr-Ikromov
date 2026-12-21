import { useEffect, useRef, useState } from 'react'
import PageFrame from '../homework/PageFrame'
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
 *   MRI_HOST.score / .mark / .essayStart       the server marks the other parts (percentages, Translation, Ideas talk, Essay).
 *   MRI_HOST.parts()                           what the SERVER says is finished (the page's own flags are only for show).
 * The page's saved object (localStorage mri_l<N>_v1 / mri_w<N>_v1) is read every 2.5 s and sent to the server.
 */
const VIRTUAL = 'https://fcourse.invalid/'

function bootstrap({ lesson, kind, name, parts }) {
  const key = stateKey(lesson, kind)
  return `<script>(function(){
var P=window.parent,V=${JSON.stringify(VIRTUAL)},KEY=${JSON.stringify(key)},last=null,PARTS=${JSON.stringify(parts || [])};
window.MRI_NAME=${JSON.stringify(name || 'Student')};window.MRI_SPEAK_BASE=V+'spk/';window.MRI_AUDIO_BASE=V+'art/';
var OA=window.Audio,d=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');
function setSrc(el,v){if(typeof v==='string'&&v.indexOf(V)===0){P.__fc.sign(v.slice(V.length)).then(function(u){d.set.call(el,u)},function(){el.dispatchEvent(new Event('error'))})}else d.set.call(el,v)}
window.Audio=function(u){var a=new OA();if(u!=null)setSrc(a,u);return a};window.Audio.prototype=OA.prototype;
Object.defineProperty(HTMLMediaElement.prototype,'src',{configurable:true,get:d.get,set:function(v){setSrc(this,v)}});
function push(){try{var s=localStorage.getItem(KEY);if(s&&s!==last){last=s;P.__fc.state(s)}}catch(e){}}
setInterval(push,2500);addEventListener('pagehide',push);document.addEventListener('visibilitychange',function(){if(document.hidden)push()});
var paths={};
// the place of every recording is kept in the page's saved object (ST.up), so a reload or another phone can still hand it in
function saved(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){return {}}}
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
  const frame = useRef(null)
  const runRef = useRef(null)
  const partsRef = useRef([])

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
              setStatus('Saved.')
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
        partsRef.current = parts
        frame.current?.MRI_HOST?.setParts(parts)
      } catch {
        /* the next result tries again */
      }
    }
    const win = () => document.querySelector('iframe[data-ielts-page]')?.contentWindow
    window.__fc = {
      sign: (rel) => signedUrl(lesson, rel),
      state: (s) => {
        try {
          saver.current?.push(JSON.parse(s))
        } catch {
          /* ignore a half-written value */
        }
      },
      recording: async (id, blob) => {
        // a weak connection: three tries before the student is asked to record again
        for (let i = 0; ; i++) {
          try {
            return await uploadRecording(studentId, lesson, kind, id.startsWith('art_') ? 'art' : 'speak', id, blob)
          } catch (e) {
            if (i >= 2) throw e
            await new Promise((r) => setTimeout(r, 3000 * (i + 1)))
          }
        }
      },
      score: async (part, answers) => {
        const r = await scorePart(lesson, kind, part, answers)
        if (r?.passed) syncParts()
        return r
      },
      reveal: async (part, cipher) => openVault(await revealKey(lesson, kind, part), cipher),
      essayStart: async () => {
        const r = await essayStart(lesson)
        runRef.current = r.run
        return r
      },
      mark: async (part, payload) => {
        const r = await submitForMarking(lesson, kind, part, payload, part === 'write' ? runRef.current : null)
        syncParts()
        return r
      },
    }
    frame.current = { get MRI_HOST() { return win()?.MRI_HOST } }
    return () => {
      delete window.__fc
      saver.current?.flush() // leaving the lesson: send whatever was not saved yet
    }
  }, [lesson, kind, studentId])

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
  ) : null

  return <PageFrame title={title} kicker="Foundation course" html={html} sameOrigin mic error={error} onClose={onClose} status={status} cover={cover} onCloseCover={onClose} />
}
