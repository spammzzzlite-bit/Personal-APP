import { signOf } from '../todos/signs'
import type { Exam } from './days'

const inks = ['college', 'health', 'money']
/**
 * An exam or a deadline: the only round windows there are. The days left stand in the middle, and every
 * study session is a piece of glass around it, coloured once it is done.
 */
export function Rose({ exam, r }: { exam: Exam; r: number }) {
  const n = exam.sessions.length
  const at = (radius: number, turn: number) => `${(radius * Math.cos(turn)).toFixed(1)} ${(radius * Math.sin(turn)).toFixed(1)}`
  const inner = r * 0.57
  const piece = (i: number) => {
    const [a, b] = [i, i + 1].map((k) => (k / n) * 2 * Math.PI - Math.PI / 2)
    return `M${at(inner, a)}L${at(r, a)}A${r} ${r} 0 0 1 ${at(r, b)}L${at(inner, b)}A${inner} ${inner} 0 0 0 ${at(inner, a)}Z`
  }
  const line = r > 34 ? 3.4 : 2.4
  const plain = exam.over || exam.days === 0
  return (
    <svg className="rose" width={2 * r + 14} height={2 * r + 14} viewBox={`${-r - 7} ${-r - 7} ${2 * r + 14} ${2 * r + 14}`} aria-hidden="true">
      <circle cx={-1.5} cy={1} r={r + 5} fill="var(--calendar-deep)" />
      {n > 1
        ? exam.sessions.map((s, i) => <path key={s.id} className="petal" d={piece(i)} style={{ fill: s.done ? `var(--${inks[i % 3]})` : 'var(--glassy)' }} stroke="var(--ink)" strokeWidth={line} strokeLinejoin="round" />)
        : <circle className="petal" r={r} style={{ fill: exam.done ? 'var(--college)' : 'var(--glassy)' }} stroke="var(--ink)" strokeWidth={line} />}
      <circle r={inner} fill="var(--paper)" stroke="var(--ink)" strokeWidth={line} />
      {plain
        ? <path d={signOf(exam.todo.kind)} fillRule="evenodd" fill="var(--on-paper)" transform={`scale(${(inner / 52).toFixed(3)})`} />
        : <text textAnchor="middle" dominantBaseline="central" y={r * 0.02} fontSize={exam.days > 99 ? r * 0.5 : r * 0.72} fill="var(--on-paper)">{exam.days}</text>}
    </svg>
  )
}
