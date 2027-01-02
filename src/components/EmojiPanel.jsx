import { useEffect, useRef, useState } from 'react'
import AnimatedEmoji from './AnimatedEmoji'
import StickerTab from './StickerTab'

/*
 * Telegram-style emoji panel for the chat message bar (30 Dec 2026).
 *
 * A smiley button that opens a panel above the bar: tabs for Emoji,
 * Stickers (the ones collected with the buddy, StickerTab.jsx) and GIFs (a
 * placeholder for later), the emoji
 * the person used most recently, then every group of emoji, with a row of
 * group buttons along the bottom to jump between them. Emoji are drawn with
 * Microsoft's 3D set (see AnimatedEmoji.jsx); picking one puts it into the
 * message box where the cursor is and waits for Send; a sticker is sent at
 * once, as in Telegram.
 *
 * Props: inputRef (the message box), text and setText (its value),
 * onSticker(pet, sticker).
 */

const GROUPS = [
  { key: 'smileys', label: 'Smileys', icon: '😀', list: '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🥵 🥶 🥴 😵 🤯 🤠 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 💀 💩 🤡 👻 👽 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾' },
  { key: 'hands', label: 'People', icon: '👋', list: '👋 🤚 ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💪 🧠 👀 👁️ 👄 🙋 🙆 🙅 🤷 🤦 🙇 💁 🧑‍🎓 🧑‍🏫 👨‍🎓 👩‍🎓 👨‍🏫 👩‍🏫' },
  { key: 'hearts', label: 'Hearts', icon: '❤️', list: '❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ❤️‍🔥 💋 💯 💢 💥 💫 💦 💨 🕳️ 💬 💭 💤' },
  { key: 'nature', label: 'Animals', icon: '🐻', list: '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🐤 🦆 🦉 🦄 🐝 🦋 🐌 🐢 🐍 🐙 🐬 🐳 🦈 🐺 🌸 🌹 🌻 🌷 🌱 🌳 🍀 🍁 🌈 ☀️ 🌙 ⭐ 🌟 ⚡ 🔥 ❄️ ☃️ 🌊' },
  { key: 'food', label: 'Food', icon: '🍕', list: '🍎 🍊 🍋 🍌 🍉 🍇 🍓 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🥕 🌽 🍞 🥐 🧀 🍳 🥞 🍔 🍟 🍕 🌭 🌮 🍝 🍜 🍣 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 🍿 ☕ 🍵 🧃 🥤 🧋' },
  { key: 'study', label: 'Study', icon: '📚', list: '📚 📖 📝 ✏️ 🖊️ 📒 📓 📔 📕 📗 📘 📙 🗂️ 📅 📌 📎 ✂️ 🎓 🏫 🧪 🔬 🧮 💻 ⌨️ 🖥️ 📱 🎧 🎤 🔊 ⏰ ⏳ ⌛ 🕐 💡 🔍 🗣️ 🏆 🥇 🥈 🥉 🎯 🎉 🎊 🎁 🎈 ⚽ 🏀 🎮 🎨 🎵 🎶 🚀 ✈️ 🏠' },
  { key: 'symbols', label: 'Symbols', icon: '✅', list: '✅ ❌ ❗ ❓ ‼️ ⁉️ ⚠️ 🚫 ⛔ ✔️ ☑️ 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟥 🟩 🟦 ⬆️ ⬇️ ➡️ ⬅️ 🔁 🔄 ➕ ➖ ✖️ ➗ 🆗 🆕 🆒 🔝 🔜 💲 ©️ ®️ ™️ 🇺🇿 🇬🇧 🇺🇸' },
].map((g) => ({ ...g, emoji: g.list.split(' ').filter(Boolean) }))

const RECENT_KEY = 'chat-recent-emoji'
const readRecent = () => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(v) ? v.slice(0, 24) : []
  } catch {
    return []
  }
}

function SmileGlyph({ className = 'h-[19px] w-[19px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0" />
      <path d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.6" />
    </svg>
  )
}

