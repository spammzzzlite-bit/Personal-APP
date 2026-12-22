import { memo, type CSSProperties, type ReactNode } from 'react'
import { isKind, type Kind } from '../food/kinds'

/**
 * Every food, seen from above. Each is about 100 units across, centred on 0,0. Outlines take their
 * width from --w, so a small one is not all outline.
 */
const c = (name: string) => `var(--food-${name})`
/** Points spread evenly over a disc, always the same ones. */
const spread = (n: number, r: number, turn = 0) =>
  Array.from({ length: n }, (_, i) => {
    const [d, a] = [r * Math.sqrt((i + 0.5) / n), i * 2.39996 + turn]
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, a: (i * 1.7 + turn) % Math.PI, i }
  })

const P = ({ d, f = 'none' }: { d: string; f?: string }) => <path className="ink" d={d} fill={f === 'none' ? f : c(f)} />
const T = ({ d, f = 'none' }: { d: string; f?: string }) => <path className="ink thin" d={d} fill={f === 'none' ? f : c(f)} />
/** A stroke of paint, without an outline. */
const L = ({ d, f, w = 5 }: { d: string; f: string; w?: number }) => <path d={d} fill="none" stroke={c(f)} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
const O = ({ x = 0, y = 0, r, f, line = 'ink' }: { x?: number; y?: number; r: number; f: string; line?: 'ink' | 'ink thin' | '' }) => (
  <circle className={line || undefined} cx={x} cy={y} r={r} fill={c(f)} />
)
const Leaf = ({ x, y, turn, f = 'green', s = 1 }: { x: number; y: number; turn: number; f?: string; s?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}><T d="M-12 0Q0 -11 12 0Q0 11 -12 0Z" f={f} /></g>
)
const Grains = ({ n = 46, r = 38, colors, long = 5, w = 3.8 }: { n?: number; r?: number; colors: string[]; long?: number; w?: number }) => (
  <>
    {spread(n, r).map(({ x, y, a, i }) => (
      <L key={i} f={colors[i % colors.length]} w={w} d={`M${x - long * Math.cos(a)} ${y - long * Math.sin(a)}L${x + long * Math.cos(a)} ${y + long * Math.sin(a)}`} />
    ))}
  </>
)
const Dots = ({ n, r, f, size, turn = 0, line = '' }: { n: number; r: number; f: string[]; size: number; turn?: number; line?: 'ink thin' | '' }) => (
  <>{spread(n, r, turn).map(({ x, y, i }) => <O key={i} x={x} y={y} r={size} f={f[i % f.length]} line={line} />)}</>
)
const Bowl = ({ f, crock = 'crock', children }: { f: string; crock?: string; children?: ReactNode }) => (
  <><O r={48} f={crock} /><O r={37} f={f} line="ink thin" />{children}</>
)
const Glass = ({ f, children }: { f: string; children?: ReactNode }) => (
  <><O r={42} f="white" /><O r={32} f={f} line="" />{children}</>
)
const Cup = ({ f, children }: { f: string; children?: ReactNode }) => (
  <><P d="M30 -14H48Q56 -14 56 -6V6Q56 14 48 14H30Z" f="white" /><O x={-6} r={41} f="white" /><O x={-6} r={31} f={f} line="ink thin" />{children}</>
)
const Ice = ({ x, y, turn }: { x: number; y: number; turn: number }) => (
  <rect x={-8} y={-8} width={16} height={16} rx={4} fill={c('white')} opacity={0.5} transform={`translate(${x} ${y}) rotate(${turn})`} />
)
const mound = 'M-46 6C-48 -22 -26 -42 2 -43C30 -44 48 -24 47 4C46 30 26 42 -2 42C-28 42 -44 30 -46 6Z'
const chunk = (x: number, y: number, s = 1, f = 'brown') => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><T d="M-14 2C-15 -8 -6 -12 3 -11C12 -10 16 -3 14 4C12 11 2 12 -5 11C-10 10 -13 8 -14 2Z" f={f} /></g>
)

