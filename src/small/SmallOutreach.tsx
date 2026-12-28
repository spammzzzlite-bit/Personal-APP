import type { World } from '../anything/world'
import { Later } from './Later'

/*
 * FIRST VERSION. Outreach was built at the same time as this layout. It only says what `world.outreach` knew then;
 * the real page for a narrow window goes here.
 */
export const SmallOutreach = ({ world }: { world: World }) => <Later title="Outreach" status={world.outreach.status}>Everyone you wrote to, and who to write to next: that needs a wider window for now.</Later>
