'use client'

// the top bar. liquid glass in the apple sense: a glass bar that refracts the page
// scrolling under it, and a selection lens that sits flat on the current tab until you
// press. on press the lens lifts, clears, magnifies what is under it and follows the
// pointer with a spring; it stretches with speed, rubber-bands past the ends, and on
// release drops onto the nearest tab and goes there.
//
// refraction is the old site's lens maths (lib/liquid-glass.ts), run one of two ways:
//
//   native  chromium. the svg filter is a `backdrop-filter`, so the glass bends the real pixels
//           behind it. the compositor does it; nothing to keep in sync.
//   clone   safari and firefox, which cannot use an svg filter as a backdrop. the same filter
//           runs as a plain css `filter` on a live clone of the page that sits inside the glass
//           and is moved with the real page on scroll.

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
const TAB_W = 90
const TAB_H = 33
const PAD = 3.5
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
// the lifted lens is a true pill of this size: it grows by the same margin on every side,
// so its ends stay round and the rim is the same thickness all the way round.
const LENS_W = TAB_W + 28
const LENS_H = TAB_H + 24
const LIFT_SX = LENS_W / TAB_W - 1
const LIFT_SY = LENS_H / TAB_H - 1
const SELECT_SHRINK = 0.2            // the selection capsule under the lens pulls in by this much when the lens is held
const MAGNIFY = 0.06                // how much the lifted lens enlarges what is under it
const STRETCH_PER_PX_S = 1 / 2400   // stretch gained per px/s of lens speed
const STRETCH_MAX = 0.26
const RUBBER = 0.22                 // how far the lens follows past either end

type Mode = 'native' | 'clone'
// there is no reliable feature test for "svg filter as backdrop-filter", so this names the one engine
// that has it. every browser on ios is webkit, whatever it calls itself.
function detectMode(): Mode {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod|CriOS|FxiOS|EdgiOS/.test(ua)
  return !ios && /Chrom(e|ium)\//.test(ua) ? 'native' : 'clone'
}

const activeFrom = (path: string) => (path.startsWith('/memories') ? 1 : 0)
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const rubber = (x: number) =>
  x < X_MIN ? X_MIN - (X_MIN - x) * RUBBER : x > X_MAX ? X_MAX + (x - X_MAX) * RUBBER : x

