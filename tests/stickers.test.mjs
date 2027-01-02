import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

// Every sticker the buddy's home can give must be in the chat list and must have its picture,
// for Luna and for Rex. Fails when a new sticker is added to the home only.
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const list = [...read('src/lib/stickers.js').matchAll(/^ {2}\['([a-z_]+)', /gm)].map((m) => m[1])

for (const pet of ['luna', 'rex']) {
  test(`${pet}: the home's stickers are all in the chats`, () => {
    const app = read(`public/pets/house/${pet}/app.js`)
    const keys = (name) => [...app.match(new RegExp(`const ${name} = \\{(.*?)\\};`))[1].matchAll(/(\w+): \[/g)].map((m) => m[1])
    const home = [...keys('STICKERS'), ...keys('TOYS')]
    assert.deepEqual(home.filter((k) => !list.includes(k)), [])
    assert.deepEqual(list.filter((k) => !existsSync(new URL(`../public/stickers/${pet}/${k}.webp`, import.meta.url))), [])
  })
}
