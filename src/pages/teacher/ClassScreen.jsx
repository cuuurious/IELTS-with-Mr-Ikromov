import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import SpeakingSpinner from '../../components/practice/SpeakingSpinner'
import LessonDecks from '../../components/teacher/LessonDecks'

/*
 * CLASS SCREEN (2026-11-05). One page for the board in the lesson, big text and full screen.
 * 1 Jan 2027 (Jasur): only the Speaking spinner and the group's lessons with their class decks are left;
 * Warm-up, Group race, Common mistakes and Quiz were taken out.
 */

const TABS = [
  ['spinner', 'Spinner'],
  ['lessons', 'Lessons and decks'],
]

export default function ClassScreen() {
  const [groups, setGroups] = useState([])
  const [gid, setGid] = useState('')
  const [tab, setTab] = useState('spinner')
  const [full, setFull] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    supabase
      .from('groups')
      .select('id, name')
      .order('created_at')
      .then(({ data }) => {
        setGroups(data || [])
        if (data?.[0]) setGid(data[0].id)
      })
    const onFs = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    else rootRef.current?.requestFullscreen?.().catch(() => {})
  }

  return (
    <div ref={rootRef} className={`flex flex-col gap-4 ${full ? 'h-screen overflow-y-auto bg-ink p-6 sm:p-10' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <select value={gid} onChange={(e) => setGid(e.target.value)} className="focus-ring h-11 rounded-[12px] border border-line bg-panel px-3 text-[15px] font-extrabold text-paper" aria-label="Group">
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-1" role="tablist">
          {TABS.map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`focus-ring h-11 shrink-0 rounded-[12px] px-4 text-[14px] font-extrabold ${tab === k ? 'bg-brass text-onbrass' : 'bg-panel text-paper-dim hover:text-paper'}`}>
              {l}
            </button>
          ))}
        </div>
        <button type="button" onClick={toggleFull} className="focus-ring h-11 rounded-[12px] bg-saffron px-4 text-[14px] font-extrabold text-[#17213a]">
          {full ? 'Leave full screen' : 'Full screen'}
        </button>
      </div>
      {tab === 'spinner' && <SpeakingSpinner board owner={gid ? `group:${gid}` : 'class'} />}
      {tab === 'lessons' && gid && <LessonDecks groupId={gid} />}
    </div>
  )
}
