import { useState } from 'react'
import { reopenWriting } from '../../lib/fcourse'

/*
 * FOUNDATION, teacher: reopen a timed Workbook writing (Task 1 or Task 2) for one student (2 Jan 2027, migration 220).
 * The student's text stays in the box and they get a new timer. Old tries and points are never changed.
 */
export const canReopen = (kind, part) => kind === 'workbook' && (part === 'write' || part === 't1')

export default function ReopenWriting({ studentId, lesson, part, onDone }) {
  const [step, setStep] = useState('idle') // idle | ask | busy | done
  const [msg, setMsg] = useState('')
  const reopen = async () => {
    setStep('busy'); setMsg('')
    try {
      const r = await reopenWriting(studentId, lesson, part)
      setMsg(`Reopened. The student has a message about it and can press Start in the Workbook.${r?.practice ? ' They passed this before, so the new try is practice: no new points.' : ''}`)
      setStep('done')
      onDone?.()
    } catch (e) { setMsg(e.message); setStep('idle') }
  }
  const ask = step === 'ask' || step === 'busy'
  return (
    <div className="w-full" aria-live="polite">
      {ask ? (
        <div className="rounded-[14px] border border-line p-3">
          <p className="text-sm font-semibold">The student gets the full time again, and the text they already wrote stays in the box. The tries they have sent are kept.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={step === 'busy'} onClick={reopen} className="focus-ring h-11 rounded-[14px] bg-saffron px-4 text-sm font-extrabold text-onsaffron disabled:opacity-60">{step === 'busy' ? 'Reopening…' : 'Yes, reopen'}</button>
            <button type="button" disabled={step === 'busy'} onClick={() => setStep('idle')} className="focus-ring h-11 rounded-[14px] border border-line px-4 text-sm font-extrabold">Cancel</button>
          </div>
        </div>
      ) : step === 'idle' ? (
        <button type="button" onClick={() => { setMsg(''); setStep('ask') }} className="focus-ring h-11 rounded-[14px] bg-saffron px-4 text-sm font-extrabold text-onsaffron">Reopen this writing</button>
      ) : null}
      {msg && <p className={`mt-2 text-sm font-extrabold ${step === 'done' ? 'text-reading' : 'text-coral'}`}>{msg}</p>}
    </div>
  )
}
