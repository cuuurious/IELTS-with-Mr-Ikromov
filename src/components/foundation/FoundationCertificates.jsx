import { useEffect, useRef, useState } from 'react'
import { loadCertificate } from '../../lib/fcourse'
import { CERT_HTML } from '../../lib/fcourseCertTemplate'

/*
 * FOUNDATION certificates (design A, Classic). One per month, automatic: it appears when the student has finished every lesson
 * of the months so far (12, 24 or 36 lessons). Cumulative wording, whole-course points and rank (fcourse_certificate).
 * Print button prints just the certificate as A4 landscape (the browser's "Save as PDF" makes the PDF).
 */
const dateText = () => new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'long', year: 'numeric' })
const withData = (c) => CERT_HTML.replace('<script>', `<script>window.MRI_CERT=${JSON.stringify({ name: c.name, month: c.month, points: c.points, rank: c.rank, of: c.of, date: dateText() }).replace(/</g, '\\u003c')};</script><script>`)

export default function FoundationCertificates() {
  const [certs, setCerts] = useState(null)
  const [show, setShow] = useState(null)
  const [error, setError] = useState('')
  const frame = useRef(null)
  useEffect(() => {
    let off = false
    Promise.all([1, 2, 3].map((m) => loadCertificate(m))).then((r) => !off && setCerts(r), (e) => !off && setError(e.message))
    return () => { off = true }
  }, [])
  if (error) return <p className="text-sm font-semibold">{error}</p>
  if (!certs) return <p className="text-sm font-semibold text-mist">Loading…</p>
  const print = () => { try { frame.current?.contentWindow?.focus(); frame.current?.contentWindow?.print() } catch { /* the browser blocked printing */ } }
  return (
    <div className="grid gap-3">
      {certs.map((c, i) => (
        <div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-line bg-panel p-4">
          <div>
            <p className="font-brand text-[16px] font-semibold">{i === 0 ? 'Month 1' : i === 1 ? 'First 2 months' : 'Whole course'} certificate</p>
            <p className="text-sm font-semibold text-mist">{c?.available ? `${c.points} points · rank ${c.rank} of ${c.of}` : `Finish all ${(i + 1) * 12} lessons to get it (${c?.finished ?? 0} finished)`}</p>
          </div>
          <button type="button" disabled={!c?.available} onClick={() => setShow(c)} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron disabled:bg-panel-2 disabled:text-mist">View certificate</button>
        </div>
      ))}
      {show && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-3" role="dialog" aria-modal="true">
          <div className="max-h-full w-full max-w-[1180px] overflow-auto rounded-[20px] bg-panel p-3">
            <div className="mb-2 flex gap-2">
              <button type="button" onClick={print} className="focus-ring h-10 rounded-[14px] bg-saffron px-4 text-sm font-extrabold text-onsaffron">Print / save as PDF</button>
              <button type="button" onClick={() => setShow(null)} className="focus-ring h-10 rounded-[14px] border border-line px-4 text-sm font-extrabold">Close</button>
            </div>
            <iframe ref={frame} title="Certificate" srcDoc={withData(show)} sandbox="allow-scripts allow-modals allow-same-origin" className="block h-[820px] w-[1123px] max-w-none border-0" />
          </div>
        </div>
      )}
    </div>
  )
}
