'use client'

// the top bar. liquid glass in the apple sense: a glass bar that refracts the page
// scrolling under it, and a selection lens that sits flat on the current tab until you
// press. on press the lens lifts, clears, magnifies what is under it and follows the
// pointer with a spring; it stretches with speed, rubber-bands past the ends, and on
// release drops onto the nearest tab and goes there.
//
// refraction is the old site's lens maths (lib/liquid-glass.ts). it runs as a plain css
// `filter` on a live clone of the page that sits inside the glass, kept aligned with the
// real page on scroll. that is the one route that works in safari and chromium alike:
// safari cannot use an svg filter as a `backdrop-filter`.

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { buildGlassMaps, type GlassMaps } from '@/lib/liquid-glass'
import s from './glass-nav.module.css'

const TABS = [
  { label: 'About', href: '/', external: false },
  { label: 'Memories', href: '/memories', external: false },
  { label: 'Resume', href: '/resume.pdf', external: true },
] as const

// geometry, in css px. every tab is the same width so the lens never changes size
// and its refraction map is built once.
const TAB_W = 82
const TAB_H = 30
const PAD = 3
const BAR_W = PAD * 2 + TAB_W * TABS.length
const BAR_H = TAB_H + PAD * 2
const centre = (i: number) => PAD + TAB_W * i + TAB_W / 2
const X_MIN = centre(0)
const X_MAX = centre(TABS.length - 1)

// feel. springs are (stiffness, damping) on unit mass.
const FOLLOW = [900, 46] as const   // lens x while the pointer is down: tight, no overshoot
const SETTLE = [330, 23] as const   // lens x after release: one small overshoot
const LIFT = [520, 44] as const     // lift 0..1: quick, no bounce
const JELLY = [620, 40] as const    // squash and stretch: follows the lift cleanly, a faint give when the lens stops
const LIFT_SX = 0.24                // how much wider the lifted lens is
const LIFT_SY = 0.72                // how much taller: it bulges well past the bar
const MAGNIFY = 0.10                // how much the lifted lens enlarges what is under it
const STRETCH_PER_PX_S = 1 / 2400   // stretch gained per px/s of lens speed
const STRETCH_MAX = 0.26
const RUBBER = 0.22                 // how far the lens follows past either end

const activeFrom = (path: string) => (path.startsWith('/memories') ? 1 : 0)
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const rubber = (x: number) =>
  x < X_MIN ? X_MIN - (X_MIN - x) * RUBBER : x > X_MAX ? X_MAX + (x - X_MAX) * RUBBER : x

function GlassFilter({ id, maps, blur, specular, saturation }: {
  id: string; maps: GlassMaps; blur: number; specular: number; saturation: number
}) {
  // x, y, width, height on feImage are required: safari only places the map when they are set
  const at = { x: 0, y: 0, width: maps.w, height: maps.h, preserveAspectRatio: 'none' as const }
  return (
    <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="blurred" />
      <feImage href={maps.disp} xlinkHref={maps.disp} {...at} result="disp" />
      <feDisplacementMap in="blurred" in2="disp" scale={maps.scale} xChannelSelector="R" yChannelSelector="G" result="bent" />
      <feColorMatrix in="bent" type="saturate" values={String(saturation)} result="bent_sat" />
      <feImage href={maps.spec} xlinkHref={maps.spec} {...at} result="spec" />
      <feComposite in="bent_sat" in2="spec" operator="in" result="spec_lit" />
      <feComponentTransfer in="spec" result="spec_soft"><feFuncA type="linear" slope={specular} /></feComponentTransfer>
      <feBlend in="spec_lit" in2="bent" mode="normal" result="lit" />
      <feBlend in="spec_soft" in2="lit" mode="normal" />
    </filter>
  )
}

