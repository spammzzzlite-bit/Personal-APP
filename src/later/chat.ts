/*
 * What people write around what they send: "Bro watch this 😂 it explains …", "… save this for placement prep!!". It is no name. What of it still says
 * something, who sent it or what it is for, is given back for the note, so that no word that means something gets lost.
 */
const THING = '(?:reel|video|vid|post|thread|article|link|one|guy|page|channel|repo|site|website|playlist|blog|doc|tweet|course|talk|podcast|episode|short|newsletter|tool|resource|clip|lecture|tutorial|guide|sheet|book|paper)'
const NICE = '(?:(?:really |very |so |super )?(?:good|great|nice|amazing|cool|insane|crazy|awesome|useful|helpful|solid|brilliant|short|quick|little)\\s+)*'
/** Behind it something else begins, and not the rest of a title like "Watch this before you learn Rust". */
const OVER = '(?=\\s*(?:$|[:!,.…?–—-]|\\p{Extended_Pictographic}|(?:it|he|she|they)(?:[’\']s)?\\b|on\\b|about\\b|explain|which\\b|that\\b|where\\b))'
const HELLO = /^(?:hey+|bro+|yo+|hi+|hello|dude|guys|yaar|bhai|arre|arey|ok(?:ay)?|lol|lmao|omg|wow|btw|fyi|pls|please|(?:listen|look)(?=[,!.:]))(?:[,!.:\s]+|(?=\p{Extended_Pictographic}))(?=\S)/iu
const OPENS = new RegExp(`^(?:(?:you|u|we)\\s+(?:have to|gotta|should|must|need to|(?:might|will|’ll|'ll) (?:like|love))\\s+)?(?:(?:just\\s+)?(?:found|saw|see|watch|read|try|open|share|sharing|look at|check out|have a look at|go through|sending)\\s+(?:this|these|the)(?:\\s+${NICE}${THING}s?)?(?:\\s+(?:out|bro|yaar|once|asap|today))*|check\\s+(?:this|it|these)(?:\\s+${THING})?(?:\\s+out)?(?:\\s+(?:bro|yaar|once|asap))?|(?:just\\s+)?(?:found|saw)\\s+(?:a|an)\\s+${NICE}${THING}|here(?:[’']s| is)\\s+(?:the|a|that|this)\\s+${NICE}${THING}|this\\s+(?:is\\s+)?(?:so |really |too )?(?:good|great|gold|fire|insane|crazy|useful|helpful|amazing)|must\\s+(?:watch|read|see)|save\\s+(?:this|it)|for you)${OVER}`, 'iu')
/** "it explains how …", "this video shows …", "on …". */
const TELLS = new RegExp(`^(?:(?:it|he|she|they|this|which|that|where he|where she|where they|this ${THING})\\s*(?:really |basically |just |quickly )*(?:explains?|shows?|teach(?:es)?|covers?|talks? about|goes (?:over|through)|breaks down|tells?(?: you)?|is (?:about|on)|[’']s (?:about|on))|explain(?:s|ing)|on|about)\\s+(?=\\S)`, 'iu')
const FOR = /(?:^|[\s,;.!…–—-]+)((?:save|keep|bookmark|need)\s+(?:this|it|these)\s+for\s+(?!later\b|sure\b)[^.!?…]{2,60})[\s!.…]*$/iu
const ENDS = /(?:^|[\s,;.!…–—-]+)(?:(?:pls |please )?(?:save|bookmark|share|watch|read|check)\s+(?:this|it)(?:\s+(?:out|for later|asap|once|today|now|guys|bro))*|for later|must[\s-](?:watch|read|see)|(?:so+|really|very|damn|too) (?:good|useful|helpful)|worth (?:it|a (?:watch|read)|watching|reading|your time)|thank me later|trust me|you(?:[’']ll| will| might) (?:love|like) (?:it|this)|link in bio|follow for more|lol|lmao|ha(?:ha)+|fr|ngl|asap|bro|yaar|bhai|wow|omg|check it out|dm me)[\s!.…]*$/iu
const SIGNS = /[\p{Extended_Pictographic}\ufe0f\u200d\u{1f3fb}-\u{1f3ff}]+/gu
const tidy = (t: string) => t.replace(/^[\s:;,.!?…–—-]+/, '').replace(/[\s:;,…–—-]+$/, '').replace(/([!.])\1+$/, '')
/** "Rahul: check this out". Only somebody's, when what follows is said to somebody. */
const FROM = /^(\p{Lu}\p{L}{1,14}(?: \p{Lu}\p{L}{0,14})?)\s*:\s+(?=\S)/u

/** What is left of it as a name, and what else it said. */
export function unchat(text: string): { name: string; notes: string[] } {
  const notes: string[] = []
  let t = text.trim()
  let talked = false
  const drop = (what: RegExp, on = t) => {
    const next = tidy(on.replace(what, ''))
    if (next === tidy(on)) return false
    t = next
    return (talked = true)
  }
  const from = t.match(FROM)
  if (from) {
    const said = t.slice(from[0].length).trim()
    if (HELLO.test(said) || OPENS.test(said)) [t, notes[0]] = [said, `From ${from[1]}`]
  }
  for (let i = 0; i < 4 && t; i++) {
    const was = t
    t = tidy(t.replace(/^[\p{Extended_Pictographic}\ufe0f\u200d\s]+|[\p{Extended_Pictographic}\ufe0f\u200d\s]+$/gu, ''))
    if (HELLO.test(t)) drop(HELLO)
    if (OPENS.test(t)) drop(OPENS)
    const why = t.match(FOR)
    if (why) {
      notes.push(why[1][0].toUpperCase() + why[1].slice(1).trim())
      drop(FOR)
    } else if (ENDS.test(t)) drop(ENDS)
    if (t === was) break
  }
  if (!talked && !notes.length) return { name: text, notes: [] }
  t = t.replace(SIGNS, ' ').replace(/\s+/g, ' ').trim()
  if (TELLS.test(t)) t = t.replace(TELLS, '')
  // How long it takes stands beside it anyway.
  t = tidy(t.replace(/[\s,;(–—-]+(?:only |just |like |about |~)?\d{1,3}\s?(?:min|mins|minutes)\)?[.!]?$/i, ''))
  return { name: t, notes }
}
