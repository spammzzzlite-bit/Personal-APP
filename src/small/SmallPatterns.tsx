import type { World } from '../anything/world'
import { Later } from './Later'

/*
 * FIRST VERSION. Patterns was built at the same time as this layout. It only says what `world.patterns` knew then;
 * the real page for a narrow window goes here.
 */
export const SmallPatterns = ({ world }: { world: World }) => <Later title="Patterns" status={world.patterns.status}>All your days beside each other: that needs a wider window for now.</Later>
