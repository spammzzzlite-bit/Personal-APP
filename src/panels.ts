import type { ComponentType } from 'react'
import type { IllustrationProps } from './illustrations/types'
import { Body } from './illustrations/Body'
import { Books } from './illustrations/Books'
import { Week } from './illustrations/Week'
import { Coins } from './illustrations/Coins'
import { NewPanel } from './illustrations/NewPanel'

export const APP_NAME = 'Personal App'

const INK = '#141A17'
const PAPER = '#E9ECE8'

export interface PanelDef {
  id: string
  name: string
  /** Panel background. */
  color: string
  /** Text colour on that background. */
  text: string
  Illustration: ComponentType<IllustrationProps>
  /** The artwork passes in front of the name instead of behind it. */
  artInFront?: boolean
  /** Stays a thin strip until hovered. */
  narrow?: boolean
}

/** To add a module, add one entry here and its illustration. The layout adapts. */
export const panels: PanelDef[] = [
  { id: 'health', name: 'Health', color: '#E5482F', text: PAPER, Illustration: Body, artInFront: true },
  { id: 'college', name: 'College', color: '#2444D6', text: PAPER, Illustration: Books },
  { id: 'calendar', name: 'Calendar', color: '#0F8A62', text: PAPER, Illustration: Week },
  { id: 'money', name: 'Money', color: '#F2B51D', text: INK, Illustration: Coins, artInFront: true },
  { id: 'new', name: 'New module', color: PAPER, text: INK, Illustration: NewPanel, narrow: true },
]