export default function EmojiPanel({ inputRef, text, setText, onSticker, buttonClassName = '' }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('emoji')
  const [recent, setRecent] = useState(readRecent)
  const [activeGroup, setActiveGroup] = useState('recent')
  const wrapRef = useRef(null)
  const scrollRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (emoji) => {
    const el = inputRef?.current
    const value = text || ''
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    setText(value.slice(0, start) + emoji + value.slice(end))
    const caret = start + emoji.length
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      try { el.setSelectionRange(caret, caret) } catch { /* not a text box */ }
    })
    const next = [emoji, ...recent.filter((e) => e !== emoji)].slice(0, 24)
    setRecent(next)
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)) } catch { /* private mode */ }
  }

  const jumpTo = (key) => {
    setActiveGroup(key)
    const box = scrollRef.current
    const target = box?.querySelector(`[data-group="${key}"]`)
    if (box && target) box.scrollTo({ top: target.offsetTop - 8, behavior: 'smooth' })
  }

  const onScroll = () => {
    const box = scrollRef.current
    if (!box) return
    let current = 'recent'
    box.querySelectorAll('[data-group]').forEach((el) => {
      if (el.offsetTop - 40 <= box.scrollTop) current = el.dataset.group
    })
    if (current !== activeGroup) setActiveGroup(current)
  }

  const sections = [
    ...(recent.length ? [{ key: 'recent', label: 'Recently used', emoji: recent }] : []),
    ...GROUPS,
  ]

  return (
    <span ref={wrapRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Emoji and stickers"
        aria-label="Emoji and stickers"
        aria-expanded={open}
        className={`${buttonClassName} ${open ? '!text-brass' : ''}`}
      >
        <SmileGlyph />
      </button>

      {open && (
        <div className="emoji-panel absolute bottom-full right-0 z-[120] mb-3 flex h-[400px] w-[352px] max-sm:fixed max-sm:inset-x-3 max-sm:bottom-24 max-sm:mb-0 max-sm:h-[min(400px,60vh)] max-sm:w-auto flex-col overflow-hidden rounded-[18px] border border-line bg-panel shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]">
          <div className="flex shrink-0 border-b border-line">
            {[
              { key: 'emoji', label: 'Emoji' },
              { key: 'stickers', label: 'Stickers' },
              { key: 'gifs', label: 'GIFs' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`focus-ring relative flex-1 py-3 text-[14px] font-semibold transition ${tab === t.key ? 'text-brass' : 'text-mist hover:text-paper'}`}
              >
                {t.label}
                {tab === t.key && <span className="absolute inset-x-6 bottom-0 h-[3px] rounded-t-full bg-brass" />}
              </button>
            ))}
          </div>

          {tab === 'emoji' ? (
            <>
              <div ref={scrollRef} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto px-2 pb-2">
                {sections.map((s) => (
                  <div key={s.key} data-group={s.key}>
                    <div className="px-1.5 pb-1 pt-3 text-[13px] font-semibold text-mist">{s.label}</div>
                    <div className="grid grid-cols-8 gap-0.5">
                      {s.emoji.map((e, i) => (
                        <button
                          key={`${s.key}-${i}`}
                          type="button"
                          onClick={() => pick(e)}
                          className="focus-ring flex aspect-square items-center justify-center rounded-xl transition hover:scale-110 hover:bg-panel-2"
                          title={e}
                        >
                          <AnimatedEmoji emoji={e} size={30} />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex shrink-0 items-center justify-between gap-0.5 border-t border-line px-2 py-1.5">
                {sections.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => jumpTo(s.key)}
                    title={s.label}
                    aria-label={s.label}
                    className={`focus-ring flex h-9 w-9 items-center justify-center rounded-xl transition ${activeGroup === s.key ? 'bg-panel-2' : 'opacity-60 hover:opacity-100'}`}
                  >
                    {s.key === 'recent' ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5 text-paper-dim" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                    ) : (
                      <AnimatedEmoji emoji={s.icon} size={22} />
                    )}
                  </button>
                ))}
              </div>
            </>
          ) : tab === 'stickers' ? (
            <StickerTab onSend={(pet, sticker) => { setOpen(false); onSticker(pet, sticker) }} />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
              <AnimatedEmoji emoji="🎬" size={64} />
              <div className="text-[15px] font-bold text-paper">GIFs are coming</div>
              <div className="text-[13px] text-mist">For now, pick an emoji from the Emoji tab.</div>
            </div>
          )}
        </div>
      )}
    </span>
  )
}
