import type { Mark, MarkGroup, Material, Semester, Subject, Topic } from '../data/format'

/*
 * The seven subjects of semester 3-2, as they can be put in with one click. What each test counts and what there is to learn
 * comes from last year's handouts (`draft` says from which), so it is a start and not this year's word. Nothing here is a mark,
 * and no date of last year is in it. Everything can be changed by hand afterwards.
 */

type Test = [id: string, name: string, weight: number, most?: number]
interface Seed {
  code: string
  short: string
  name: string
  credits: number
  draft: string
  total?: number
  note?: string
  link: string
  groups: (Omit<MarkGroup, 'id'> & { id: string })[]
  tests: Test[]
  /** Before the midsem, and after it. Where a handout doesn't say, the first half of its lectures. */
  before: string[]
  after: string[]
  /** What its folder holds: name, kind, and the id of the folder, or of the file with `f`. */
  from: [name: string, folder: string, id: string, kind?: 'f'][]
}
const mid = (w: number, most = w): Test => ['mid', 'Midsem', w, most]
const end = (w: number, most = w): Test => ['end', 'Compre', w, most]

export const SEVEN: Seed[] = [
  {
    code: 'MATH F341', short: 'FA', name: 'Functional Analysis', credits: 3, draft: '2024-25', total: 200, link: '1qAPc5Nml8osCuvWUCe_hTzv-fLyEufg8',
    groups: [{ id: 'quiz', name: 'Quizzes', one: 'Quiz', weight: 20, of: 3, best: 2, most: 20 }], tests: [mid(35, 70), end(45, 90)],
    before: ['Metric spaces, a revision', 'Normed and Banach spaces', 'Completion of a normed space', 'Finite dimensional spaces and compactness', 'Linear operators', 'Linear functionals and the dual space', 'Hahn-Banach theorem', 'Uniform boundedness and reflexive spaces'],
    after: ['Open mapping and closed graph theorems', 'Inner product and Hilbert spaces', 'Orthonormal sets and sequences', 'Functionals on Hilbert spaces', 'Self-adjoint, unitary and normal operators', 'Positive and projection operators', 'Spectral theory in finite dimensions', 'Compact linear operators'],
    from: [['Handout', 'Handout', '1M_27JZBPXinwLhIvUjyIfG4ySTxDA0O9', 'f'], ['Lecture notes', 'Notes', '17dG8zU5VQSb5fgo_a3jpApORdMacK7Tu'], ['Tutorial sheets', 'Tutorials', '1YfckSKMSCroluXdAX74HRpjxbZC92UnR'], ['Assignments', 'Assignments', '1igTBN-vjywZl_t6gGukB5jUqyQ3N8WQq'], ['Previous years', 'PYQs', '1KJJ3PddSlYR0VXaDPpIU5MCMmCEoqNI_'], ['Goa papers', 'PYQs', '1XjpnjVWdOijA2ZzfZGY_Fo2FPFegHSty'], ['Recorded lectures', 'Lectures', '1OF7vtZquQIuEFRZIe5O94__ljgTom83z'], ['Book', 'Books', '1d18cCCdPLBXDVipo8djq2NeHcq_UDfgG'], ['Grading', 'Grading', '15IOR6NWt0IuQ-ZkqZnXMVUOpKA9SZ6ED'], ['Class averages', 'Grading', '12Cum6vqQT2z_GC1cxujp59eYJWY8Zfla']],
  },
  {
    code: 'MATH F342', short: 'DG', name: 'Differential Geometry', credits: 3, draft: '2025-26', link: '1vVOVldW841fHqWlZpmcFtpJLD9PPqQ2C',
    groups: [{ id: 'quiz', name: 'Quizzes', one: 'Quiz', weight: 15, of: 3, best: 2 }, { id: 'surprise', name: 'Surprise quizzes', one: 'Surprise quiz', weight: 10, of: 3, best: 2 }], tests: [mid(30), end(45)],
    before: ['Space curves, tangent and osculating plane', 'Curvature and torsion', 'Osculating circle and sphere, involutes and evolutes', 'Surfaces, tangent plane and normal', 'First fundamental form', 'Families of curves and isometry'],
    after: ['Second fundamental form and principal curvatures', 'Lines of curvature and developable surfaces', 'Minimal and ruled surfaces', 'Gauss and Weingarten equations', 'Mainardi-Codazzi equations and parallel surfaces', 'Geodesics', 'Gauss-Bonnet theorem'],
    from: [['Handout', 'Handout', '1LOlS1UHRsx-3SFGvnzvG7S_TN6ok3BAf', 'f'], ['Notes', 'Notes', '1WA3jYC-paQmJ0pXOamnYxoxdjCSuHh_w'], ['Slides of 2025-26', 'Slides', '15p-jSozABUGob6Ix-l05Osm6XBRkI0d5'], ['Slides of 2024-25', 'Slides', '1fYz6kbSE8ShyKFGn7OjIGLjP8LEC6wTs'], ['Assignments', 'Assignments', '16HUak8ZMBxfS2Owxkfx8tBpf1UB6J_UK'], ['Previous years', 'PYQs', '1k-yLfvVFbMeeGkPle4S5gtMXr1de9eww'], ['Goa papers', 'PYQs', '1tGjdYnY-eQP0uTcrow0z3Xgs4zUlmwom'], ['Lectures of 2021-22', 'Lectures', '1Nqgq34lD7J52Jc7LpaJwwhbHIOFn06ae'], ['Book', 'Books', '1cP5VEJzfSnunr3TXtgGH_MRTvRd6ZU8E'], ['Grading', 'Grading', '1ycXPLGcqKc5U60Bdy6DvFLnNhWgcaLy9'], ['Class averages', 'Grading', '1NKMTgM-8DMeOQiZbSrTDvF4BLSllOZjZ']],
  },
  {
    code: 'MATH F343', short: 'PDE', name: 'Partial Differential Equations', credits: 3, draft: '2025-26', link: '1W4fCFaylGJNoLYg23or29F2BSL0LpmAN', note: 'The midsem was open book last year.',
    groups: [{ id: 'test', name: 'Class tests', one: 'Class test', weight: 10, of: 3, best: 2, most: 10 }, { id: 'surprise', name: 'Surprise tests', one: 'Surprise test', weight: 10, of: 3, best: 2, most: 10 }], tests: [mid(35), end(45)],
    before: ['First-order equations', 'Characteristics', 'Charpit’s method', 'Canonical forms', 'Wave equation', 'Heat equation'], after: ['Laplace equation', 'Green’s functions', 'Fourier transforms', 'Laplace transforms'],
    from: [['Handout', 'Handout', '19R87a2JgmPP01EkaARn6OIeulw4MDiP_', 'f'], ['Lecture notes', 'Notes', '1rlNdiLiUdso3sFcx3Rky8ScZiSF2fpEE'], ['G.D. notes', 'Notes', '1HRPToL14FE6YTihUhUsYQgb67Uy5KHln'], ['Previous years', 'PYQs', '1qCUdeeno8G1-zvC3UYa2-K2enbEKUUxm'], ['Lectures of 2021-22', 'Lectures', '1TAOajcMW0L6wChKG_352JEgdHC74dxZF'], ['Book', 'Books', '14iDrGXCwTcNl_hoe-DNIcEN2H2LLE5vG'], ['Grading', 'Grading', '1v0dlaf_E5sZm4a_eMs8XcDChky-jDWrw']],
  },
  {
    code: 'CE F241', short: 'AoS', name: 'Analysis of Structures', credits: 3, draft: '2025-26', link: '1aJjGPuwskIEJe0yZBLvIDEa8QsK__ORM', note: 'Surprise quizzes in the lecture counted 10 at most, as a part of the 25.',
    groups: [{ id: 'tut', name: 'Tutorials and quizzes', one: 'Tutorial', weight: 25 }], tests: [mid(35), end(40)],
    before: ['Types of structures and loads', 'Equilibrium, indeterminacy and stability', 'Determinate trusses', 'Shear force and bending moment diagrams', 'Cables and three-hinged arches', 'Influence lines'],
    after: ['Deflections by geometric methods', 'Deflections by energy methods', 'Force method', 'Slope-deflection method', 'Moment distribution method'],
    from: [['Handouts', 'Handout', '1G_TUv_3tv1gQ58a5BQl0gUfOKAGrggiL'], ['PYQs', 'PYQs', '1e-IBPubbNVjThqO8QINCF5t8nY6_K5xD'], ['Books', 'Books', '1UA8u9T_03R2pK71Mzeh2lrw4G8DiSWHV'], ['Extras', 'Extras', '1fRnzt2at1LFDmmrJu5WNJkY3-0JW6Ebo']],
  },
  {
    code: 'CE F242', short: 'CPT', name: 'Construction Planning & Technology', credits: 3, draft: '2024-25', link: '15CAHfSZ2GWi2D_E6l2h0MSNqJ005o4fh', note: 'Every part of the project has to be handed in.',
    groups: [{ id: 'tut', name: 'Tutorials', one: 'Tutorial', weight: 15, drop: 2 }], tests: [mid(30), ['project', 'Project', 20, 20], end(35)],
    before: ['Construction activities and their management', 'Building systems, functional planning and bye-laws', 'Estimation and costing', 'CPM and PERT'],
    after: ['Resource planning', 'Project control', 'Tenders and contracts', 'Valuation and cost-benefit analysis', 'Foundations, masonry, floors and roofs', 'Best practices and BIM'],
    from: [['Handouts', 'Handout', '14uRCPK4pmcplh0IpdBBP3BfO4jlc7RjN'], ['Slides', 'Slides', '19sZZiACbE_s6VpJ5cEvxN3YZRrldjGJY'], ['PYQs', 'PYQs', '17sEvvaoVZ1E0FCVUmtdSTPWwndj9wQN1'], ['Older projects', 'Project', '1ySfoHFi-XyGZCeywB6_dFc2niL9K0o_v'], ['Books', 'Books', '1U0SGzOt6Cy3gXJNT1gpGuMsJ_WqlxHuL'], ['National Building Code', 'Books', '1BOlLBEznlGKhuHRJMx_H1o_9ZcEZu4oy', 'f'], ['Extras', 'Extras', '1gSYmVNAAOeUhODP-mYi_Xtj5MhAwvRHw']],
  },
  {
    code: 'CE F243', short: 'Soil', name: 'Soil Mechanics', credits: 4, draft: '2025-26', link: '1_P55AJPub2KlbvyjWFIYe8xIBku5Js5f', note: 'No make-ups for tutorials and lab tests last year.',
    groups: [{ id: 'tut', name: 'Tutorials', one: 'Tutorial', weight: 15, of: 4, best: 3 }], tests: [['lab', 'Lab', 20, 20], mid(25), end(40)],
    before: ['Soil formation and composition', 'Index properties and classification', 'Compaction', 'Effective stress and capillarity', 'Permeability and seepage'],
    after: ['Stresses below applied loads', 'Compressibility and consolidation', 'Shear strength', 'Soil exploration'],
    from: [['Handouts', 'Handout', '1eGM3lMikxaVnBJN28NVXz4K6IPxWPQMf'], ['Slides', 'Slides', '19gFFE5HV6czbSaQ_Sfx9EW4uOypSc086'], ['PYQs', 'PYQs', '1BmR-Ju6EamL0LbMvurQbWzF0Vt_hbVpV'], ['Lab', 'Lab', '1Ag4e95MROTRNnhhEH4UzZhFIKyORgPmT']],
  },
  {
    code: 'CE F244', short: 'Highway', name: 'Highway Engineering', credits: 4, draft: '2025-26', link: '1IQb7JhD3acc0wSgGMlwL7wBuLpVKY8QO', note: 'The last quiz of the lab had to be attended, or the whole lab counted as absent.',
    groups: [], tests: [['quiz', 'Quiz', 15, 15], ['lab', 'Lab', 20, 20], mid(25), end(40)],
    before: ['Road development in India', 'Cross sections and sight distances', 'Horizontal and vertical alignment', 'Traffic characteristics and capacity', 'Signs, signals and parking'],
    after: ['Aggregate and bitumen testing', 'Aggregate blending and mix design', 'Flexible pavement design', 'Rigid pavement design', 'Pavement evaluation and maintenance'],
    from: [['Handouts', 'Handout', '1gduZbfdrV-3tT6utoh8n8sqi7gMKwLs2'], ['Slides', 'Slides', '1dN5pL5nfA2xoQ1wflEJ1SodmSxorUKEN'], ['PYQs', 'PYQs', '1KCnUxvSftOAm7ADd6zSeDEkj5VUaaEid'], ['Lab', 'Lab', '1KH0GE51eYOsARJPZPjJimbjkPMd8k8Sw'], ['Books', 'Books', '1q183oWtwRRO9Jk12-a0tz9rgYY5w2bPb'], ['IRC 37, flexible pavements', 'Books', '1wGSaVCkpw-kmZlGuHotgHsMBdWZPJe98', 'f'], ['IRC 58, rigid pavements', 'Books', '1v9n5pcIvqzQXlMB0HIkTZWVk6Mr19ONT', 'f']],
  },
]

