import type { World } from '../anything/world'
import { Later } from './Later'

/*
 * FIRST VERSION. Money was built at the same time as this layout. It only says what `world.money` knew then;
 * the real page for a narrow window goes here.
 */
export const SmallMoney = ({ world }: { world: World }) => <Later title="Money" status={world.money.status}>What you spent, and what is still to be paid: that needs a wider window for now.</Later>
