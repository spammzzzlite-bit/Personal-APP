import { nameOf as siteName } from './links'

/* What there is to study from: how a link or a file is called, and which kind it is. Nothing is looked up, only its words are read. */

/** The kinds, by the words that say them. */
const KINDS: [name: string, words: RegExp][] = [
  ['Handout', /\bhand ?-?outs?\b|course plan|syllabus/i], ['PYQs', /\bpyqs?\b|previous|past (?:year|paper)|old papers?|question papers?|\b(?:mid-?sem|compre|quiz)\w*\b.*\b(?:19|20)\d\d\b/i], ['Solutions', /\bsol(?:ution|n)?s?\b|answer key/i],
  ['Slides', /\bslides?\b|\bpptx?\b|presentation/i], ['Tutorials', /\btut(?:orial)?s?\b|problem (?:set|sheet)s?|\bsheets?\b/i], ['Assignments', /\bassign(?:ment)?s?\b|homework/i], ['Lab', /\blabs?\b|practical|manual/i],
  ['Lectures', /\blec(?:ture)?s?\b.*(?:record|video)|recordings?|recorded|youtu/i], ['Notes', /\bnotes?\b|\blec(?:ture)?s?\b/i], ['Books', /\b(?:text ?)?books?\b|edition|\bcodes?\b/i], ['Grading', /\bgrad(?:e|ing)|cut-?offs?|averages?\b/i],
]
export const FOLDERS = KINDS.map(([name]) => name)
/** "Mechanics tut 4.pdf" is one of the tutorials. null when nothing says it. */
export const folderOf = (words: string): string | null => KINDS.find(([, is]) => is.test(words.replace(/[_.]+/g, ' ')))?.[0] ?? null
/** What a file is called without its ending. */
export const fileName = (name: string) => name.replace(/\.[a-z0-9]{1,8}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) || 'A file'
export const ADDRESS = /\bhttps?:\/\/[^\s<>"']+/i
export const isDrive = (link: string) => /^https?:\/\/(?:drive|docs)\.google\.com\//i.test(link)
/** How a link is called, when its words don't say. */
export const linkName = (link: string, words: string) => {
  const own = words.replace(/\s+/g, ' ').replace(/^[\s,:;-]+|[\s,:;-]+$/g, '').slice(0, 200)
  return own ? own[0].toUpperCase() + own.slice(1) : siteName(link)
}
