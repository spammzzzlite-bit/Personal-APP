/* The one place that says whether words have happened, are still to come, or didn't happen, and where a line of several things is cut. Every line of the app asks here. */

/** What didn't happen is not kept: nothing is made up in a log for it. */
export const NOT = 'What didn’t happen isn’t written down.'

const WHO = '(?:(?:and|then|also|finally|later|aaj|today|yesterday|kal|earlier|this (?:morning|afternoon|evening))[\\s,:]+)*(?:(?:i|we|maine|humne|me and [\\p{L}]+|[\\p{L}]+ and (?:me|i))\\s+)?(?:(?:just|also|then|finally|already|only|actually|have|ve|\'ve|’ve)\\s+)*'
const VERBS = 'ran|walked|jogged|swam|cycled|trained|lifted|played|won|lost|watched|listened|cleaned|washed|cooked|baked|met|finished|completed|cleared|attended|bunked|studied|revised|reviewed|learn(?:ed|t)|taught|practi[cs]ed|solved|coded|wrote(?! to\\s*$)|worked|started|scrolled|gamed|chilled|hung out|went|gone|came|reached|returned|visited|joined|called|texted|messaged|talked|spoke|discussed|helped|submitted|presented|prepared|printed|ordered|made|did|done|had|ate|eaten|drank|bought|paid|got|took|taken|gave|given|saw|seen|fixed|packed|drove|travelled|partied|danced|attended|shopped|napped|rested|was|were|been'
/** You bunk or skip a class, and that is something you did. A meal or the gym you skipped just wasn't. */
const BUNK = '(?:skipped|missed)\\s+(?:the\\s+|a\\s+|my\\s+)?(?:\\S+\\s+)?(?:class(?:es)?|lectures?|labs?|tut(?:orial)?s?)'
const DID = new RegExp(`^\\s*${WHO}(?:(?:${VERBS})|${BUNK})(?![\\p{L}])`, 'iu')
const BUNKED = new RegExp(`^\\s*${WHO}${BUNK}(?![\\p{L}])`, 'iu')
const HINDI = /\S\s+(?:khela|kheli|khele|kiya|kiye|kari|gaya|gayi|gaye|padha|padhi|dekha|dekhi|mila|mile|khaya|khayi|piya|likha|banaya|soya|hua|hui|hue)(?:\s+(?:tha|thi|hai))?(?=[\s,.!]|$)/i
/** "Exam went well", "class was boring": what is said about something is over too. */
const WENT = /^\s*(?!(?:what|how|if|when)\b)(?:\S+\s+){1,3}(?:went|was|were)\s+(?:\S+\s+)?(?:well|good|great|fine|ok(?:ay)?|bad(?:ly)?|awful|terrible|boring|easy|hard|tough|fun|nice|cancell?ed|long|amazing|shit)\b/i
/** "gym done 6pm", "lab ho gaya", but not "get the lab done". */
const DONE = /(?<=\S)(?<!\d\s?\/\s?\d{1,3}|%)\s+(?:is\s+|are\s+|was\s+|all\s+)*(?:done|finished|completed|complete|khatam|ho\s?gay[aei]|hogay[aei]|✓|✔)(?=\s*[.!]*$|\s*[.!]*\s+(?:at|from|around|about|by|today|yesterday|tonight|this|last|for|aaj|subah|sh?aam|raat|in the|~|@|\d))/i
const GET = /^\s*(?:get|have|has|must|should|needs?|to)\b|\bto be\s/i

