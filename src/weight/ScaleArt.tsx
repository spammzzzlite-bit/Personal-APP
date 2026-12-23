/** A small scale for the day line and the main page. About 100 from its middle to its edge. */
export const ScaleArt = ({ line = 9 }: { line?: number }) => (
  <g stroke="var(--ink)" strokeWidth={line} strokeLinejoin="round" strokeLinecap="round">
    <path d="M-72 -34H72Q98 -34 101 -8L112 176Q112 206 84 206H-84Q-112 206 -112 176L-101 -8Q-98 -34 -72 -34Z" fill="var(--paper)" />
    <path d="M-62 62A62 62 0 0 1 62 62Z" fill="var(--health-disc)" />
    <path d="M0 58L26 18" fill="none" />
  </g>
)
