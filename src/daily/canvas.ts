/** A canvas that draws only while something in it moves. */
export abstract class Moving {
  protected ctx: CanvasRenderingContext2D
  protected w = 0
  protected h = 0
  private dpr = 1
  private frame = 0
  private last = 0
  /** Without motion everything is simply where it belongs. */
  still = false
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
  }
  resize(w: number, h: number, dpr: number) {
    if (w === this.w && h === this.h && dpr === this.dpr) return
    Object.assign(this, { w, h, dpr })
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.wake()
  }
  wake() {
    if (this.frame) return
    this.last = 0
    this.frame = requestAnimationFrame(this.tick)
  }
  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }
  private tick = (now: number) => {
    const dt = this.last ? Math.min(0.034, (now - this.last) / 1000) : 0.016
    this.last = now
    const moving = this.move(dt) && !this.still
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    this.ctx.clearRect(0, 0, this.w, this.h)
    this.draw()
    this.frame = moving ? requestAnimationFrame(this.tick) : 0
  }
  /** Moves everything on. Says whether anything still is on its way. */
  protected abstract move(dt: number): boolean
  protected abstract draw(): void
}
