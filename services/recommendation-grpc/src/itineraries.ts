const beamSize = 16

type Path<T> = { items: T[]; pending: number; score: number; travel: number }

export function itineraryOptions<C, T>(candidates: C[], fit: (candidate: C, items: T[]) => T | undefined,
 assess: (items: T[]) => Omit<Path<T>, 'items'>, identity: (item: T) => string): T[][] {
 const compare = (a: Path<T>, b: Path<T>) => b.items.length - a.items.length || a.pending - b.pending ||
  b.score - a.score || a.travel - b.travel
 let paths: Path<T>[] = []
 for (const candidate of candidates) {
  const extended = [...paths]
  for (const items of [[], ...paths.map(path => path.items)]) {
   const stop = fit(candidate, items)
   if (!stop) continue
   const next = [...items, stop]
   extended.push({ items: next, ...assess(next) })
  }
  const unique = new Map<string, Path<T>>()
  for (const path of extended.sort(compare)) {
   const key = JSON.stringify(path.items.map(identity).sort())
   if (!unique.has(key)) unique.set(key, path)
  }
  const ranked = [...unique.values()]
  // Leave room for both verified transfers and drafts while extending the search.
  paths = [...ranked.filter(path => path.pending === 0).slice(0, beamSize),
   ...ranked.filter(path => path.pending > 0).slice(0, beamSize)]
 }
 const verified = paths.filter(path => path.pending === 0 && path.items.length > 1).sort(compare)
 const ranked = paths.sort(compare)
 const primary = verified[0] ?? ranked[0]
 if (!primary) return []
 const minimum = primary.items.length === 1 ? 1 : Math.max(2, primary.items.length - 1)
 const choices = [primary.items], identities = [new Set(primary.items.map(identity))]
 for (const path of [...verified, ...ranked]) {
  if (choices.length === 3) break
  const stops = path.items.map(identity)
  if (stops.length < minimum || identities.some(chosen => stops.every(stop => chosen.has(stop)))) continue
  choices.push(path.items)
  identities.push(new Set(stops))
 }
 return choices
}