const art: Record<Kind, ReactNode> = {
  rice: <><P d={mound} f="white" /><Grains colors={['cream', 'straw', 'cream']} /></>,
  'mixed-rice': <><P d={mound} f="gold" /><Grains colors={['cream', 'amber', 'white']} />{chunk(-20, -8, 1.05)}{chunk(16, 16, 1.15)}{chunk(17, -19, 0.9)}<Leaf x={-8} y={24} turn={20} /><Leaf x={0} y={-6} turn={-50} s={0.9} /></>,
  flatbread: <><O x={9} y={8} r={39} f="straw" /><O x={-7} y={-6} r={40} f="straw" /><Dots n={9} r={29} f={['crust', 'amber']} size={4} turn={0.6} /><L d="M-30 -20Q-22 -34 -6 -36" f="cream" w={4} /></>,
  bread: <><P d="M-34 -34C-48 -30 -48 -8 -36 -6V32Q-36 40 -28 40H28Q36 40 36 32V-6C48 -8 48 -30 34 -34Q0 -44 -34 -34Z" f="crust" /><path d="M-29 -26C-38 -23 -38 -12 -27 -10V31H27V-10C38 -12 38 -23 29 -26Q0 -34 -29 -26Z" fill={c('straw')} /><Dots n={7} r={20} f={['gold']} size={2.6} /></>,
  sandwich: <><P d="M-44 30L2 -40Q8 -44 13 -36L46 30Z" f="straw" /><L d="M-34 32H38" f="lime" w={8} /><P d="M-46 30H48V40Q48 44 43 44H-41Q-46 44 -46 40Z" f="crust" /><L d="M-32 33H-18M-4 33H8M24 33H34" f="red" w={5} /><L d="M4 -26L-14 4" f="cream" w={5} /></>,
  burger: <>{spread(11, 1).map(({ i }) => { const a = (i / 11) * 6.283; return <O key={i} x={Math.cos(a) * 38} y={Math.sin(a) * 38} r={10} f="lime" line="ink thin" /> })}<O r={39} f="amber" /><Dots n={13} r={27} f={['cream']} size={2.8} turn={1} /><L d="M-26 -14Q-18 -27 -4 -29" f="gold" w={5} /></>,
  pizza: <><P d="M-42 -30Q0 -52 42 -30L6 42Q0 50 -6 42Z" f="crust" /><path d="M-32 -24Q0 -38 32 -24L3 36Q0 40 -3 36Z" fill={c('gold')} /><O x={-10} y={-14} r={8.5} f="red" line="ink thin" /><O x={13} y={-10} r={8.5} f="red" line="ink thin" /><O x={0} y={12} r={8} f="red" line="ink thin" /><Leaf x={2} y={-24} turn={10} s={0.6} /></>,
  pasta: <><P d={mound} f="straw" />{[36, 28, 20, 12].map((r, i) => <L key={r} f={i % 2 ? 'cream' : 'gold'} w={4.5} d={`M${-r} ${i * 2}A${r} ${r * 0.9} 0 1 1 ${r * 0.7} ${r * 0.7}`} />)}<T d="M-16 -6C-16 -18 0 -20 10 -14C20 -8 16 8 4 10C-8 12 -16 6 -16 -6Z" f="red" /><Leaf x={0} y={-5} turn={30} s={0.8} /></>,
  noodles: <Bowl f="gold" crock="red">{[-22, -11, 0, 11, 22].map((y, i) => <L key={y} f={i % 2 ? 'cream' : 'amber'} w={4} d={`M${-30 + Math.abs(y) * 0.4} ${y}q8 -9 15 0t15 0t15 0t${12 - Math.abs(y) * 0.3} -3`} />)}<Dots n={5} r={22} f={['green']} size={3.4} turn={2} /><L d="M6 -52L36 40M18 -54L42 36" f="crust" w={5} /></Bowl>,
  soup: <Bowl f="orange"><L d="M-18 4C-18 -14 14 -18 17 0C19 14 -4 16 -6 4" f="cream" w={5} /><Leaf x={14} y={-18} turn={-30} s={0.8} /></Bowl>,
  curry: <Bowl f="amber" crock="white">{chunk(-14, -10, 0.95, 'crust')}{chunk(13, -3, 0.95, 'crust')}{chunk(-4, 16, 0.95, 'crust')}<L d="M-24 10Q-20 18 -14 20" f="orange" /><Leaf x={2} y={-22} turn={20} s={0.75} /><Leaf x={20} y={16} turn={-40} s={0.75} /></Bowl>,
  lentils: <Bowl f="gold" crock="white"><Dots n={26} r={31} f={['amber', 'straw']} size={2.8} /><Leaf x={-6} y={-8} turn={-20} /><Leaf x={9} y={6} turn={50} s={0.85} /><O x={14} y={-14} r={3.6} f="red" line="" /></Bowl>,
  beans: <Bowl f="brown" crock="white">{spread(9, 28, 0.4).map(({ x, y, a, i }) => <g key={i} transform={`translate(${x} ${y}) rotate(${a * 57})`}><T d="M-10 -1C-10 -8 -3 -8 0 -5C3 -8 10 -8 10 -1C10 6 5 7 0 7C-5 7 -10 6 -10 -1Z" f={i % 3 ? 'red' : 'crust'} /></g>)}</Bowl>,
  salad: <>{spread(7, 1).map(({ i }) => <g key={i} transform={`rotate(${i * 51})`}><P d="M0 -4C-20 -14 -18 -40 0 -47C18 -40 20 -14 0 -4Z" f={i % 2 ? 'lime' : 'green'} /></g>)}<L d="M0 -14V-36M12 6L30 18M-13 6L-30 17" f="cream" w={2.6} /><O x={-14} y={-12} r={10} f="red" line="ink thin" /><O x={14} y={0} r={10} f="red" line="ink thin" /><O x={-6} y={17} r={9} f="white" line="ink thin" /></>,
  vegetables: <><P d="M-10 40L-7 12H9L13 40Z" f="lime" /><P d="M-34 6C-46 -4 -38 -22 -26 -21C-24 -38 -2 -42 6 -32C20 -40 36 -28 31 -14C42 -6 34 12 22 10C14 18 2 17 -2 12C-10 20 -28 18 -34 6Z" f="green" /><Dots n={9} r={22} f={['lime']} size={3} /><O x={32} y={24} r={13} f="orange" line="ink thin" /><O x={-32} y={28} r={12} f="orange" line="ink thin" /><O x={32} y={24} r={4} f="gold" line="" /><O x={-32} y={28} r={4} f="gold" line="" /></>,
  potato: <><P d="M-40 8C-44 -16 -24 -32 0 -28C24 -26 36 -10 32 8C28 26 8 30 -10 28C-28 28 -38 22 -40 8Z" f="crust" /><P d="M-6 22C-6 6 12 0 28 4C44 8 48 24 40 34C30 44 10 44 0 38C-6 34 -6 28 -6 22Z" f="straw" /><Dots n={6} r={18} f={['brown']} size={2.4} turn={2} /></>,
  fries: <>{[[-26, -8, -24], [-10, -14, -8], [8, -12, 10], [26, -8, 28], [-16, 10, 64], [14, 12, -58], [0, 22, 84]].map(([x, y, t]) => <g key={`${x}${t}`} transform={`translate(${x} ${y}) rotate(${t})`}><rect className="ink thin" x={-7} y={-30} width={14} height={60} rx={3} fill={c('gold')} /><L d="M-1 -22V20" f="straw" w={3.4} /></g>)}</>,
  egg: <><P d="M-42 4C-48 -18 -30 -30 -16 -30C-6 -46 22 -42 28 -26C46 -22 50 2 36 14C34 34 10 44 -8 34C-24 40 -40 24 -42 4Z" f="white" /><O x={-2} y={-2} r={16} f="orange" line="ink thin" /><L d="M-11 -6Q-8 -13 -1 -13" f="cream" w={3.6} /></>,
  'boiled-egg': <>{[[-19, -8, -20], [19, 9, 16]].map(([x, y, t]) => <g key={x} transform={`translate(${x} ${y}) rotate(${t})`}><P d="M0 -32C15 -32 25 -8 25 8C25 24 14 32 0 32C-14 32 -25 24 -25 8C-25 -8 -15 -32 0 -32Z" f="white" /><O y={7} r={13} f="gold" line="ink thin" /></g>)}</>,
  omelette: <><P d="M-46 -4C-40 -34 40 -34 46 -4C44 24 26 34 0 34C-26 34 -44 24 -46 -4Z" f="gold" /><L d="M-36 2C-14 18 16 18 36 2" f="amber" w={5} /><Dots n={7} r={24} f={['green', 'red', 'green']} size={3} turn={3.6} /></>,
  chicken: <><P d="M20 18L36 32C44 28 50 36 44 42C44 50 34 50 32 42L16 26Z" f="white" /><P d="M-42 -16C-40 -40 -10 -46 8 -32C26 -18 32 6 22 20C12 32 -10 28 -24 16C-36 6 -44 -2 -42 -16Z" f="crust" /><L d="M-30 -16Q-26 -28 -12 -30M-16 2Q-6 14 6 14" f="amber" w={6} /></>,
  meat: <><P d="M-44 4C-48 -20 -26 -36 -2 -34C24 -34 46 -22 44 0C42 14 28 14 20 24C10 38 -14 38 -28 28C-38 22 -42 16 -44 4Z" f="cream" /><path d="M-36 3C-38 -14 -22 -27 -2 -26C20 -26 37 -17 36 -1C34 8 22 8 14 17C5 29 -12 29 -23 21C-31 16 -35 11 -36 3Z" fill={c('brown')} /><L d="M-22 -8L-6 -20M-22 10L12 -16M-8 18L24 -6" f="cocoa" w={5} /></>,
  fish: <><P d="M22 0L46 -24Q50 0 46 24Z" f="orange" /><P d="M-46 2C-34 -24 6 -32 30 0C6 32 -34 26 -46 2Z" f="pink" /><O x={-30} y={-3} r={3.6} f="cocoa" line="" /><L d="M-14 -14Q-6 0 -14 14M2 -14Q9 0 2 14" f="orange" w={4.5} /></>,
  prawns: <>{[[-16, -14, 0], [18, -4, 120], [-8, 22, 250]].map(([x, y, t]) => <g key={t} transform={`translate(${x} ${y}) rotate(${t})`}><P d="M-18 8C-22 -14 4 -26 18 -10C26 0 20 14 10 14C14 4 8 -4 0 -2C-8 0 -8 10 -4 16Z" f="pink" /><L d="M-12 2Q-10 -8 0 -11" f="orange" w={4.5} /></g>)}</>,
  cubes: <>{[[-20, -18, 8], [17, -20, -10], [-4, 8, 4], [28, 14, 18], [-30, 20, -14]].map(([x, y, t]) => <g key={x} transform={`translate(${x} ${y}) rotate(${t})`}><rect className="ink" x={-15} y={-15} width={30} height={30} rx={5} fill={c('cream')} /><L d="M-8 6H6" f="crust" w={5} /></g>)}</>,
  cheese: <><P d="M-44 14L20 -32Q44 -22 44 6V20L-44 30Z" f="gold" /><T d="M-44 14L44 4V20L-44 30Z" f="amber" /><O x={16} y={-10} r={6.5} f="amber" line="" /><O x={-6} y={2} r={4.4} f="amber" line="" /><O x={30} y={-6} r={3.6} f="amber" line="" /></>,
  yogurt: <Bowl f="white"><L d="M-16 4C-16 -12 12 -16 15 -1C17 11 -2 14 -4 4" f="cream" w={5} /><Dots n={7} r={27} f={['lime', 'green']} size={3} turn={1} /></Bowl>,
  milk: <Glass f="cream"><L d="M-18 -8Q-12 -20 2 -21" f="white" w={6} /></Glass>,
  shake: <Glass f="crust"><L d="M-14 6C-16 -12 12 -16 14 0C15 12 -4 14 -4 3" f="cream" w={5} /><L d="M12 -8L48 -42" f="red" w={9} /></Glass>,
  powder: <><P d="M12 -8L46 -26Q54 -20 50 -12L18 8Z" f="crock" /><O x={-10} y={4} r={34} f="crock" /><O x={-10} y={4} r={25} f="cream" line="ink thin" /><Dots n={14} r={20} f={['straw']} size={2.4} turn={1} /></>,
  coffee: <Cup f="brown"><path d="M-6 13C-28 -2 -16 -18 -6 -8C4 -18 16 -2 -6 13Z" fill={c('cream')} /></Cup>,
  tea: <Cup f="amber"><L d="M-24 -8Q-19 -20 -6 -21" f="gold" w={5} /><L d="M6 6L22 34" f="cream" w={3} /><rect className="ink thin" x={16} y={30} width={15} height={15} rx={3} fill={c('lime')} /></Cup>,
  juice: <Glass f="orange"><O x={10} y={-10} r={14} f="gold" line="ink thin" /><L d="M10 -21V1M-1 -10H21M2 -18L18 -2M18 -18L2 -2" f="cream" w={2} /><L d="M-17 10Q-10 20 2 21" f="gold" /></Glass>,
  soda: <Glass f="cocoa"><Ice x={-12} y={-8} turn={14} /><Ice x={6} y={12} turn={-22} /><L d="M8 -6L44 -42" f="red" w={9} /></Glass>,
  water: <Glass f="water"><Ice x={-10} y={-6} turn={14} /><Ice x={10} y={10} turn={-24} /></Glass>,
  beer: <Glass f="gold"><Dots n={16} r={26} f={['white', 'cream']} size={6} /></Glass>,
  banana: <><P d="M-40 -26C-34 -30 -28 -28 -26 -22C-16 4 8 16 36 10C44 8 48 16 42 22C12 44 -38 30 -42 -18Z" f="gold" /><L d="M-30 -12C-20 14 6 26 34 20" f="amber" w={4} /><T d="M-41 -25L-42 -36L-33 -36L-31 -28Z" f="brown" /></>,
  apple: <><P d="M0 -22C10 -34 42 -32 43 -2C44 26 22 44 8 40Q0 37 -8 40C-22 44 -44 26 -43 -2C-42 -32 -10 -34 0 -22Z" f="red" /><L d="M0 -22Q0 -36 8 -44" f="brown" w={5} /><Leaf x={18} y={-37} turn={-16} /><L d="M-30 0Q-31 -16 -20 -20" f="pink" w={6} /></>,
  citrus: <><O r={43} f="orange" /><O r={35} f="cream" line="" />{spread(8, 1).map(({ i }) => <path key={i} transform={`rotate(${i * 45})`} d="M0 -5L-9.5 -27Q0 -34 9.5 -27Z" fill={c('orange')} stroke={c('orange')} strokeWidth={3} strokeLinejoin="round" />)}</>,
  berries: <>{[[-18, -16, 'berry'], [16, -18, 'red'], [0, 4, 'crock'], [-24, 18, 'red'], [24, 14, 'berry'], [2, 32, 'berry']].map(([x, y, f]) => <g key={`${x}`}><O x={x as number} y={y as number} r={15} f={f as string} /><L d={`M${(x as number) - 7} ${(y as number) - 3}q2 -5 7 -6`} f="pink" w={3.4} /></g>)}<Leaf x={2} y={-34} turn={-20} /></>,
  fruit: <Bowl f="straw"><rect className="ink thin" x={-26} y={-18} width={20} height={20} rx={4} fill={c('orange')} transform="rotate(-12)" /><rect className="ink thin" x={2} y={2} width={19} height={19} rx={4} fill={c('orange')} transform="rotate(20)" /><O x={14} y={-16} r={11} f="lime" line="ink thin" /><O x={14} y={-16} r={4} f="cream" line="" /><O x={-15} y={15} r={10} f="red" line="ink thin" /><O x={-1} y={-3} r={6.5} f="berry" line="ink thin" /></Bowl>,
  avocado: <><P d="M0 -46C16 -46 20 -22 28 -6C40 20 24 44 0 44C-24 44 -40 20 -28 -6C-20 -22 -16 -46 0 -46Z" f="green" /><path d="M0 -37C10 -37 13 -18 20 -3C29 18 18 35 0 35C-18 35 -29 18 -20 -3C-13 -18 -10 -37 0 -37Z" fill={c('straw')} /><O y={13} r={14} f="brown" line="ink thin" /><L d="M-6 9Q-4 3 2 3" f="crust" w={3.6} /></>,
  nuts: <>{[[-20, -20, 20], [14, -24, -30], [-28, 12, 70], [4, 4, 10], [30, 6, 50], [-4, 32, -40], [24, 32, 0]].map(([x, y, t]) => <g key={`${x}`} transform={`translate(${x} ${y}) rotate(${t})`}><P d="M-15 0C-10 -13 10 -12 16 0C10 12 -10 13 -15 0Z" f="crust" /><L d="M-7 -2Q1 -6 8 -2" f="amber" w={3.2} /></g>)}</>,
  oats: <Bowl f="straw" crock="white"><Grains n={22} r={31} long={2.5} w={3.4} colors={['cream', 'gold']} /><O x={-14} y={-8} r={11} f="cream" line="ink thin" /><O x={4} y={-17} r={11} f="cream" line="ink thin" /><O x={-14} y={-8} r={2.6} f="gold" line="" /><O x={4} y={-17} r={2.6} f="gold" line="" /><O x={15} y={7} r={7.5} f="crock" line="ink thin" /><O x={2} y={17} r={7.5} f="berry" line="ink thin" /></Bowl>,
  cereal: <Bowl f="white" crock="orange">{spread(9, 28).map(({ x, y, i }) => <circle key={i} className="ink thin" cx={x} cy={y} r={6.5} fill={c(i % 2 ? 'gold' : 'amber')} />)}</Bowl>,
  pancakes: <><O x={5} y={7} r={40} f="crust" /><O x={-3} y={-3} r={41} f="gold" /><path d="M-26 -4C-24 -24 14 -28 24 -10C30 6 18 8 16 20C14 28 6 26 4 18C-4 12 -26 16 -26 -4Z" fill={c('brown')} opacity={0.75} /><rect className="ink thin" x={-11} y={-15} width={20} height={18} rx={3} fill={c('cream')} transform="rotate(-10)" /></>,
  crepe: <><P d="M-48 8L-40 -14L42 -26Q50 -14 46 -2L-40 26Q-48 20 -48 8Z" f="amber" /><L d="M-36 -4L38 -16M-30 14L36 0" f="gold" w={5} /><P d="M-46 8Q-38 -2 -40 -14Q-50 -8 -50 4Q-48 20 -40 26Q-38 16 -46 8Z" f="crust" /><O x={22} y={30} r={15} f="white" line="ink thin" /><O x={22} y={30} r={9} f="lime" line="" /></>,
  cake: <><P d="M-44 -2L26 -34Q46 -22 44 0V26L-44 28Z" f="straw" /><P d="M-44 -2L26 -34Q46 -22 44 -2Z" f="pink" /><L d="M-36 13H36" f="pink" w={6} /><O x={16} y={-19} r={9} f="red" line="ink thin" /></>,
  cookie: <><O r={42} f="crust" /><L d="M-30 -12Q-22 -30 -4 -33" f="amber" w={5} /><Dots n={8} r={31} f={['cocoa']} size={6} turn={0.8} /></>,
  doughnut: <><O r={43} f="crust" /><O r={34} f="pink" line="" /><O r={13} f="cream" line="ink" />{spread(12, 1).map(({ i }) => { const a = i * 0.52; const r = i % 2 ? 27 : 21; return <L key={i} f={['white', 'gold', 'crock'][i % 3]} w={3.6} d={`M${Math.cos(a) * r} ${Math.sin(a) * r}l${Math.cos(a * 3) * 5} ${Math.sin(a * 3) * 5}`} /> })}</>,
  chocolate: <g transform="rotate(-10)"><rect className="ink" x={-32} y={-42} width={64} height={84} rx={6} fill={c('cocoa')} />{[-28, -2, 24].flatMap((y) => [-15, 15].map((x) => <rect key={`${x}${y}`} x={x - 11} y={y - 9} width={22} height={18} rx={3} fill={c('brown')} />))}</g>,
  sweets: <>{[[-20, 12], [21, 13], [0, -18]].map(([x, y]) => <g key={x}><O x={x} y={y} r={21} f="amber" /><g transform={`translate(${x} ${y})`}><Dots n={8} r={14} f={['gold']} size={2.6} /></g></g>)}<Leaf x={0} y={-20} turn={20} s={0.7} f="lime" /></>,
  'ice-cream': <Bowl f="water"><O x={-13} y={5} r={19} f="pink" line="ink thin" /><O x={13} y={7} r={19} f="cream" line="ink thin" /><O x={0} y={-14} r={19} f="brown" line="ink thin" /><O x={4} y={-20} r={6} f="red" line="ink thin" /></Bowl>,
  bar: <g transform="rotate(-24)"><rect className="ink" x={-44} y={-18} width={88} height={36} rx={7} fill={c('brown')} /><path d="M-44 -11Q-44 -18 -37 -18H-6L-14 -9L-6 0L-14 9L-6 18H-37Q-44 18 -44 11Z" fill={c('crock')} /><O x={10} y={-5} r={4.4} f="gold" line="" /><O x={24} y={6} r={4.4} f="cream" line="" /><O x={34} y={-7} r={3.6} f="gold" line="" /></g>,
  butter: <><O r={42} f="white" /><P d="M-22 -14L14 -20L24 12L-14 20Z" f="gold" /><L d="M-14 -6L10 -10" f="straw" w={5} /></>,
  sauce: <><O r={37} f="white" /><O r={26} f="red" line="ink thin" /><L d="M-14 0Q-12 -14 2 -15" f="pink" w={4.4} /></>,
  'fried-snack': <><P d="M-44 24L-8 -30Q0 -40 7 -30L32 18Q34 28 22 29L-34 34Q-46 34 -44 24Z" f="amber" /><L d="M-30 22L16 18" f="crust" w={5} /><L d="M-4 -18L-20 6" f="gold" w={5} /><O x={30} y={28} r={15} f="green" line="ink thin" /></>,
  dumplings: <>{[[-19, -12], [20, -10], [0, 22]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><O r={22} f="cream" />{spread(6, 1).map(({ i }) => <g key={i} transform={`rotate(${i * 60})`}><T d="M0 -4Q4 -11 0 -17" /></g>)}</g>)}</>,
  wrap: <g transform="rotate(-32)"><P d="M-46 -17H30Q46 -17 46 0Q46 17 30 17H-46Q-38 0 -46 -17Z" f="straw" /><ellipse className="ink thin" cx={34} cy={0} rx={12} ry={17} fill={c('lime')} /><O x={35} y={-5} r={5} f="red" line="" /><O x={33} y={6} r={4.6} f="gold" line="" /><Dots n={5} r={18} f={['crust']} size={3} /></g>,
  skewer: <g transform="rotate(-38)"><L d="M-54 0H54" f="crust" w={5} /><rect className="ink" x={-36} y={-15} width={22} height={30} rx={8} fill={c('amber')} /><rect className="ink" x={-10} y={-14} width={16} height={28} rx={6} fill={c('green')} /><rect className="ink" x={10} y={-15} width={22} height={30} rx={8} fill={c('crust')} /><L d="M-30 -5H-21M16 -5H25" f="gold" w={4} /></g>,
  sausage: <>{[-15, 15].map((y) => <g key={y} transform={`rotate(-20) translate(0 ${y})`}><P d="M-34 -12C-14 -4 14 -4 34 -12C46 -14 50 6 38 11C14 20 -14 20 -38 11C-50 6 -46 -14 -34 -12Z" f="red" /><L d="M-22 5L-16 9M-3 7L3 11M16 6L22 9" f="cocoa" w={4} /></g>)}</>,
  other: <><O r={41} f="crust" /><O r={29} f="amber" line="" /><Dots n={7} r={21} f={['gold', 'straw']} size={5} turn={0.5} /></>,
}

/** One food, `r` across from its middle to its edge. */
export const FoodArt = memo(function FoodArt({ id, r }: { id: string; r: number }) {
  return (
    <g transform={`scale(${r / 50})`} style={{ '--w': (50 / r) * Math.min(r / 7, 5.7, 2.16 + r / 20.7) } as CSSProperties}>
      {art[isKind(id) ? id : 'other']}
    </g>
  )
})
