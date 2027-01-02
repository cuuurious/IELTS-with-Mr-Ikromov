import { useState } from 'react'
import { stickerUrl, useMyStickers } from '../lib/stickers'

/*
 * The Stickers tab of the emoji panel (2 Jan 2027): tap a sticker to send it.
 * Stickers the student has not collected yet are pale; tapping one says how to get it.
 */
const Note = ({ title, children }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
    <img src="/stickers/luna/repeat.webp" alt="" width="112" height="112" />
    <div className="text-[15px] font-bold text-paper">{title}</div>
    <div className="text-[13px] text-mist">{children}</div>
  </div>
)

export default function StickerTab({ onSend }) {
  const { status, packs } = useMyStickers(true)
  const [hint, setHint] = useState(null) // the sticker that was tapped but is not collected yet

  if (status === 'loading') return <p className="m-auto text-[13px] text-mist">Opening your stickers…</p>
  if (status === 'soon') return <Note title="Stickers are coming">For now, pick an emoji from the Emoji tab.</Note>
  if (status === 'error') return <Note title="Your stickers did not load">Check the internet, then open this tab again.</Note>
  if (!packs.length) return <Note title="No stickers yet">Visit Luna or Rex at home. Every new thing you do together gives you a sticker to send here.</Note>

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {packs.map(({ pet, name, own, todo }) => (
          <section key={pet} aria-label={`${name}’s stickers`}>
            <div className="flex items-baseline justify-between px-1.5 pb-1 pt-3 text-[13px]">
              <h3 className="font-semibold text-mist">{name}</h3>
              {todo.length > 0 && <span className="text-mist">{own.length} of {own.length + todo.length} collected</span>}
            </div>
            {own.length > 0 && (
              <div className="grid grid-cols-4 gap-1">
                {own.map((s) => (
                  <button key={s.id} type="button" onClick={() => onSend(pet, s)} title={s.name} aria-label={`Send the sticker ${s.name}`} className="focus-ring rounded-[14px] p-0.5 transition hover:scale-105 hover:bg-panel-2">
                    <img src={stickerUrl(pet, s.id)} alt="" loading="lazy" draggable={false} className="aspect-square w-full" />
                  </button>
                ))}
              </div>
            )}
            {todo.length > 0 && (
              <>
                <p className="px-1.5 pb-1 pt-3 text-[13px] text-mist">Collect these at {name}’s home. Tap one to see how.</p>
                <div className="grid grid-cols-5 gap-1">
                  {todo.map((s) => (
                    <button key={s.id} type="button" onClick={() => setHint(s)} title={s.name} aria-label={`${s.name}, not collected yet`} className="focus-ring rounded-[14px] p-1 transition hover:bg-panel-2">
                      <img src={stickerUrl(pet, s.id)} alt="" loading="lazy" draggable={false} className="aspect-square w-full opacity-45 grayscale" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        ))}
      </div>
      {hint && (
        <p role="status" className="shrink-0 border-t border-line px-4 py-2.5 text-[13.5px] text-paper">
          <b>{hint.name}:</b> {hint.how}.
        </p>
      )}
    </>
  )
}
