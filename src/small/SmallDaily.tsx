import { useMemo } from 'react'
import type { World } from '../anything/world'
import { Console } from '../daily/Console'
import { useDailyBars } from '../daily/dailyBars'
import { Below, headOf } from '../daily/DailyPanel'
import { slimConsole } from '../daily/places'
import { shows } from '../daily/useHabits'
import { Switch } from '../desk/kit'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { WholeLine } from './figures'
import { useMayCount } from './shell'
import { Strip } from './Strip'
import { pageWidth } from './touch'

/** Daily in a narrow window: the same dial, its lines under it. Only the hands of the ring hold the page still, the rest scrolls. */
export function SmallDaily({ world: { daily: habits } }: { world: World }) {
  const bars = useDailyBars(plainStage(), habits)
  const width = pageWidth() - 32
  const places = useMemo(() => slimConsole(width), [width])
  const askToCount = useMayCount()
  return (
    <div className="s-page headline desk-words s-daily">
      <Crest><h1 tabIndex={-1}>{headOf(habits)}</h1>
        <Below habits={habits} brief />
        <WholeLine habits={habits} /></Crest>
      <Console habits={habits} places={places} small count={askToCount && <button type="button" className="act" onClick={askToCount}>Let the phone count</button>} />
      <Dock><Strip bars={bars} /><Switch label="What the bars show" at={habits.show} all={shows} onPick={habits.setShow} /></Dock>
    </div>
  )
}