/** It is only wanted, or asked for. */
const AHEAD = new RegExp(`^\\s*(?:(?:and|then|also|today|tomorrow|tmrw?|tonight|later|aaj|kal|still|pls|please)[\\s,:]+)*(?:(?:i|we)\\s*)?(?:(?:still|really|also|just)\\s+)*(?:(?:'|’)?ll|will|shall|wanna|gonna|gotta|(?:am|'m|’m|are|m)?\\s*(?:going to|planning to|supposed to)|(?:(?:have|need|needs?|want|got|has|plan|like|hope|try|trying)\\s+to)|must|should|remind(?:er)?|remember|don['’]?t\\s+forget|do\\s+not\\s+forget|let['’]?s)(?![\\p{L}])`, 'iu')
const KARNA = /\s(?:karna|karni|karne|krna|jana|jaana|dena|deni|lena|leni|padhna|milna|khelna|dekhna|uthna|karunga|karungi|jaunga|jaungi|padhunga|karenge|jayenge)(?:\s+hai|\s+hain?)?[\s.!]*(?=$|\d|subah|sh?aam|raat|kal\b|at\b)/i
/** "sleep by 12", "finish it by 9pm": until when it is wanted. */
const BY = /\sby\s+\d{1,2}(?:[:.]\d\d)?\s*(?:[ap]\.?m\b)?|^\s*sleep\s+(?:at|before)\s/i
/** Waking up is in the morning, and always the next one. */
export const ALARM = /^\s*(?:(?:need|have|want|got|remind me|remember)\s+to\s+|must\s+|gotta\s+|will\s+|set\s+(?:an?\s+|the\s+|my\s+)?|i(?:'|’)?ll\s+)?(?:wake\s?(?:me\s+)?up|get up|alarm|uthna)\b/i

const THINGS = 'gym|work-?outs?|training|exercise|cardio|run(?:ning)?|walk(?:ing)?|steps|yoga|breakfast|lunch|dinner|snacks?|meals?|food|khana|water|study|studying|revision|padhai|sleep|class(?:es)?|lectures?|labs?|supplements?|supps?|creatine|protein|weigh-?in|coding|reading|gaming|backchodi|cricket|football|badminton|spending|expenses?'
/** "didn't study", "no gym today", "skipped lunch", "forgot to call mom", "gym nahi gaya". */
const NEVER = [
  new RegExp(`^\\s*${WHO}(?:d[io]d\\s*n['’]?t|didnot|did\\s+not|didn['’]?|dint|havent|have\\s*n['’]?t|have\\s+not|has\\s*n['’]?t|had\\s*n['’]?t|was\\s*n['’]?t|were\\s*n['’]?t|could\\s*n['’]?t|could\\s+not|wo\\s*n['’]?t|will\\s+not|never|forgot\\s+to|nahi|nahin|nhi)(?![\\p{L}])`, 'iu'),
  new RegExp(`^\\s*${WHO}(?:had\\s+|did\\s+|ate\\s+)?no\\s+(?:${THINGS})(?=\\s*[.!]*$|\\s+(?:today|yesterday|tonight|last|this|at all|again|for|either|aaj)\\b)`, 'iu'),
  new RegExp(`^\\s*${WHO}(?:not\\s+(?:going|gone|went|done|a|any|studied|eaten|slept)|(?:skipped|missed|skip)\\s+(?:the\\s+|my\\s+)?(?:${THINGS}|(?:leg|push|pull|chest|back|arm)s?\\s+day))(?![\\p{L}])`, 'iu'),
/\S\s+(?:nahi|nahin|nhi|nai)(?:\s+\p{L}+){0,2}[\s.!]*$/iu,
  /\S\s+(?:is\s+|was\s+)?not\s+(?:done|finished|completed)(?:\s+(?:yet|today))?[\s.!]*$/i,
]

export type Tense = 'did' | 'ahead' | 'not' | null
/** Whether something is said to have happened, to be still to come, or not to have happened. null when the words don't say. */
export function tenseOf(text: string): Tense {
  // With every letter the same few words are asked about from many sides.
  const known = told.get(text)
  if (known !== undefined) return known
  if (told.size > 300) told.clear()
  const is = readTense(text)
  told.set(text, is)
  return is
}
const told = new Map<string, Tense>()
function readTense(text: string): Tense {
  if (ALARM.test(text)) return 'ahead'
  // "skipped class" is one of your afternoons.
  if (NEVER.some((n) => n.test(text)) && !BUNKED.test(text)) return 'not'
  if (AHEAD.test(text) || KARNA.test(text)) return 'ahead'
  return DID.test(text) || HINDI.test(text) || WENT.test(text) || (DONE.test(text) && !GET.test(text)) ? 'did' : BY.test(text) ? 'ahead' : null
}
/** "gym done 6pm" is called Gym, and is at six. */
export const withoutDone = (text: string) => (DONE.test(text) && !GET.test(text) && !/\bnot\s+(?:done|finished|completed)/i.test(text) ? text.replace(DONE, '') : text)

/** The night you slept, and when you got up, are Daily's. "Sleep by 11" is a plan. */
const NIGHT = /^\s*(?:(?:i|and|finally|then|today|last night|yesterday)\s+)*(?:slept|fell asleep|woke|got up(?=\s*$|.*\d)|went to (?:bed|sleep)|(?:in|to)?\s*bed\s+(?:at\s+)?\d|sleep\s+(?:from\s+)?\d+(?:[:.]\d\d)?\s*(?:am|pm)?\s*(?:-|–|to)\s*\d)(?!\s+(?:over|through|in class|at \p{L}))/iu
export const isNight = (text: string) => NIGHT.test(text) && !/\bnap/i.test(text)

/** Why nothing of these words is saved as something you did or have to do, or null. */
export const whyNot = (text: string): string | null => (tenseOf(text) === 'not' ? NOT : isNight(text) ? 'When was the night? Like slept 1 to 9.' : null)

const LENGTH = '\\d\\s*(?:h|hrs?|hours?|m|mins?|minutes?|[ap]\\.?m)|\\b(?:morning|afternoon|evening|night|hour)'
const CUT = new RegExp(`\\s*(?:(?<!\\d),|,(?!\\d)|[;\\n])\\s*(?:and\\s+)?(?:then\\s+)?|\\s+(?:and\\s+)?then\\s+|\\s+\\+\\s+(?=\\d+\\s*(?:h|hrs?|hours?|m|mins?|minutes?)\\b)|(?<=${LENGTH})\\s+and\\s+(?!a\\s+half|\\d)|(?<=\\d|${LENGTH})\\s+(?:and|aur)\\s+(?=(?:${VERBS})\\s)`, 'i')
/** A line of several things, cut into them. A comma inside a number is no end of anything, and "slept at 1, woke at 9" is one night. */
export function splitLine(line: string): string[] {
  const out: string[] = []
  for (const piece of line.split(CUT)) {
    const words = piece.trim()
    if (!words) continue
    const last = out.at(-1)
    if (last && isNight(last) && /^(?:(?:and|i)\s+)*(?:woke|got up|up)\b/i.test(words)) out[out.length - 1] = `${last}, ${words}`
    // What it cost says nothing by itself.
    else if (last && /^(?:paid|spent|gave)\s+\S*\d[\d.,]*\S*$/i.test(words)) out[out.length - 1] = `${last}, ${words}`
    else out.push(words)
  }
  return out
}
