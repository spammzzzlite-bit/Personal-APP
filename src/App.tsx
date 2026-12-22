import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motion, motionValue, useReducedMotion, useTransform } from 'motion/react'
import { Header } from './Header'
import { Panel } from './Panel'
import { computeLayout, edges } from './layout'
import { panels } from './panels'

const HOVER_SPRING = { type: 'spring', stiffness: 170, damping: 21, mass: 1 } as const
const OPEN_SPRING = { type: 'spring', stiffness: 130, damping: 21, mass: 1 } as const

const fromHash = () => panels.find((p) => `#${p.id}` === window.location.hash)?.id ?? null

/** Measures each name once, in em, with the real font loaded. */
function measureNames(): Record<string, number> {
  const probe = document.createElement('span')
  probe.className = 'name'
  probe.style.fontSize = '100px'
  probe.style.visibility = 'hidden'
  document.body.append(probe)
  const em = Object.fromEntries(
    panels.map((p) => {
      probe.textContent = p.name
      return [p.id, probe.getBoundingClientRect().width / 100]
    }),
  )
  probe.remove()
  return em
}

export function App() {
  const [em, setEm] = useState<Record<string, number> | null>(null)
  const [screen, setScreen] = useState({ W: window.innerWidth, H: window.innerHeight })
  const [active, setActive] = useState<string | null>(fromHash)
  const [open, setOpen] = useState<string | null>(fromHash)
  const reduced = useReducedMotion() ?? false

  const [springs] = useState(() => ({
    edges: [...panels, null].map(() => motionValue(0)),
    opened: motionValue(open ? 1 : 0),
  }))
  const input = useRef<{ mode: 'mouse' | 'keys'; x: number; y: number }>({ mode: 'keys', x: -1, y: -1 })
  // Back fades in only once the panel has reached the corner it sits in.
  const backOpacity = useTransform(springs.opened, [0.75, 1], [0, 1])
  const back = useRef<HTMLButtonElement>(null)
  /** True once this page added a history entry, so Back can simply pop it. */
  const pushed = useRef(false)

  useEffect(() => {
    let live = true
    Promise.all([
      document.fonts.load('800 100px "Bricolage Grotesque Variable"'),
      document.fonts.load('500 16px "Instrument Sans Variable"'),
    ]).finally(() => live && setEm(measureNames()))
    const onResize = () => setScreen({ W: window.innerWidth, H: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => {
      live = false
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const layout = useMemo(() => em && computeLayout(screen.W, screen.H, panels, em), [em, screen])

  // One spring per panel edge. Everything else on the page is derived from these.
  const settled = useRef<unknown>(null)
  const wasOpen = useRef(open)
  useLayoutEffect(() => {
    if (!layout) return
    const jump = reduced || settled.current !== layout
    settled.current = layout
    const spring = open || wasOpen.current ? OPEN_SPRING : HOVER_SPRING
    wasOpen.current = open
    edges(layout, panels, active, open).forEach((x, i) => {
      if (jump) springs.edges[i].jump(x)
      else if (springs.edges[i].get() !== x || springs.edges[i].isAnimating()) animate(springs.edges[i], x, spring)
    })
    if (jump) springs.opened.jump(open ? 1 : 0)
    else animate(springs.opened, open ? 1 : 0, { ...OPEN_SPRING, damping: 24 })
  }, [layout, active, open, reduced, springs])

  const focusPanel = (id: string) => document.querySelector<HTMLElement>(`[data-panel="${id}"]`)?.focus()

  const show = useCallback((id: string) => {
    if (fromHash() === id) return
    window.history.pushState(null, '', `#${id}`)
    pushed.current = true
    setActive(id)
    setOpen(id)
  }, [])

  const close = useCallback(() => {
    if (pushed.current) window.history.back()
    else {
      window.history.replaceState(null, '', window.location.pathname)
      setOpen(null)
    }
  }, [])

  // The browser's own Back and Forward buttons work too.
  useEffect(() => {
    const onPop = () => {
      const id = fromHash()
      if (!id) pushed.current = false
      if (id) setActive(id)
      setOpen(id)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const previous = useRef<string | null>(null)
  useEffect(() => {
    if (!layout) return
    if (open) back.current?.focus({ preventScroll: true })
    else if (previous.current) focusPanel(previous.current)
    previous.current = open
  }, [open, layout])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (open) {
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
        }
        return
      }
      const at = panels.findIndex((p) => p.id === active)
      const last = panels.length - 1
      const next = {
        ArrowRight: at < 0 ? 0 : Math.min(last, at + 1),
        ArrowDown: at < 0 ? 0 : Math.min(last, at + 1),
        ArrowLeft: at < 0 ? last : Math.max(0, at - 1),
        ArrowUp: at < 0 ? last : Math.max(0, at - 1),
        Home: 0,
        End: last,
      }[e.key]
      if (next !== undefined) {
        e.preventDefault()
        input.current.mode = 'keys'
        setActive(panels[next].id)
        focusPanel(panels[next].id)
      } else if (e.key === 'Enter' && active) {
        // Enter opens the panel that is visibly widened, wherever focus happens to be.
        e.preventDefault()
        if (!e.repeat) show(active)
      } else if (e.key === 'Escape') {
        ;(document.activeElement as HTMLElement | null)?.blur()
        setActive(null)
      } else if (e.key === 'Tab') input.current.mode = 'keys'
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, open, close, show])

  const cursor = useCallback(() => (input.current.mode === 'mouse' ? input.current : null), [])
  const onPoint = useCallback(
    (id: string) => {
      if (!fromHash() && input.current.mode === 'mouse') setActive(id)
    },
    [],
  )
  const onFocus = useCallback((id: string) => {
    if (input.current.mode === 'keys') setActive(id)
  }, [])

  if (!layout || !em) return null
  const current = panels.find((p) => p.id === open)

  return (
    <div
      className="app"
      onPointerMoveCapture={(e) => {
        const i = input.current
        // Browsers repeat the last position when the page moves under a still cursor.
        if (e.clientX === i.x && e.clientY === i.y) return
        i.mode = 'mouse'
        i.x = e.clientX
        i.y = e.clientY
      }}
    >
      <main
        onPointerLeave={() => {
          if (!open && input.current.mode === 'mouse') setActive(null)
        }}
      >
        {panels.map((panel, i) => (
          <Panel
            key={panel.id}
            panel={panel}
            index={i}
            layout={layout}
            em={em[panel.id]}
            left={springs.edges[i]}
            right={springs.edges[i + 1]}
            opened={springs.opened}
            cursor={cursor}
            active={active === panel.id}
            open={open === panel.id}
            hidden={open !== null && open !== panel.id}
            reduced={reduced}
            onPoint={onPoint}
            onFocus={onFocus}
            onOpen={show}
          />
        ))}
      </main>
      <Header opened={springs.opened} hidden={open !== null} />
      {current && (
        <motion.button
          ref={back}
          type="button"
          className="back"
          style={{
            color: current.text,
            // Tinted glass, so the label stays readable over light parts of the artwork.
            backgroundColor: `color-mix(in srgb, ${current.color} 84%, transparent)`,
            opacity: backOpacity,
          }}
          onClick={close}
        >
          Back <kbd>Esc</kbd>
        </motion.button>
      )}
    </div>
  )
}
