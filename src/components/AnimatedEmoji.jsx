import { useState } from 'react'

/*
 * Animated emoji, like Telegram (30 Dec 2026).
 *
 * The moving pictures are Google's Noto Animated Emoji, free to use under
 * CC BY 4.0 (https://googlefonts.github.io/noto-emoji-animation/). Each one
 * is loaded from Google's font server only when it is shown, and the
 * browser keeps it after that. If a picture cannot load (no internet, or
 * an emoji Google has no animation for) the normal emoji is shown instead.
 */

const BASE = 'https://fonts.gstatic.com/s/e/notoemoji/latest'

// "❤️" -> "2764_fe0f", "👍" -> "1f44d"
export function emojiCode(emoji) {
  return Array.from(emoji || '')
    .map((ch) => ch.codePointAt(0).toString(16))
    .join('_')
}

// A message that is only one to three emoji is shown big and animated.
const ONLY_EMOJI = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*\s*){1,3}$/u
export function bigEmojiList(text) {
  const t = (text || '').trim()
  if (!t || !ONLY_EMOJI.test(t)) return null
  return t.match(/\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/gu)
}

export default function AnimatedEmoji({ emoji, size = 24, className = '', label }) {
  const [failed, setFailed] = useState(false)
  if (failed || !emoji) {
    return (
      <span className={className} style={{ fontSize: Math.round(size * 0.86), lineHeight: 1 }} role="img" aria-label={label || emoji}>
        {emoji}
      </span>
    )
  }
  return (
    <img
      src={`${BASE}/${emojiCode(emoji)}/512.webp`}
      alt={label || emoji}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      className={`inline-block select-none ${className}`}
      style={{ width: size, height: size }}
    />
  )
}
