import type { ReactNode } from 'react'

const f = (name: string) => `var(--food-${name})`
const Tree = ({ x, y, s = 1, c = 'green' }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-3 0V-22H3V0Z" fill={f('cocoa')} />
    <path d="M0 -58C16 -58 24 -44 20 -32C22 -20 10 -14 0 -16C-10 -14 -22 -20 -20 -32C-24 -44 -16 -58 0 -58Z" fill={f(c)} />
  </g>
)
const Pine = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -46L15 -20H8L20 0H-20L-8 -20H-15Z" fill={f('green')} />
)
const Palm = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" strokeLinecap="round">
    <path d="M0 0C2 -20 8 -38 4 -58" stroke={f('brown')} strokeWidth={5} />
    <path d="M4 -58C-6 -70 -20 -68 -26 -54M4 -58C-2 -76 -14 -84 -26 -78M4 -58C12 -74 26 -74 34 -62M4 -58C8 -78 20 -86 32 -80M4 -58C6 -62 20 -56 24 -44" stroke={f('green')} strokeWidth={6} />
  </g>
)
const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M-34 12C-48 12 -48 -4 -34 -5C-34 -18 -14 -22 -7 -13C2 -24 22 -20 24 -7C40 -8 44 12 30 12Z" fill={f('white')} />
)
const back = (c: string) => <path d="M0 0H300V200H0Z" fill={f(c)} />

