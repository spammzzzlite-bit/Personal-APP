import type { Spend } from '../data/format'
import { fold } from './sums'

/** What money goes to and comes from. The ids are saved, so they are permanent. Names can change. */
export const kinds = [
  { id: 'food', name: 'Food', words: 'chai|tea|coffee|lunch|dinner|breakfast|brunch|snacks?|swiggy|zomato|blinkit|zepto|instamart|mess|canteen|cafe|café|restaurant|dhaba|pizza|burger|biryani|momos?|maggi|noodles|samosas?|vada ?pav|pav ?bhaji|dosa|idli|thali|paneer|chicken|eggs?|milk|bread|fruits?|bananas?|juice|lassi|shake|ice ?cream|cake|chocolate|chips|biscuits?|groceries|grocery|vegetables|sabzi|dal|rice|roti|paratha|rolls?|sandwich|kfc|dominos|domino|mcdonalds?|subway|starbucks|ccd|food|meal|treat|sweets|mithai|water|coke|pepsi|cold ?drinks?|soda' },
  { id: 'travel', name: 'Travel', words: 'auto|uber|ola|rapido|cab|taxi|metro|bus|train|flight|irctc|redbus|petrol|diesel|fuel|rickshaw|toll|parking|travel|trip|makemytrip|ixigo|indigo|fare|bike|scooter|cycle' },
  { id: 'home', name: 'Home', words: 'rent|hostel|pg|deposit|electricity|power|gas|maid|laundry|iron|cleaning|bulb|bucket|mattress|bedsheet|bed ?sheets?|pillow|furniture|repairs?|plumber|electrician|room|detergent|house|flat' },
  { id: 'study', name: 'Study', words: 'books?|notebooks?|xerox|photocop(?:y|ies)|print(?:s|outs?|ing)?|pens?|pencils?|stationery|college|tuition|course|coursera|udemy|exams?|gre|gate|semester|fees?|library|lab|project|calculator|assignment|binding|spiral' },
  { id: 'fun', name: 'Fun', words: 'movies?|cinema|pvr|inox|netflix|spotify|prime|hotstar|youtube|steam|games?|gaming|playstation|ps5|party|concert|show|bowling|pool|turf|match|club|drinks?|beer|wine|cigarettes?|hookah|outing|fest|bookmyshow' },
  { id: 'shopping', name: 'Shopping', words: 'shoes?|clothes|shirts?|t-?shirts?|tees?|jeans|pants|trousers|jacket|hoodie|socks|dress|kurta|amazon|flipkart|myntra|ajio|meesho|zudio|decathlon|bag|backpack|watch|headphones|earphones|earbuds|charger|cable|laptop|mouse|keyboard|gifts?|perfume|sunglasses|shopping|croma|ikea' },
  { id: 'health', name: 'Health', words: 'medicines?|meds|tablets?|pharmacy|chemist|apollo|doctor|dentist|clinic|hospital|blood tests?|check-?up|physio|gym|protein|whey|creatine|vitamins?|supplements?|haircut|barber|salon|shampoo|soap|toothpaste|razor|sun ?screen|sun ?cream|spectacles|glasses|lenses' },
  { id: 'phone', name: 'Phone and net', words: 'recharge|mobile|phone|sim|jio|airtel|vi|vodafone|bsnl|wi-?fi|internet|broadband|data ?pack|icloud|google one|chatgpt|claude|domain|hosting' },
  { id: 'other', name: 'Other', words: '' },
] as const satisfies { id: string; name: string; words: string }[]
export const incomes = [
  { id: 'family', name: 'Family', words: 'papa|dad|daddy|father|mum|mom|mummy|mother|ma|maa|parents?|home|family|pocket ?money|allowance|uncle|aunty|aunt|chacha|mama|nana|nani|dada|dadi|grandpa|grandma|bhai|bhaiya|didi|brother|sister|bro|sis' },
  { id: 'work', name: 'Work', words: 'salary|stipend|freelanc(?:e|ing)|client|intern(?:ship)?|tutoring|tuitions?|teaching|job|work|project|gig|wages|bonus|commission|invoice|payout|consulting' },
  { id: 'other', name: 'Other', words: '' },
] as const satisfies { id: string; name: string; words: string }[]
export type KindId = (typeof kinds)[number]['id']

const looks = (list: readonly { id: string; words: string }[]) => list.filter((k) => k.words).map((k) => ({ id: k.id, words: new RegExp(`(?<![\\p{L}\\p{N}])(?:${k.words})(?![\\p{L}\\p{N}])`, 'giu') }))
const found = { out: looks(kinds), in: looks(incomes) }
/** The kind its words name. "Bus to the movie" is the bus: the first one counts, and the longer one of two that begin together. */
export function guessKind(what: string, way: 'out' | 'in' = 'out'): string {
  let best = { id: 'other', at: Infinity, long: 0 }
  for (const { id, words } of found[way]) {
    for (const m of what.matchAll(words)) {
      const long = m[0].length
      if (m.index < best.at || (m.index === best.at && long > best.long)) best = { id, at: m.index, long }
      break
    }
  }
  return best.id
}
/** One this version doesn't know is kept, and shown by its id. */
export const kindName = (id: string, way: 'out' | 'in' = 'out') => (way === 'in' ? incomes : kinds).find((k) => k.id === id)?.name ?? id.replace(/^./, (c) => c.toUpperCase())
/** In the middle of a sentence. */
export const kindWord = (id: string) => kindName(id).toLowerCase()

/**
 * The kind something new is: as you had it the last time you wrote the same words, or as you put right a shorter name in
 * it ("Swiggy" for "Swiggy biryani"), or else what its words say.
 */
export function kindFrom(spends: Spend[]): (what: string, way: 'out' | 'in') => string {
  const last = { out: new Map<string, Spend>(), in: new Map<string, Spend>() }
  for (const s of spends) {
    const key = fold(s.what)
    const was = last[s.way].get(key)
    if (key && (!was || s.changed > was.changed)) last[s.way].set(key, s)
  }
  const put = { out: [] as [string, string][], in: [] as [string, string][] }
  for (const way of ['out', 'in'] as const) for (const [key, s] of last[way]) if (s.kind !== guessKind(s.what, way)) put[way].push([` ${key} `, s.kind])
  return (what, way) => {
    const key = fold(what)
    return last[way].get(key)?.kind ?? put[way].filter(([k]) => ` ${key} `.includes(k)).sort((a, b) => b[0].length - a[0].length)[0]?.[1] ?? guessKind(what, way)
  }
}