/** The first day of the semester. It begins with the year, so that it is the one you see as soon as it is put in. */
export const FROM = '2027-01-01'
export const codes = new Set(SEVEN.map((s) => s.code))
const idOf = (s: Seed) => `s32-${s.code.split(' ')[1].toLowerCase()}`
const folder = (id: string) => `https://drive.google.com/drive/folders/${id}`
const file = (id: string) => `https://drive.google.com/open?id=${id}`
export const isOf = (s: Pick<Subject, 'code' | 'name'>, x: Seed) => s.code === x.code || s.name.trim().toLowerCase() === x.name.toLowerCase()

export interface Made { subjects: Subject[]; marks: Mark[]; topics: Topic[]; materials: Material[] }
/** Those of the seven that aren't there yet, as they are saved. Each keeps the same ids, so nothing can be there twice. */
export function makeSeven(semester: string, there: Pick<Subject, 'code' | 'name'>[], now: Date): Made {
  const out: Made = { subjects: [], marks: [], topics: [], materials: [] }
  // One after the other, so that they stay in this order.
  let n = 0
  const at = () => { const t = new Date(now.getTime() + n++).toISOString(); return { created: t, changed: t } }
  for (const s of SEVEN) {
    if (there.some((x) => isOf(x, s))) continue
    const subject = idOf(s)
    const { code, short, name, credits, draft, total, note } = s
    out.subjects.push({ id: subject, semester, name, credits, code, short, link: folder(s.link), ...(total ? { total } : {}), ...(s.groups.length ? { groups: s.groups.map((g) => ({ ...g, id: `${subject}-${g.id}` })) } : {}), draft, ...(note ? { note } : {}), ...at() })
    for (const [id, name, weight, most] of s.tests) out.marks.push({ id: `${subject}-${id}`, subject, name, weight, most: most ?? weight, got: null, ...at() })
    s.before.forEach((text, i) => out.topics.push({ id: `${subject}-t${i + 1}`, subject, text, done: null, for: `${subject}-mid`, ...at() }))
    s.after.forEach((text, i) => out.topics.push({ id: `${subject}-t${s.before.length + i + 1}`, subject, text, done: null, for: `${subject}-end`, ...at() }))
    s.from.forEach(([name, kind, id, is], i) => out.materials.push({ id: `${subject}-m${i + 1}`, subject, name, folder: kind, link: is ? file(id) : folder(id), ...at() }))
  }
  return out
}
/** The semester they go into: one that begins around the new year, or a new one, which ends the one before. */
export function semesterFor(semesters: Semester[], now: string): { id: string; fresh: Semester | null; ended: { was: Semester; is: Semester } | null } {
  const near = semesters.find((s) => s.from >= '2026-12-15' && s.from <= '2027-02-15')
  if (near) return { id: near.id, fresh: null, ended: null }
  const open = [...semesters].sort((a, b) => a.from.localeCompare(b.from)).filter((s) => s.from < FROM && (!s.until || s.until >= FROM)).at(-1)
  return { id: 's32', fresh: { id: 's32', from: FROM, until: null, created: now, changed: now }, ended: open ? { was: open, is: { ...open, until: '2026-12-31', changed: now } } : null }
}
