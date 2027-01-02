import { useEffect, useState, useSyncExternalStore } from 'react'
import { supabase } from '../../lib/supabaseClient'

/*
 * THE NEW LUNA AND REX (2 Jan 2027, Jasur): which pictures belong to which pet, and what the student's pet wears.
 * Pictures: public/pets/luna and public/pets/rex (made from D:\Buddies). Each pet has its own room there.
 * Clothes: bought with IkroCoins (migration_209). The pet wears only what was bought; 'plain' = no clothes.
 */
const SEASON = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter']
/** The season in Tashkent now. */
export const seasonNow = () => SEASON[Number(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' }).slice(5, 7)) - 1]
export const petKey = (pet) => (pet === 'rex' ? 'rex' : 'luna')
export const petPic = (pet, name) => `/pets/${petKey(pet)}/${name}.webp`
export const petRoom = (pet) => petPic(pet, 'room')
export const SUITS = {
  winter: { luna: 'Winter coat', rex: 'Winter jacket', when: 'Winter' },
  spring: { luna: 'Raincoat', rex: 'Raincoat', when: 'Spring' },
  summer: { luna: 'Flower dress', rex: 'Summer shorts', when: 'Summer' },
  autumn: { luna: 'Autumn sweater', rex: 'Checked shirt', when: 'Autumn' },
  mountain: { luna: 'Mountain jacket', rex: 'Mountain jacket', when: 'Any season' },
}

/* ---- the signed-in student's wardrobe, one copy for the whole site ---- */
let box = null // { suit, own, balance, items }; null = not loaded, or migration_209 has not run yet
let owner = null // whose wardrobe it is
let asking = null
const ears = new Set()
const put = (b) => { box = b; ears.forEach((f) => f()) }
const call = async (fn, args) => {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data
}
async function load() {
  const { data } = await supabase.auth.getSession()
  const who = data?.session?.user?.id || null
  if (who === owner) return
  owner = who
  put(null)
  if (!who) return
  try { put(await call('pet_clothes_get')) } catch { /* not there yet: the pet wears nothing and the shop stays hidden */ }
}
const loadClothes = () => (asking ||= load().catch(() => {}).finally(() => { asking = null }))
export const refreshClothes = async () => put(await call('pet_clothes_get'))
export const buyClothes = async (item) => put(await call('pet_clothes_buy', { p_item: item }))
export const wearClothes = async (suit) => put(await call('pet_clothes_wear', { p_suit: suit }))

const hear = (f) => { ears.add(f); return () => ears.delete(f) }
export function useClothes() {
  const b = useSyncExternalStore(hear, () => box)
  useEffect(() => { loadClothes() }, [])
  return b
}
export const clothesNow = () => box || { suit: 'auto', own: [], balance: 0, items: [] }

/** true when the pet's house is open for this site (migration_221 has run). Until then the pages show the Clothes button. */
let house = null
export function useHouse() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let off = false
    house ||= call('pet_house_get', { p_pet: 'luna' }).then(() => true, () => { house = null; return false })
    house.then((v) => !off && setOn(v))
    return () => { off = true }
  }, [])
  return on
}
/** The name of the outfit that is on now: 'winter', 'spring' ... or 'plain'. */
export const outfitOf = (b) => {
  const k = b?.suit === 'auto' ? seasonNow() : b?.suit
  return SUITS[k] && b.own?.includes(k) ? k : 'plain'
}

/** Ask the student's pet to dance (PetDance.jsx shows it). Safe to call when no pet is on the page. */
export const petDance = (text) => window.dispatchEvent(new CustomEvent('pet-dance', { detail: { text } }))
