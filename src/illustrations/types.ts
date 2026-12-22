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
  /** 0 when squeezed to a strip with its name on its side, 1 from resting width up. */
  upright: number
  /** Font size of the name right now. */
  nameSize: number
  /** Where the name ends and clear space begins. Scenes may run behind it, up to y = 0. */
  nameBottom: number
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
  /** Marks a column of the panel, from `top` down, as light: text is drawn dark across it. */
  lighten: (from: number, to: number, top: number) => void
}