/** Each famous walk, drawn. All on a card of 300 by 200. */
const views: Record<string, ReactNode> = {
  'golden-gate': (
    <>
      {back('straw')}
      <circle cx={214} cy={70} r={30} fill={f('white')} />
      <path d="M0 128C40 92 84 104 118 128H0ZM196 128C226 96 266 88 300 104V128Z" fill={f('green')} />
      <path d="M0 126H300V200H0Z" fill={f('crock')} />
      <path d="M20 150H70M110 166H172M206 148H262M40 184H92M196 184H238" stroke={f('water')} strokeWidth={4} strokeLinecap="round" />
      <g stroke={f('red')} fill="none" strokeLinecap="round">
        <path d="M-10 60Q40 118 84 40Q150 138 216 40Q260 118 310 60" strokeWidth={4} />
        <path d="M30 88V112M52 84V112M108 76V112M128 92V112M150 97V112M172 92V112M192 76V112M248 84V112M270 88V112" strokeWidth={2} />
        <path d="M-6 114H306" strokeWidth={8} />
        <path d="M76 34V150M92 34V150M208 34V150M224 34V150M76 58H92M76 84H92M208 58H224M208 84H224" strokeWidth={6} />
      </g>
    </>
  ),
  'marine-drive': (
    <>
      {back('orange')}
      <circle cx={92} cy={104} r={34} fill={f('gold')} />
      <path d="M300 200V74H282V58H264V84H250V66H234V92H216V80H200V100H184V200Z" fill={f('berry')} />
      <path d="M0 104H190C236 112 250 136 230 162C216 180 190 190 160 200H0Z" fill={f('crock')} />
      <path d="M190 104C250 112 268 138 246 166C232 184 206 194 176 202" fill="none" stroke={f('cream')} strokeWidth={9} />
      <path d="M190 100C256 108 276 138 253 170C238 189 212 198 186 206" fill="none" stroke={f('gold')} strokeWidth={6} strokeLinecap="round" strokeDasharray="0 14" />
      <path d="M58 122H126M44 140H92M108 156H150M30 172H70" stroke={f('gold')} strokeWidth={4} strokeLinecap="round" />
      <Palm x={276} y={196} s={1.15} /><Palm x={246} y={202} s={0.8} />
    </>
  ),
  'central-park': (
    <>
      {back('water')}
      <path d="M0 118V62H22V44H40V72H58V30H66V18H72V30H80V80H104V52H126V84H150V38H172V76H190V56H214V88H232V26H240V12H246V26H254V70H276V50H300V118Z" fill={f('crock')} />
      <Tree x={24} y={134} s={1.1} c="amber" /><Tree x={66} y={130} s={0.9} /><Tree x={252} y={132} s={1.15} c="orange" /><Tree x={292} y={136} s={1} /><Tree x={206} y={128} s={0.8} c="lime" />
      <path d="M0 126H300V200H0Z" fill={f('green')} />
      <path d="M0 200C10 158 70 146 150 148C230 146 290 158 300 200Z" fill={f('crock')} />
      <path d="M58 168C96 116 204 116 242 168H214C194 140 106 140 86 168Z" fill={f('cream')} stroke={f('brown')} strokeWidth={4} strokeLinejoin="round" />
      <path d="M112 182H188M130 192H168" stroke={f('water')} strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  'inca-trail': (
    <>
      {back('gold')}
      <path d="M96 140C118 100 132 34 158 24C178 30 186 74 214 140Z" fill={f('green')} />
      <path d="M158 24C178 30 186 74 214 140H168C174 96 168 56 158 24Z" fill={f('cocoa')} opacity={0.45} />
      <path d="M0 132C30 96 58 84 96 128V200H0ZM210 130C240 92 268 80 300 98V200H210Z" fill={f('berry')} />
      <Cloud x={62} y={106} s={0.9} /><Cloud x={244} y={86} s={0.7} />
      <path d="M0 200V142C70 126 230 126 300 142V200Z" fill={f('lime')} />
      <path d="M0 156C80 140 220 140 300 156M0 172C80 156 220 156 300 172M0 188C80 172 220 172 300 188" fill="none" stroke={f('crust')} strokeWidth={5} />
      <g fill={f('cream')} stroke={f('brown')} strokeWidth={3} strokeLinejoin="round">
        <path d="M92 152V134L104 124L116 134V152ZM124 150V130L137 119L150 130V150ZM160 151V134L171 124L182 134V151Z" />
      </g>
    </>
  ),
  'hadrians-wall': (
    <>
      {back('cream')}
      <Cloud x={74} y={44} /><Cloud x={226} y={34} s={0.7} />
      <path d="M0 112C54 66 110 74 158 100C204 60 252 62 300 88V200H0Z" fill={f('lime')} />
      <path d="M0 200V146C70 104 128 118 178 142C226 122 264 124 300 134V200Z" fill={f('green')} />
      <path d="M-6 186C40 126 88 116 128 126C172 138 176 112 214 92C240 80 268 84 306 104" fill="none" stroke={f('brown')} strokeWidth={22} />
      <path d="M-6 184C40 124 88 114 128 124C172 136 176 110 214 90C240 78 268 82 306 102" fill="none" stroke={f('cream')} strokeWidth={15} />
      <path d="M-6 184C40 124 88 114 128 124C172 136 176 110 214 90C240 78 268 82 306 102" fill="none" stroke={f('brown')} strokeWidth={15} strokeDasharray="2.5 15" opacity={0.7} />
      <g><path d="M206 172C200 156 214 148 226 152C240 146 252 156 246 170Z" fill={f('white')} /><path d="M212 170V182M240 170V182" stroke={f('cocoa')} strokeWidth={4} /><circle cx={250} cy={158} r={7} fill={f('cocoa')} /></g>
    </>
  ),
  'mont-blanc': (
    <>
      {back('water')}
      <path d="M-10 150L62 62L104 108L164 20L226 104L252 78L320 150V200H-10Z" fill={f('crock')} />
      <path d="M164 20L193 60L176 74L164 58L148 76L133 66ZM62 62L82 84L66 92L54 82L42 88ZM252 78L271 98L254 104L238 92Z" fill={f('white')} />
      <path d="M0 200V146C64 122 116 136 168 150C216 134 260 128 300 138V200Z" fill={f('lime')} />
      <path d="M22 200C58 178 96 182 130 172C172 160 214 176 250 158" fill="none" stroke={f('cream')} strokeWidth={8} strokeLinecap="round" strokeDasharray="14 11" />
      <Pine x={36} y={158} s={1.1} /><Pine x={66} y={150} s={0.8} /><Pine x={276} y={170} s={1.3} /><Pine x={248} y={150} s={0.8} />
      <path d="M150 156V136H190V156Z" fill={f('crust')} /><path d="M142 138L170 116L198 138Z" fill={f('red')} />
      <path d="M165 156V143H175V156Z" fill={f('cocoa')} />
    </>
  ),
  camino: (
    <>
      {back('amber')}
      <circle cx={150} cy={96} r={44} fill={f('gold')} />
      <path d="M116 112V70L124 48L132 70V86H168V70L176 48L184 70V112Z" fill={f('berry')} />
      <path d="M0 200V122C60 100 118 106 150 110C182 106 240 100 300 122V200Z" fill={f('straw')} />
      <path d="M0 160C40 132 90 120 140 114L104 200H0Z" fill={f('gold')} /><path d="M300 160C260 132 210 120 160 114L196 200H300Z" fill={f('lime')} />
      <path d="M146 112H154L212 200H88Z" fill={f('cream')} />
      <path d="M246 190V130" stroke={f('brown')} strokeWidth={7} strokeLinecap="round" />
      <path d="M214 92H278V138H214Z" fill={f('crock')} stroke={f('white')} strokeWidth={4} strokeLinejoin="round" />
      <path d="M226 115L262 99M226 115L266 107M226 115L267 115M226 115L266 123M226 115L262 131" stroke={f('gold')} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
}

/** A drawn view of a walk, coloured in as far as you have come. */
export function View({ id, share = 1 }: { id: string; share?: number }) {
  const view = views[id] ?? views.camino
  const clip = `seen-${id}`
  return (
    <svg className="view" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {share < 1 && (
        <>
          <g className="unseen">{view}</g>
          <clipPath id={clip}><rect className="seen" width={300} height={200} style={{ transform: `scaleX(${share})` }} /></clipPath>
        </>
      )}
      <g clipPath={share < 1 ? `url(#${clip})` : undefined}>{view}</g>
    </svg>
  )
}
