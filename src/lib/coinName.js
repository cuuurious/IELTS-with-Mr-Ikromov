import { COIN } from './ikrocoin'

/**
 * The database still writes "coins" in its messages and in the coin
 * history. This shows them with the coin's own name (2 Jan 2027).
 */
export function withCoinName(text) {
  return String(text || '').replace(/\bcoin(s?)\b/gi, (_, s) => `${COIN.name}${s.toLowerCase()}`)
}
