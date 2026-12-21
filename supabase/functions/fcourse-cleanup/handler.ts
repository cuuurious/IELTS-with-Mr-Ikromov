// Runs once a day. Deletes recordings whose date has passed (course end + 3 months) from the private bucket, then forgets them in the table.
export type Deps = {
  secret: string
  headerSecret: string | null
  expired: () => Promise<string[]>
  remove: (paths: string[]) => Promise<string[]>      // returns the paths really removed
  forget: (paths: string[]) => Promise<number>
}
export async function run(d: Deps): Promise<{ status: number; removed: number }> {
  if (!d.secret || d.headerSecret !== d.secret) return { status: 401, removed: 0 }
  const all = await d.expired()
  let removed = 0
  for (let i = 0; i < all.length; i += 100) {
    const gone = await d.remove(all.slice(i, i + 100))
    if (gone.length) removed += await d.forget(gone)   // a file that could not be removed stays in the table and is tried again tomorrow
  }
  return { status: 200, removed }
}
