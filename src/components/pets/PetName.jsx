import { useState } from 'react'
import { nameBuddy } from '../../lib/fcourse'

/** "Change name" on the blue band of the Foundation page (migration_179). An empty name goes back to Luna / Rex. */
export default function PetName({ pet, petName, onRename }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [err, setErr] = useState('')
  const own = pet === 'rex' ? 'Rex' : 'Luna'
  const save = async (e) => {
    e.preventDefault()
    setErr('')
    try { onRename((await nameBuddy(draft)) || ''); setOpen(false) } catch (er) { setErr(er.message) }
  }
  if (!open) return <button type="button" onClick={() => { setDraft(petName || ''); setErr(''); setOpen(true) }} className="focus-ring h-11 rounded-[14px] border border-white/50 px-4 text-[14px] font-extrabold text-white hover:bg-white/15">{petName ? 'Change name' : `Give ${own} a name`}</button>
  return (
    <form onSubmit={save} className="flex w-full flex-wrap items-center gap-2">
      <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={16} placeholder={own} aria-label="Your pet's name" className="h-11 w-[200px] rounded-[14px] bg-[#ffffff] px-3.5 text-[16px] font-bold text-[#14213d] outline-none" />
      <button type="submit" className="focus-ring h-11 rounded-[14px] bg-saffron px-4 text-[15px] font-extrabold text-onsaffron">Save name</button>
      <button type="button" onClick={() => setOpen(false)} className="focus-ring h-11 rounded-[14px] px-3 text-[15px] font-bold text-white underline">Cancel</button>
      <span className="w-full text-[13.5px] font-semibold text-white/90">{err || `2 to 16 letters. Leave it empty to go back to ${own}.`}</span>
    </form>
  )
}
