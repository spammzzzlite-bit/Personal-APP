export interface Point {
  x: number
  y: number
}

/** A live reading of the panel, in screen pixels measured from its own left edge. */
export interface PanelFrame {
  /** Visible width right now, mid-spring included. */
  w: number
  /** Height the artwork may use, measured up from `floor`. */
  h: number
  /** y of the bottom of the screen. */
  floor: number
  /** 0 when squeezed or resting, 1 once widened. */
  wide: number
}

export interface IllustrationProps {
  /** Read once per animation frame. */
  read: () => PanelFrame
  /** Cursor inside this panel, or null when it is elsewhere or the keyboard is in use. */
  pointer: () => Point | null
  /** The panel is hovered, focused or open. */
  active: boolean
  /** Jump to end states instead of animating. */
  reduced: boolean
}