function GlassFilter({ id, maps, blur, specular, saturation, fringe = 0 }: {
  id: string; maps: GlassMaps; blur: number; specular: number; saturation: number
  /** colour fringing at the rim: red, green and blue are bent by slightly different amounts, like real glass */
  fringe?: number
}) {
  // colour matrices that keep one channel and the alpha
  const only = (c: 0 | 1 | 2) => ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'][c]
  // x, y, width, height on feImage are required: safari only places the map when they are set
  const at = { x: 0, y: 0, width: maps.w, height: maps.h, preserveAspectRatio: 'none' as const }
  return (
    <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="blurred" />
      <feImage href={maps.disp} xlinkHref={maps.disp} {...at} result="disp" />
      {fringe > 0 ? (
        <>
          <feDisplacementMap in="blurred" in2="disp" scale={maps.scale * (1 - fringe)} xChannelSelector="R" yChannelSelector="G" result="bent_r" />
          <feColorMatrix in="bent_r" type="matrix" values={only(0)} result="only_r" />
          <feDisplacementMap in="blurred" in2="disp" scale={maps.scale} xChannelSelector="R" yChannelSelector="G" result="bent_g" />
          <feColorMatrix in="bent_g" type="matrix" values={only(1)} result="only_g" />
          <feDisplacementMap in="blurred" in2="disp" scale={maps.scale * (1 + fringe)} xChannelSelector="R" yChannelSelector="G" result="bent_b" />
          <feColorMatrix in="bent_b" type="matrix" values={only(2)} result="only_b" />
          <feBlend in="only_r" in2="only_g" mode="screen" result="rg" />
          <feBlend in="rg" in2="only_b" mode="screen" result="bent" />
        </>
      ) : (
        <feDisplacementMap in="blurred" in2="disp" scale={maps.scale} xChannelSelector="R" yChannelSelector="G" result="bent" />
      )}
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
  const selRef = useRef<HTMLDivElement>(null)
  const spaceSelRef = useRef<HTMLDivElement>(null)
  const spaceRef = useRef<HTMLDivElement>(null)
  const lensPageRef = useRef<HTMLDivElement>(null)
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([])

  const [maps, setMaps] = useState<{ bar: GlassMaps; lens: GlassMaps } | null>(null)
  const [mode, setMode] = useState<Mode | null>(null)
  const modeRef = useRef<Mode | null>(null)
  const lensMapSize = useRef('')

  // spring state lives outside react: it changes every frame and must not re-render
  const st = useRef({
    x: centre(active), vx: 0, tx: centre(active),
    lift: 0, vl: 0, tl: 0,
    sx: 1, vsx: 0, sy: 1, vsy: 0,
    drag: false, pid: -1, raf: 0, last: 0, still: false,
  })
  // the lens's first position is rendered by the server; after that only the spring writes it
  const [lensInit] = useState(() => ({
    width: TAB_W, height: TAB_H,
    transform: `translate3d(${centre(active) - TAB_W / 2}px,${PAD}px,0)`,
  }))

  const apply = useCallback(() => {
    const p = st.current
    const lens = lensRef.current, space = spaceRef.current
    if (!lens) return
    const l = clamp01(p.lift)
    // the lens changes its real width and height, never a scale: a scaled pill has squashed ends
    const w = TAB_W * p.sx, h = TAB_H * p.sy
    lens.style.width = `${w}px`
    lens.style.height = `${h}px`
    lens.style.transform = `translate3d(${p.x - w / 2}px,${BAR_H / 2 - h / 2}px,0)`
    lens.style.setProperty('--lift', String(l))
    // the refracting layer is always laid out at the full lifted size, which is the size its map was
    // built for, and fitted to the lens. fully lifted the fit is exact. its contents are laid out in the
    // bar's own coordinates, un-fitted so they keep their shape, then enlarged a little about the centre.
    const refract = lensRefractRef.current
    if (modeRef.current === 'native') {
      // a backdrop cannot be scaled without blanking it, so the refracting layer takes the lens's real
      // size and the map inside the filter is stretched to match. fully lifted the fit is exact.
      if (refract) {
        refract.style.width = `${w}px`
        refract.style.height = `${h}px`
        refract.style.opacity = String(clamp01(l * 1.5))
      }
      const size = `${w.toFixed(1)}x${h.toFixed(1)}`
      if (size !== lensMapSize.current) {
        lensMapSize.current = size
        document.querySelectorAll('#lg-lens feImage').forEach(img => {
          img.setAttribute('width', w.toFixed(1)); img.setAttribute('height', h.toFixed(1))
        })
      }
    } else if (space) {
      const fx = w / LENS_W, fy = h / LENS_H
      const m = 1 + MAGNIFY * l
      space.style.transform =
        `translate(${LENS_W / 2}px,${LENS_H / 2}px) scale(${m / fx},${m / fy}) translate(${-p.x}px,${-BAR_H / 2}px)`
      if (refract) {
        refract.style.transform = `scale(${fx},${fy})`
        refract.style.opacity = String(clamp01(l * 1.5))
      }
    }
    // the selection capsule is part of the bar, not of the lens. it rides under the lens and pulls in as
    // the lens lifts, so through the glass you see a smaller capsule inside a larger lens. the clone mode
    // keeps a second copy inside the lens for its filter to bend.
    const sel = `translate3d(${p.x - TAB_W / 2}px,${PAD}px,0) scale(${1 - SELECT_SHRINK * l})`
    if (selRef.current) selRef.current.style.transform = sel
    if (spaceSelRef.current) spaceSelRef.current.style.transform = sel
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
    const bar = buildGlassMaps(BAR_W, BAR_H, { radius: BAR_H / 2, bezel: 15, thickness: 65, ior: 3 })
    // the lens is thinner glass than the bar: it should bend what is near its rim, not fold the label back on itself
    const lens = buildGlassMaps(LENS_W, LENS_H, { radius: LENS_H / 2, bezel: 16, thickness: 28, ior: 1.7, rim: 0.7 })
    if (bar && lens) setMaps({ bar, lens })
    const m = detectMode()
    modeRef.current = m
    setMode(m)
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
    if (mode !== 'clone') return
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
  }, [pathname, mode])

  // re-apply once the mode is known: the two modes lay the lens out differently
  useEffect(() => { if (mode) apply() }, [mode, apply])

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

  const native = mode === 'native'
  const glass = (id: string): React.CSSProperties | undefined =>
    !maps || !mode ? undefined
      : native ? { backdropFilter: `url(#${id})`, WebkitBackdropFilter: `url(#${id})` }
      : { filter: `url(#${id})` }
  const barFilter = glass('lg-bar')
  const lensFilter = glass('lg-lens')

  return (
    <header className={s.wrap}>
      <svg aria-hidden="true" width="0" height="0" className={s.defs}>
        <defs>
          {maps && <GlassFilter id="lg-bar" maps={maps.bar} blur={4} specular={0.5} saturation={4} />}
          {maps && <GlassFilter id="lg-lens" maps={maps.lens} blur={0} specular={0.32} saturation={2} fringe={0.06} />}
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
        <div className={`${s.refract} ${native ? s.native : ''}`} style={barFilter} aria-hidden="true" inert>
          {!native && <div ref={barPageRef} className={s.mirror} />}
        </div>
        <div className={s.sheen} aria-hidden="true" />
        <div ref={selRef} className={s.sel} style={{ width: TAB_W, height: TAB_H, transform: lensInit.transform }} aria-hidden="true" />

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

        {/* the lens. invisible at rest, where the selection capsule alone marks the tab; when lifted, its own bent copy of the page, the bar and the labels */}
        <div ref={lensRef} className={s.lens} style={lensInit} aria-hidden="true">
          <div ref={lensRefractRef} className={`${s.lensRefract} ${native ? s.native : ''}`} style={{ width: LENS_W, height: LENS_H, ...lensFilter }} inert>
            {!native && <div ref={spaceRef} className={s.space} style={{ width: BAR_W, height: BAR_H }}>
              <div className={s.spacePage}><div ref={lensPageRef} className={s.mirror} /></div>
              <div className={s.spaceTint} />
              <div ref={spaceSelRef} className={s.sel} style={{ width: TAB_W, height: TAB_H }} />
              <div className={s.spaceLabels}>
                {TABS.map(t => <span key={t.href} style={{ width: TAB_W, height: TAB_H }}>{t.label}</span>)}
              </div>
            </div>}
          </div>
          <div className={s.lensRim} />
        </div>
      </nav>
    </header>
  )
}
