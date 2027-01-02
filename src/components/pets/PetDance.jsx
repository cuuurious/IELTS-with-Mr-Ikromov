import { useEffect, useState } from 'react'
import { myPref } from '../../lib/fcourse'
import LivingPet from './LivingPet'
import { petKey } from './pets'

/*
 * "After a student completes a task, Luna or Rex should dance each time" (Jasur, 2 Jan 2027).
 * Any page calls petDance('text') from pets.js; the student's own pet comes up in the corner, dances and goes away.
 * It never blocks the page: taps go through it.
 */
export default function PetDance() {
  const [show, setShow] = useState(null) // { n, text, pet }
  useEffect(() => {
    let n = 0
    let off = false
    const go = async (e) => {
      const mine = ++n
      const pref = await myPref().catch(() => null)
      if (!off && mine === n) setShow({ n: mine, text: e.detail?.text || 'Well done!', pet: petKey(pref?.buddy) })
    }
    window.addEventListener('pet-dance', go)
    return () => { off = true; window.removeEventListener('pet-dance', go) }
  }, [])
  const n = show?.n
  useEffect(() => {
    if (!n) return undefined
    const t = setTimeout(() => setShow((s) => (s?.n === n ? null : s)), 12000) // in case the dance never reports back
    return () => clearTimeout(t)
  }, [n])
  if (!show) return null
  return (
    <div className="pointer-events-none fixed bottom-2 right-2 z-[2000] w-[200px] sm:bottom-4 sm:right-6 sm:w-[270px]" role="status">
      <p className="mx-auto mb-1 w-fit max-w-full rounded-[16px] border border-line bg-panel px-4 py-2 text-center text-[15px] font-extrabold text-paper shadow-lg">{show.text}</p>
      <Dancer key={show.n} pet={show.pet} onDone={() => setShow((s) => (s?.n === show.n ? null : s))} />
    </div>
  )
}

function Dancer({ pet, onDone }) {
  const [go, setGo] = useState(0)
  useEffect(() => { const t = setTimeout(() => setGo(1), 500); return () => clearTimeout(t) }, [])
  return <LivingPet pet={pet} pose="stand" dance={go} onDanced={onDone} label="Your buddy is dancing" className="h-[200px] w-full drop-shadow-[0_8px_8px_rgba(20,20,40,.25)] sm:h-[270px]" />
}
