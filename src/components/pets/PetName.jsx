import { useState } from 'react'
import Icon from '../Icon'
import { nameBuddy } from '../../lib/fcourse'

/** The pet's name on a white tag under the pet, on the blue band of the Foundation page. The pencil changes it (migration_179).
    An empty name goes back to Luna / Rex. */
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
  if (!open) {
    return (
      <button type="button" aria-label={`${petName || own}. Change the name`} onClick={() => { setDraft(petName || ''); setErr(''); setOpen(true) }}
        className="focus-ring mt-1.5 flex min-h-11 items-center gap-2.5 whitespace-nowrap rounded-[14px] bg-[#ffffff] px-4 font-brand text-[20px] font-semibold leading-tight text-[#1d3f8f] hover:bg-[#eef3ff] sm:text-[24px]">
        {petName || own}<Icon name="pencil" className="h-4 w-4" />
      </button>
    )
  }
  return (
    <form onSubmit={save} className="mt-1.5 flex w-[230px] flex-wrap items-center gap-2">
      <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={16} placeholder={own} aria-label="Your pet's name" className="h-11 w-full rounded-[14px] bg-[#ffffff] px-3.5 text-[16px] font-bold text-[#14213d] outline-none" />
      <button type="submit" className="focus-ring h-11 flex-1 rounded-[14px] bg-saffron px-4 text-[15px] font-extrabold text-onsaffron">Save</button>
      <button type="button" onClick={() => setOpen(false)} className="focus-ring h-11 rounded-[14px] px-3 text-[15px] font-bold text-white underline">Cancel</button>
      {err && <span role="alert" className="w-full text-[13.5px] font-semibold text-white">{err}</span>}
    </form>
  )
}
