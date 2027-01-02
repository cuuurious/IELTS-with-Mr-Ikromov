// IkroCoin: the name and the coin pictures live HERE.
// The amounts live in the database: ikro_prices and ikro_settings (migration_208).
import { supabase } from './supabaseClient'

export const COIN = {
  name: 'IkroCoin',
  front: '/coins/ikrocoin-front-480.webp',
  back: '/coins/ikrocoin-back-480.webp',
  front128: '/coins/ikrocoin-front-128.webp', // the purse in the top bar and the flying coins
  back128: '/coins/ikrocoin-back-128.webp',
  small: '/coins/ikrocoin-small.svg', // crown only: the face can't be read below about 40px
}

/**
 * Reads the coin history. Until migration_208 has run there is no ikro_ledger,
 * so it reads the old table; this way the files and the SQL can go live in any order.
 */
export async function readLedger(columns, build) {
  const now = await build(supabase.from('ikro_ledger').select(columns))
  return now.error ? build(supabase.from('coin_ledger').select(columns)) : now
}

/** { rows, settings } of what each piece of work pays, or null before migration_208. */
export async function loadPrices() {
  const [p, s] = await Promise.all([
    supabase.from('ikro_prices').select('item_key, area, label, top_amount, mode, ai_floor, sort_order').eq('enabled', true).order('sort_order'),
    supabase.from('ikro_settings').select('*').eq('id', 1).maybeSingle(),
  ])
  return p.error || s.error || !p.data?.length || !s.data ? null : { rows: p.data, settings: s.data }
}

/** The three amounts one piece of work can pay. Same rounding as ikro_amount() in the database. */
export function payLevels(row, s) {
  if (row.mode === 'flat') return { flat: row.top_amount }
  const at = (m) => Math.max(1, Math.round(row.top_amount * Number(m) + 1e-9))
  return { top: row.top_amount, good: at(s.mult_good), fair: at(s.mult_fair) }
}
