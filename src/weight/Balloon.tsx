const shape = 'M-22 124C-32 106 -72 88 -89 46A100 100 0 1 1 89 46C72 88 32 106 22 124Z'
/** One edge of a panel of cloth, from the crown to the mouth. `k` is how far out it bulges. */
const seam = (k: number) => `C${131 * k} -100 ${133 * k} 44 ${22 * k} 124`
const panel = (a: number, b: number) => `M0 -100${seam(a)}L${22 * b} 124C${133 * b} 44 ${131 * b} -100 0 -100Z`

/** The cloth of a balloon, 100 from its middle to its edge. */
export const Cloth = ({ line = 5 }: { line?: number }) => (
  <>
    <path d={shape} fill="var(--health-disc)" />
    <path d={panel(0.76, 0.3)} fill="var(--c3)" />
    <path d={panel(-0.76, -0.3)} fill="var(--c3)" />
    <path d="M-22 124H22L18 137H-18Z" fill="var(--ink)" />
    <path d={shape} fill="none" stroke="var(--ink)" strokeWidth={line} strokeLinejoin="round" />
  </>
)

/** The sun, dressed as a balloon. */
export const Envelope = () => (
  <svg className="envelope" viewBox="-100 -100 200 200" aria-hidden="true">
    <Cloth />
  </svg>
)

/** A small one with its basket, for the day line and the main page. 100 from its middle to its edge. */
export const Balloon = ({ line = 9 }: { line?: number }) => (
  <g>
    <path d="M-20 130L-24 176M20 130L24 176" stroke="var(--ink)" strokeWidth={line * 0.8} />
    <Cloth line={line} />
    <path d="M-30 172H30L24 212Q23 218 17 218H-17Q-23 218 -24 212Z" fill="var(--food-crust)" stroke="var(--ink)" strokeWidth={line} strokeLinejoin="round" />
  </g>
)
