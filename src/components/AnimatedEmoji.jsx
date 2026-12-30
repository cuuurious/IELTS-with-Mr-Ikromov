import { useState } from 'react'

/*
 * Picture emoji for chats (30 Dec 2026).
 *
 * Microsoft's 3D Fluent emoji: glossy and round, the closest free look to
 * the emoji Telegram shows on a Mac or iPhone. Free to use under the MIT
 * licence (github.com/microsoft/fluentui-emoji); loaded by code from the
 * @lobehub/fluent-emoji-3d package on jsDelivr, only when shown, and the
 * browser keeps it after that. If a picture cannot load (no internet, or an
 * emoji the set doesn't have) the normal emoji is shown instead.
 *
 * The file keeps its old name so nothing that imports it has to change.
 */

const BASE = 'https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1.1.0/assets'

// "❤️" -> "2764-fe0f", "👍" -> "1f44d"
export function emojiCode(emoji) {
  return Array.from(emoji || '')
    .map((ch) => ch.codePointAt(0).toString(16))
    .join('-')
}

// The set names some emoji with the "fe0f" marker and some without, so try
// the code as typed, then with the marker removed or added.
function emojiCodes(emoji) {
  const code = emojiCode(emoji)
  const bare = code.replace(/-fe0f/g, '')
  return [...new Set([code, bare, `${bare}-fe0f`])]
}

// A message that is only one to three emoji is shown big.
const ONLY_EMOJI = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*\s*){1,3}$/u
export function bigEmojiList(text) {
  const t = (text || '').trim()
  if (!t || !ONLY_EMOJI.test(t)) return null
  return t.match(/\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/gu)
}

export default function AnimatedEmoji({ emoji, size = 24, className = '', label }) {
  const [attempt, setAttempt] = useState(0)
  const codes = emojiCodes(emoji)
  if (!emoji || attempt >= codes.length) {
    return (
      <span className={className} style={{ fontSize: Math.round(size * 0.86), lineHeight: 1 }} role="img" aria-label={label || emoji}>
        {emoji}
      </span>
    )
  }
  return (
    <img
      src={`${BASE}/${codes[attempt]}.webp`}
      alt={label || emoji}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setAttempt((n) => n + 1)}
      className={`inline-block select-none ${className}`}
      style={{ width: size, height: size }}
    />
  )
}
