// Chat themes (30 Dec 2026, Jasur): Telegram-style wallpapers and bubble colours,
// picked per chat or group chat. "Auto" follows the site: Day in light mode,
// Night in dark mode. The choice is saved on this device only. Colours live in
// index.css under [data-chat-theme].
import { useEffect, useRef, useState } from 'react'

export const CHAT_THEMES = [
  { id: 'auto', name: 'Auto', note: 'Day or Night, with the site', a: '#bfe0f2', b: '#17212b', bubble: '#e3f7d2' },
  { id: 'day', name: 'Day', a: '#bfe0f2', b: '#f1e6bd', bubble: '#e3f7d2' },
  { id: 'night', name: 'Night', a: '#0e1621', b: '#10243a', bubble: '#2456b0' },
  { id: 'registan', name: 'Registan', a: '#eef6f5', b: '#1a8fa6', bubble: '#fbe6bf' },
  { id: 'meadow', name: 'Meadow', a: '#dff1e2', b: '#a9d48e', bubble: '#ffffff' },
  { id: 'sunset', name: 'Sunset', a: '#ffd9a8', b: '#f08a6c', bubble: '#fff1dc' },
]

const readRaw = (key) => {
  try {
    const v = localStorage.getItem(key)
    return CHAT_THEMES.some((t) => t.id === v) ? v : null
  } catch {
    return null
  }
}
const save = (key, id) => {
  try { localStorage.setItem(key, id) } catch { /* private mode: keep it for this visit */ }
}
const defaultKey = (selfId) => `ielts:${selfId || 'me'}:chatTheme:default`

/** The theme for one conversation; key is e.g. `p:<peerId>` or `g:<groupId>`.
 *  A chat with no theme of its own uses the default from Settings. */
export function useChatTheme(selfId, key) {
  const storeKey = `ielts:${selfId || 'me'}:chatTheme:${key}`
  const pick = () => readRaw(storeKey) || readRaw(defaultKey(selfId)) || 'auto'
  const [theme, setTheme] = useState(pick)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setTheme(pick()) }, [storeKey])
  const choose = (id) => { setTheme(id); save(storeKey, id) }
  return [theme, choose]
}

/** The default theme for every chat without its own (Settings > Chat themes). */
export function useDefaultChatTheme(selfId) {
  const [theme, setTheme] = useState(() => readRaw(defaultKey(selfId)) || 'auto')
  const choose = (id) => { setTheme(id); save(defaultKey(selfId), id) }
  return [theme, choose]
}

/** The six swatches, used by the chat header picker and by Settings. */
export function ChatThemeSwatches({ theme, onPick }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {CHAT_THEMES.map((t) => {
        const on = theme === t.id
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onPick(t.id)}
            aria-pressed={on}
            className={`focus-ring rounded-[14px] p-1 text-center transition ${on ? 'ring-2 ring-brass' : 'hover:bg-panel-2'}`}
          >
            <span className="relative block h-[62px] overflow-hidden rounded-[11px]" style={{ background: t.id === 'auto' ? `linear-gradient(135deg, ${t.a} 50%, ${t.b} 50%)` : `linear-gradient(160deg, ${t.a}, ${t.b})` }}>
              <span className="absolute bottom-2 right-2 h-3 w-9 rounded-full" style={{ background: t.bubble }} />
              <span className="absolute bottom-6 left-2 h-3 w-7 rounded-full bg-white/90" />
            </span>
            <span className="mt-1 block text-[12.5px] font-extrabold text-paper">{t.name}</span>
          </button>
        )
      })}
    </div>
  )
}
/** Header button + popover with the theme swatches. */
export function ChatThemePicker({ theme, onChange, className = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <div ref={ref} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Chat theme"
        title="Chat theme"
        aria-expanded={open}
        className={`focus-ring inline-flex h-10 w-10 items-center justify-center rounded-full text-mist transition-colors hover:bg-panel-2 hover:text-paper ${open ? 'bg-panel-2 text-paper' : ''}`}
      >
        <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.9 1.4-1.9l-.3-.9c-.4-1.2.5-2.2 1.7-2.2H17a4 4 0 0 0 4-4c0-5-4-9-9-9Z" />
          <circle cx="7.5" cy="11" r="1.2" fill="currentColor" /><circle cx="10.5" cy="7" r="1.2" fill="currentColor" /><circle cx="15.5" cy="7.5" r="1.2" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <div role="dialog" aria-label="Chat theme" className="absolute right-0 top-full z-50 mt-2 w-[296px] rounded-[18px] border border-line bg-panel p-3 shadow-[0_16px_40px_-16px_rgba(31,35,64,0.4)]">
          <p className="px-1 pb-2 text-[14px] font-extrabold text-paper">Chat theme</p>
          <ChatThemeSwatches theme={theme} onPick={(id) => { onChange(id); setOpen(false) }} />
          <p className="px-1 pt-2 text-[12px] text-mist">Only you see your theme. Auto switches with day and night mode.</p>
        </div>
      )}
    </div>
  )
}