export function GlassNav() {
  const pathname = usePathname()
  const active = activeFrom(pathname)
  const activeRef = useRef(active)

  const barRef = useRef<HTMLElement>(null)
  const barPageRef = useRef<HTMLDivElement>(null)
  const lensRef = useRef<HTMLDivElement>(null)
  const lensRefractRef = useRef<HTMLDivElement>(null)
  const lensFillRef = useRef<HTMLDivElement>(null)
  const spaceRef = useRef<HTMLDivElement>(null)
  const lensPageRef = useRef<HTMLDivElement>(null)
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([])

  const [maps, setMaps] = useState<{ bar: GlassMaps; lens: GlassMaps } | null>(null)

  // spring state lives outside react: it changes every frame and must not re-render
  const st = useRef({
    x: centre(active), vx: 0, tx: centre(active),
    lift: 0, vl: 0, tl: 0,
    sx: 1, vsx: 0, sy: 1, vsy: 0,
    drag: false, pid: -1, raf: 0, last: 0, still: false,
  })
  // the lens's first position is rendered by the server; after that only the spring writes it
  const [lensInit] = useState(() => ({ transform: `translate3d(${centre(active) - TAB_W / 2}px,0,0)` }))

  const apply = useCallback(() => {
    const p = st.current
    const lens = lensRef.current, space = spaceRef.current
    if (!lens || !space) return
    const l = clamp01(p.lift)
    lens.style.transform = `translate3d(${p.x - TAB_W / 2}px,0,0) scale(${p.sx},${p.sy})`
    lens.style.setProperty('--lift', String(l))
    // the clone inside the lens is laid out in the bar's own coordinates. undo the lens's
    // squash so the glass deforms but its contents do not, then enlarge a little about the centre.
    const m = 1 + MAGNIFY * l
    space.style.transform =
      `translate(${TAB_W / 2}px,${TAB_H / 2}px) scale(${m / p.sx},${m / p.sy}) translate(${-p.x}px,${-BAR_H / 2}px)`
    if (lensRefractRef.current) lensRefractRef.current.style.opacity = String(clamp01(l * 1.5))
    if (lensFillRef.current) lensFillRef.current.style.opacity = String(1 - l)
    linkRefs.current.forEach((a, i) => {
      if (a) a.style.opacity = String(0.5 + 0.5 * clamp01(1 - Math.abs(p.x - centre(i)) / TAB_W))
    })
  }, [])

  // one frame of the springs. kept in a ref so the frame can schedule the next one
  const frame = useRef<(now: number) => void>(() => {})
  useEffect(() => { frame.current = (now: number) => {
    const p = st.current
    p.raf = 0
    if (p.still) {
      p.x = p.tx; p.vx = 0; p.lift = p.tl; p.vl = 0; p.sx = 1 + LIFT_SX * p.tl; p.sy = 1 + LIFT_SY * p.tl
      apply()
      return
    }
    const dt = Math.min((now - (p.last || now)) / 1000, 1 / 30) || 1 / 60
    p.last = now
    const [kx, cx] = p.drag ? FOLLOW : SETTLE
    // two half steps keep the stiff springs stable at 60hz
    for (let i = 0; i < 2; i++) {
      const h = dt / 2
      p.vx += (-kx * (p.x - p.tx) - cx * p.vx) * h; p.x += p.vx * h
      p.vl += (-LIFT[0] * (p.lift - p.tl) - LIFT[1] * p.vl) * h; p.lift += p.vl * h
      const stretch = Math.min(Math.abs(p.vx) * STRETCH_PER_PX_S, STRETCH_MAX)
      const tsx = (1 + LIFT_SX * p.lift) * (1 + stretch)
      const tsy = (1 + LIFT_SY * p.lift) * (1 - stretch * 0.5)
      p.vsx += (-JELLY[0] * (p.sx - tsx) - JELLY[1] * p.vsx) * h; p.sx += p.vsx * h
      p.vsy += (-JELLY[0] * (p.sy - tsy) - JELLY[1] * p.vsy) * h; p.sy += p.vsy * h
    }
    apply()
    const resting =
      !p.drag &&
      Math.abs(p.x - p.tx) < 0.05 && Math.abs(p.vx) < 2 &&
      Math.abs(p.lift - p.tl) < 0.002 && Math.abs(p.vl) < 0.02 &&
      Math.abs(p.vsx) < 0.01 && Math.abs(p.vsy) < 0.01 &&
      Math.abs(p.sx - (1 + LIFT_SX * p.tl)) < 0.002 && Math.abs(p.sy - (1 + LIFT_SY * p.tl)) < 0.002
    if (resting) {
      p.x = p.tx; p.vx = 0; p.lift = p.tl; p.vl = 0; p.sx = 1 + LIFT_SX * p.tl; p.sy = 1 + LIFT_SY * p.tl
      p.vsx = 0; p.vsy = 0; p.last = 0
      apply()
      return
    }
    p.raf = requestAnimationFrame(t => frame.current(t))
  } }, [apply])

  const kick = useCallback(() => {
    const p = st.current
    if (!p.raf) { p.last = 0; p.raf = requestAnimationFrame(t => frame.current(t)) }
  }, [])

  // build the two refraction maps once, and honour reduced motion
  useEffect(() => {
    const bar = buildGlassMaps(BAR_W, BAR_H, { radius: BAR_H / 2, bezel: 14, thickness: 60, ior: 3 })
    // the lens is thinner glass than the bar: it should bend what is near its rim, not fold the label back on itself
    const lens = buildGlassMaps(TAB_W, TAB_H, { radius: TAB_H / 2, bezel: 11, thickness: 15, ior: 1.6 })
    if (bar && lens) setMaps({ bar, lens })
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => { st.current.still = mq.matches }
    on()
    mq.addEventListener('change', on)
    apply()
    const p = st.current
    return () => { mq.removeEventListener('change', on); if (p.raf) cancelAnimationFrame(p.raf); p.raf = 0 }
  }, [apply])

  // follow the route
  useEffect(() => {
    activeRef.current = active
    const p = st.current
    if (!p.drag) { p.tx = centre(active); kick() }
  }, [active, kick])

  // the clone. everything inside [data-glass-source] is copied into the bar and into the
  // lens, and moved with the page on scroll so each piece of glass shows exactly what is behind it.
  useEffect(() => {
    const src = document.querySelector<HTMLElement>('[data-glass-source]')
    const bar = barRef.current
    const holders = [barPageRef.current, lensPageRef.current].filter(Boolean) as HTMLDivElement[]
    if (!src || !bar || holders.length < 2) return

    const geo = { left: 0, top: 0 }
    const sync = () => {
      // a 2d translate on purpose: a 3d one gives the clone its own compositing layer, and safari
      // then draws it past the svg filter instead of through it
      const t = `translate(${-geo.left}px,${-geo.top - window.scrollY}px)`
      for (const h of holders) h.style.transform = t
    }
    const measure = () => {
      const r = bar.getBoundingClientRect()
      geo.left = r.left; geo.top = r.top
      const w = `${document.documentElement.clientWidth}px`
      for (const h of holders) h.style.width = w
      sync()
    }
    let raf = 0
    const rebuild = () => {
      raf = 0
      const live = src.querySelectorAll('img')
      for (const h of holders) {
        const copy = src.cloneNode(true) as HTMLElement
        copy.removeAttribute('data-glass-source')
        copy.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'))
        // a copied image only loads once the real one has, so the clone never fetches ahead of the page
        copy.querySelectorAll('img').forEach((img, i) => { if (live[i]?.complete) img.loading = 'eager' })
        h.replaceChildren(copy)
      }
      measure()
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(rebuild) }

    rebuild()
    const mo = new MutationObserver(schedule)
    mo.observe(src, { childList: true, subtree: true, characterData: true, attributes: true })
    src.addEventListener('load', schedule, true)
    const ro = new ResizeObserver(measure)
    ro.observe(document.documentElement)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', sync, { passive: true })
    return () => {
      mo.disconnect(); ro.disconnect()
      src.removeEventListener('load', schedule, true)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', sync)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [pathname])

  // pointer: press lifts, drag follows, release drops and goes
  const localX = (e: React.PointerEvent) => e.clientX - (barRef.current?.getBoundingClientRect().left ?? 0)

  const onDown = (e: React.PointerEvent<HTMLElement>) => {
    // modified and non-primary clicks stay ordinary link clicks (open in new tab and so on)
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const p = st.current
    // capture keeps the drag alive when the pointer leaves the bar. it can refuse (a pointer that is
    // already gone); the drag still works while the pointer stays over the bar.
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
    p.drag = true; p.pid = e.pointerId
    p.tl = 1; p.tx = rubber(localX(e))
    kick()
  }
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const p = st.current
    if (!p.drag || e.pointerId !== p.pid) return
    p.tx = rubber(localX(e))
    kick()
  }
  const onUp = (e: React.PointerEvent<HTMLElement>) => {
    const p = st.current
    if (!p.drag || e.pointerId !== p.pid) return
    p.drag = false; p.tl = 0
    const i = Math.max(0, Math.min(TABS.length - 1, Math.round((localX(e) - X_MIN) / TAB_W)))
    p.tx = centre(i)
    kick()
    const link = linkRefs.current[i]
    if (TABS[i].external) {
      // the resume opens in a new tab, so the lens visits it and comes back
      link?.click()
      window.setTimeout(() => { if (!st.current.drag) { st.current.tx = centre(activeRef.current); kick() } }, 450)
    } else if (i !== activeRef.current) {
      link?.click()
    }
  }
  const onCancel = () => {
    const p = st.current
    if (!p.drag) return
    p.drag = false; p.tl = 0; p.tx = centre(activeRef.current)
    kick()
  }
  // a real pointer click was already handled on pointer up. keyboard and the synthetic click above go through.
  const onLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const modified = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
    if (e.nativeEvent.isTrusted && e.detail > 0 && e.button === 0 && !modified) e.preventDefault()
  }

  const barFilter = maps ? { filter: 'url(#lg-bar)' } : undefined
  const lensFilter = maps ? { filter: 'url(#lg-lens)' } : undefined

  return (
    <header className={s.wrap}>
      <svg aria-hidden="true" width="0" height="0" className={s.defs}>
        <defs>
          {maps && <GlassFilter id="lg-bar" maps={maps.bar} blur={4} specular={0.5} saturation={4} />}
          {maps && <GlassFilter id="lg-lens" maps={maps.lens} blur={0} specular={0.75} saturation={4} />}
        </defs>
      </svg>

      <nav
        ref={barRef}
        aria-label="Primary"
        className={s.bar}
        style={{ width: BAR_W, height: BAR_H, '--tab-w': `${TAB_W}px`, '--tab-h': `${TAB_H}px`, '--pad': `${PAD}px` } as React.CSSProperties}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
      >
        {/* the bar's glass: the page clone, bent */}
        <div className={s.refract} style={barFilter} aria-hidden="true" inert>
          <div ref={barPageRef} className={s.mirror} />
        </div>
        <div className={s.sheen} aria-hidden="true" />

        <ul className={s.tabs}>
          {TABS.map((t, i) => (
            <li key={t.href} style={{ width: TAB_W, height: TAB_H }}>
              {t.external ? (
                <a
                  ref={el => { linkRefs.current[i] = el }}
                  className={s.tab} href={t.href} target="_blank" rel="noopener"
                  draggable={false} onClick={onLinkClick}
                >{t.label}</a>
              ) : (
                <Link
                  ref={el => { linkRefs.current[i] = el }}
                  className={s.tab} href={t.href}
                  aria-current={i === active ? 'page' : undefined}
                  draggable={false} onClick={onLinkClick}
                >{t.label}</Link>
              )}
            </li>
          ))}
        </ul>

        {/* the lens. flat fill at rest; when lifted, its own bent copy of the page, the bar and the labels */}
        <div ref={lensRef} className={s.lens} style={lensInit} aria-hidden="true">
          <div ref={lensRefractRef} className={s.lensRefract} style={lensFilter} inert>
            <div ref={spaceRef} className={s.space} style={{ width: BAR_W, height: BAR_H }}>
              <div className={s.spacePage}><div ref={lensPageRef} className={s.mirror} /></div>
              <div className={s.spaceTint} />
              <div className={s.spaceLabels}>
                {TABS.map(t => <span key={t.href} style={{ width: TAB_W, height: TAB_H }}>{t.label}</span>)}
              </div>
            </div>
          </div>
          <div ref={lensFillRef} className={s.lensFill} />
          <div className={s.lensRim} />
        </div>
      </nav>
    </header>
  )
}
