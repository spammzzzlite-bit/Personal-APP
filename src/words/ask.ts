/* Whether some words are a question. Every line of the app asks this before it takes them for something to write down. */

const tidy = (t: string) => t.replace(/\s+/g, ' ').trim()
/** As it is typed in a hurry: small letters, no signs, "whats" and "hw" for what they are. */
export const said = (text: string) => tidy(` ${text.toLowerCase().replace(/[’']/g, '')} `
  .replace(/[?!.]+\s*$/, ' ').replace(/[,;:]/g, ' ')
  .replace(/^\s*(?:hey|ok|okay|so|please|pls|and|tell me|show me|do you know|can you (?:tell|show) me)\s+/g, ' ')
  .replace(/\b(?:wht|wat|whats|wats)\b/g, (w) => (/s$/.test(w) ? 'what is' : 'what')).replace(/\bwhens\b/g, 'when is').replace(/\bwhos\b/g, 'who is').replace(/\bhows\b/g, 'how is').replace(/\bhw\b/g, 'how').replace(/\bwen\b/g, 'when').replace(/\bu\b/g, 'you').replace(/\bim\b/g, 'i am').replace(/\btmrw?\b|\btomm?orr?ow\b/g, 'tomorrow'))
export const ASKS = /^(?!(?:what|how|where|which) to\b|who to\b|what if\b)(?:what|how|when|who|whom|whose|where|which|why|did i|do i|does|am i|have i|is there|are there|will i|can i)\b/
/** Is it a question at all, whatever it is about. */
export const isAsked = (text: string) => ASKS.test(said(text)) && /\s/.test(text.trim())
