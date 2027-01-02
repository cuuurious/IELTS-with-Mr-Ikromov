import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

/*
 * BUDDY STICKERS IN CHATS (2 Jan 2027, migration_240).
 * A student collects a sticker the first time they do something in the buddy's home
 * (STICKERS in public/pets/house/<pet>/app.js) and can then send it in any chat.
 * Pictures: public/stickers/luna and public/stickers/rex, one <id>.webp each.
 * The server checks the sender's own collection; teachers can send every sticker.
 */
export const STICKERS = [
  // id, name (the same as in the buddy's album), how to get it
  ['gift', 'Daily gift', 'Open the daily gift'],
  ['repeat', 'First talk', 'Let your buddy repeat your words'],
  ['dance', 'Dancer', 'Dance with your buddy'],
  ['photo', 'Photographer', 'Take a photo'],
  ['book', 'First story', 'Read a book together'],
  ['sleep', 'Good night', 'Put your buddy to bed'],
  ['tub', 'First bath', 'Give your buddy a bath'],
  ['shower', 'First shower', 'Give your buddy a shower'],
  ['brush', 'Clean teeth', 'Brush your buddy’s teeth'],
  ['mirror', 'So pretty', 'Comb your buddy at the mirror'],
  ['cook', 'Cook', 'Cook pancakes in the kitchen'],
  ['blocks', 'Builder', 'Build with the blocks'],
  ['swing', 'On the swing', 'Push your buddy on the swing'],
  ['ball', 'Ball player', 'Play ball in the garden'],
  ['carrots', 'Gardener', 'Pull a carrot or dig up a bone in the garden'],
  ['water', 'Flower friend', 'Water the flowers'],
  ['buy', 'First shopping', 'Buy something for your buddy'],
  ['trip_sea', 'The sea', 'Travel to the sea'],
  ['trip_samarkand', 'Samarkand', 'Travel to Samarkand'],
  ['trip_london', 'London', 'Travel to London'],
  ['trip_snow', 'Snowy mountains', 'Travel to the mountains'],
  ['toy_bubbles', 'Soap bubbles', 'Play with soap bubbles'],
  ['toy_balloon', 'Balloon', 'Play with the balloon'],
  ['toy_beach', 'Beach ball', 'Play with the beach ball'],
  ['toy_foot', 'Football', 'Play with the football'],
  ['toy_teddy', 'Teddy bear', 'Play with the teddy bear'],
  ['toy_drum', 'Drum', 'Play the drum'],
  ['toy_xylo', 'Xylophone', 'Play the xylophone'],
  ['toy_car', 'Toy car', 'Play with the toy car'],
  ['toy_kite', 'Kite', 'Fly the kite'],
  ['snack', 'Word snack', 'Answer the words before a meal'],
  ['talk', 'Brave speaker', 'Talk with your buddy'],
  ['monster', 'Monster beaten', 'Beat the mistake monster'],
  ['calm', 'Calm and ready', 'Breathe with your buddy before a mock'],
  ['band', 'Higher band', 'Get a higher band in a mock'],
  ['hide', 'Hide and seek', 'Find your buddy in the garden'],
  ['toy_rope', 'Skipping rope', 'Jump over the rope'],
  ['toy_disc', 'Flying disc', 'Throw the flying disc'],
  ['toy_sand', 'Sand box', 'Build a sand castle'],
  ['toy_hoop', 'Hoop', 'Turn the hoop'],
  ['toy_skate', 'Skateboard', 'Ride the skateboard'],
  ['toy_pool', 'Paddling pool', 'Splash in the pool'],
  ['toy_tramp', 'Trampoline', 'Jump on the trampoline'],
].map(([id, name, how]) => ({ id, name, how }))

const SAFE = /^\/stickers\/(luna|rex)\/[a-z_]{2,30}\.webp$/
/** Only our own pictures are ever shown as a sticker. */
export const isStickerUrl = (url) => SAFE.test(url || '')
export const stickerUrl = (pet, id) => `/stickers/${pet}/${id}.webp`

/**
 * What to show in the Stickers tab, from my_chat_stickers():
 * one pack per buddy, each split into the stickers that can be sent and those still to collect.
 * A pack with nothing in it stays hidden.
 */
export function stickerPacks(mine) {
  if (!mine) return []
  return ['luna', 'rex'].flatMap((pet) => {
    const got = mine.all ? null : mine[pet]
    if (!mine.all && !got) return []
    const has = (s) => mine.all || Object.hasOwn(got, s.id)
    return [{
      pet,
      name: pet === 'rex' ? 'Rex' : 'Luna',
      own: STICKERS.filter(has),
      todo: STICKERS.filter((s) => !has(s)),
    }]
  })
}

/** Asked again every time the tab opens, so a sticker collected a minute ago is there. */
export function useMyStickers(on) {
  const [state, setState] = useState({ status: 'loading', packs: [] })
  useEffect(() => {
    if (!on) return undefined
    let off = false
    supabase.rpc('my_chat_stickers').then(({ data, error }) => {
      if (off) return
      if (!error) setState({ status: 'ready', packs: stickerPacks(data) })
      // PGRST202: migration_240 has not run yet
      else setState((s) => (s.status === 'ready' ? s : { status: error.code === 'PGRST202' ? 'soon' : 'error', packs: [] }))
    })
    return () => { off = true }
  }, [on])
  return state
}
