import { useState } from 'react'
import type { Piece } from '../data/format'
import { fromKey, dateKey } from '../data/dates'
import { pictureUrl } from '../data/store'
import { View } from '../steps/Postcard'
import { walkOf } from '../steps/walks'
import { hashOf } from './hash'
import { boxOf, lettering } from './pieces'

/** The colours of a poster: its ground, and the letters on it. */
const posters = [['health-accent', 'on-health-accent'], ['on-desk', 'desk'], ['panel', 'on-desk'], ['panel', 'health-accent']]
export const posterOf = (id: string) => {
  const [ground, letters] = posters[hashOf(id) % posters.length]
  return { background: `var(--${ground})`, color: `var(--${letters})` }
}

/** A piece as it hangs: a photo in its border, a line as a poster, or a postcard. */
export function PieceArt({ piece }: { piece: Piece }) {
  const [gone, setGone] = useState(false)
  const { w, h } = boxOf(piece)
  const k = piece.size
  const size = { width: w, height: h, '--k': k } as React.CSSProperties
  if (piece.kind === 'line') {
    const { size: letters, lines } = lettering(piece.text)
    return (
      <div className="sheet" style={{ ...size, ...posterOf(piece.id), fontSize: letters * k }}>
        {lines.map((l, i) => <span key={i}>{l || ' '}</span>)}
      </div>
    )
  }
  if (piece.kind === 'postcard') {
    const walk = walkOf(piece.card)
    return (
      <div className="photo card" style={size}>
        <View id={piece.card!} />
        <p><b>{piece.text}</b><span>{walk ? `${walk.where}, ` : ''}{fromKey(dateKey(new Date(piece.created))).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span></p>
      </div>
    )
  }
  return (
    <div className="photo" style={size}>
      {gone ? <span className="lost">This picture’s file isn’t there any more.</span> : <img src={pictureUrl(piece.picture!)} alt={piece.text || 'A picture of yours'} draggable={false} onError={() => setGone(true)} />}
      {piece.text && <p>{piece.text}</p>}
    </div>
  )
}
