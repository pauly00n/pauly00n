'use client'

// the top bar. liquid glass in the apple sense: a glass bar that refracts the page
// scrolling under it, and a selection lens that sits flat on the current tab until you
// press. on press the lens lifts, clears, magnifies what is under it and follows the
// pointer with a spring; it stretches with speed, stops at the end tabs (pull further and the
// whole bar gives a few pixels), and on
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
import { buildGlassMaps, buildRampMap, type GlassMaps } from '@/lib/liquid-glass'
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
const FOLLOW = [900, 52] as const   // lens x while the pointer is down: tight, barely any overshoot
const SETTLE = [330, 26] as const   // lens x after release: a faint overshoot
const LIFT = [520, 44] as const     // lift 0..1: quick, no bounce
const JELLY = [620, 40] as const    // squash and stretch: follows the lift cleanly, a faint give when the lens stops
// the lifted lens is a true pill of this size: it grows by the same margin on every side,
// so its ends stay round and the rim is the same thickness all the way round.
const LENS_W = TAB_W + 21
const LENS_H = TAB_H + 21
const LIFT_SX = LENS_W / TAB_W - 1
const LIFT_SY = LENS_H / TAB_H - 1
const SHRINK = 0.15                 // seen through the held lens, the bar and the page under it are this much smaller
// native mode only: the refracting layer reaches this far past the lens on every side, so that
// shrinking the backdrop has real pixels to pull in from outside the lens
const MARGIN = 26
const STRETCH_PER_PX_S = 1 / 2400   // stretch gained per px/s of lens speed
const STRETCH_MAX = 0.26
// the lens never leaves the row of tabs. pulling past an end tugs the whole bar instead, by this share
// of the overshoot and never more than TUG_MAX px
const TUG = 0.045
const TUG_MAX = 5
const TUG_SPRING = [520, 34] as const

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
const hold = (x: number) => (x < X_MIN ? X_MIN : x > X_MAX ? X_MAX : x)
// overshoot is measured from the bar's own edge, so nothing tugs while the pointer is still on the bar
const tugFor = (x: number) => {
  const over = x < 0 ? x : x > BAR_W ? x - BAR_W : 0
  return Math.sign(over) * Math.min(Math.abs(over) * TUG, TUG_MAX)
}

function GlassFilter({ id, maps, blur, specular, saturation, fringe = 0, ramp, margin = 0 }: {
  id: string; maps: GlassMaps; blur: number; specular: number; saturation: number
  /** native lens only: a ramp map. when given, the backdrop is first shrunk about its centre (scale set per frame) */
  ramp?: string
  /** native lens only: the filtered element is this much larger than the glass on every side */
  margin?: number
  /** colour fringing at the rim: red, green and blue are bent by slightly different amounts, like real glass */
  fringe?: number
}) {
  // colour matrices that keep one channel and the alpha
  const only = (c: 0 | 1 | 2) => ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'][c]
  // x, y, width, height on feImage are required: safari only places the map when they are set
  const at = { x: margin, y: margin, width: maps.w, height: maps.h, preserveAspectRatio: 'none' as const, 'data-map': 'rim' }
  const source = ramp ? 'shrunk' : 'SourceGraphic'
  return (
    <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      {ramp && (
        <>
          <feImage href={ramp} xlinkHref={ramp} x={0} y={0} width={maps.w + margin * 2} height={maps.h + margin * 2} preserveAspectRatio="none" data-map="ramp" result="ramp" />
          <feDisplacementMap in="SourceGraphic" in2="ramp" scale={0} xChannelSelector="R" yChannelSelector="G" data-map="shrink" result="shrunk" />
        </>
      )}
      <feGaussianBlur in={source} stdDeviation={blur} result="blurred" />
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
  const lensFillRef = useRef<HTMLDivElement>(null)
  const lensLabelsRef = useRef<HTMLDivElement>(null)
  const spaceRef = useRef<HTMLDivElement>(null)
  const lensPageRef = useRef<HTMLDivElement>(null)
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([])

  const [maps, setMaps] = useState<{ bar: GlassMaps; lens: GlassMaps; ramp: string } | null>(null)
  const [mode, setMode] = useState<Mode | null>(null)
  const modeRef = useRef<Mode | null>(null)
  const lensMapSize = useRef('')
  // clone mode re-aligns its page copies when the bar is tugged; set by the clone effect
  const tugSync = useRef<() => void>(() => {})

  // spring state lives outside react: it changes every frame and must not re-render
  const st = useRef({
    x: centre(active), vx: 0, tx: centre(active),
    lift: 0, vl: 0, tl: 0,
    sx: 1, vsx: 0, sy: 1, vsy: 0,
    tug: 0, vt: 0, tt: 0,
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
    // the tug moves the bar with `left`, not a transform: a transform on the bar would blank the native backdrop
    if (barRef.current) barRef.current.style.left = `${p.tug.toFixed(2)}px`
    tugSync.current()
    // the lens changes its real width and height, never a scale: a scaled pill has squashed ends
    const w = TAB_W * p.sx, h = TAB_H * p.sy
    lens.style.width = `${w}px`
    lens.style.height = `${h}px`
    lens.style.transform = `translate3d(${p.x - w / 2}px,${BAR_H / 2 - h / 2}px,0)`
    lens.style.setProperty('--lift', String(l))
    const refract = lensRefractRef.current
    const fade = String(clamp01(l * 1.5))
    // through the held lens everything under it looks smaller by SHRINK: the bar pulls in from the lens's
    // edge and its rounded end shows inside the glass.
    if (modeRef.current === 'native') {
      // a backdrop cannot be scaled, so the filter does the shrinking: it first displaces the backdrop
      // by a ramp map, then bends the rim. the refracting layer is larger than the lens by MARGIN so the
      // shrink has real pixels to pull in, and the lens clips it. the maps are stretched to the lens's
      // real size each frame; fully lifted the fit is exact.
      const key = `${w.toFixed(1)}x${h.toFixed(1)}@${l.toFixed(3)}`
      if (key !== lensMapSize.current) {
        lensMapSize.current = key
        const W = w + MARGIN * 2, H = h + MARGIN * 2
        if (refract) { refract.style.width = `${W}px`; refract.style.height = `${H}px` }
        const f = document.getElementById('lg-lens')
        f?.querySelectorAll('[data-map=rim]').forEach(n => { n.setAttribute('width', w.toFixed(1)); n.setAttribute('height', h.toFixed(1)) })
        f?.querySelectorAll('[data-map=ramp]').forEach(n => { n.setAttribute('width', W.toFixed(1)); n.setAttribute('height', H.toFixed(1)) })
        // sampling from (1 / (1 - k) - 1) of the offset further out shrinks the picture to (1 - k)
        f?.querySelectorAll('[data-map=shrink]').forEach(n => n.setAttribute('scale', ((1 / (1 - SHRINK * l) - 1) * W).toFixed(2)))
      }
      if (refract) refract.style.opacity = fade
    } else if (space) {
      // the clone is real dom, so it is simply scaled. the refracting layer is laid out at the full lifted
      // size, which its map was built for, and fitted to the lens; its contents are in the bar's own
      // coordinates, un-fitted so they keep their shape, then shrunk about the lens's centre.
      const fx = w / LENS_W, fy = h / LENS_H
      const m = 1 - SHRINK * l
      space.style.transform =
        `translate(${LENS_W / 2}px,${LENS_H / 2}px) scale(${m / fx},${m / fy}) translate(${-p.x}px,${-BAR_H / 2}px)`
      if (refract) { refract.style.transform = `scale(${fx},${fy})`; refract.style.opacity = fade }
    }
    // the lens is the selection. at rest it is a flat fill on the current tab; lifted, the fill is gone.
    if (lensFillRef.current) lensFillRef.current.style.opacity = String(1 - l)
    // labels are not shrunk. the lens carries its own crisp copy, lined up with the real ones, and the
    // real label under a lifted lens steps back so the two never show at once at different sizes.
    if (lensLabelsRef.current) {
      lensLabelsRef.current.style.transform = `translate(${w / 2 - p.x}px,${h / 2 - BAR_H / 2}px)`
      lensLabelsRef.current.style.opacity = String(l)
    }
    linkRefs.current.forEach((a, i) => {
      if (!a) return
      const near = clamp01(1 - Math.abs(p.x - centre(i)) / TAB_W)
      a.style.opacity = String((0.5 + 0.5 * near) * (1 - l * clamp01(near * 1.6)))
    })
  }, [])

  // one frame of the springs. kept in a ref so the frame can schedule the next one
  const frame = useRef<(now: number) => void>(() => {})
  useEffect(() => { frame.current = (now: number) => {
    const p = st.current
    p.raf = 0
    if (p.still) {
      p.x = p.tx; p.vx = 0; p.lift = p.tl; p.vl = 0; p.tug = p.tt; p.vt = 0; p.sx = 1 + LIFT_SX * p.tl; p.sy = 1 + LIFT_SY * p.tl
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
      p.vt += (-TUG_SPRING[0] * (p.tug - p.tt) - TUG_SPRING[1] * p.vt) * h; p.tug += p.vt * h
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
      Math.abs(p.tug - p.tt) < 0.02 && Math.abs(p.vt) < 0.5 &&
      Math.abs(p.sx - (1 + LIFT_SX * p.tl)) < 0.002 && Math.abs(p.sy - (1 + LIFT_SY * p.tl)) < 0.002
    if (resting) {
      p.x = p.tx; p.vx = 0; p.lift = p.tl; p.vl = 0; p.tug = p.tt; p.vt = 0; p.sx = 1 + LIFT_SX * p.tl; p.sy = 1 + LIFT_SY * p.tl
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
    const bar = buildGlassMaps(BAR_W, BAR_H, { radius: BAR_H / 2, bezel: 15, thickness: 65, ior: 3, res: 2 })
    // the lens is thinner glass than the bar: it should bend what is near its rim, not fold the label back on itself
    const lens = buildGlassMaps(LENS_W, LENS_H, { radius: LENS_H / 2, bezel: 15, thickness: 26, ior: 1.7, rim: 0.7, res: 2, maxBend: 16 })
    if (bar && lens) setMaps({ bar, lens, ramp: buildRampMap(LENS_W + MARGIN * 2, LENS_H + MARGIN * 2) })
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
      const t = `translate(${-geo.left - st.current.tug}px,${-geo.top - window.scrollY}px)`
      for (const h of holders) h.style.transform = t
    }
    const measure = () => {
      const r = bar.getBoundingClientRect()
      geo.left = r.left - st.current.tug; geo.top = r.top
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
    tugSync.current = sync
    const mo = new MutationObserver(schedule)
    mo.observe(src, { childList: true, subtree: true, characterData: true, attributes: true })
    src.addEventListener('load', schedule, true)
    const ro = new ResizeObserver(measure)
    ro.observe(document.documentElement)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', sync, { passive: true })
    return () => {
      tugSync.current = () => {}
      mo.disconnect(); ro.disconnect()
      src.removeEventListener('load', schedule, true)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', sync)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [pathname, mode])

  // re-apply once the mode is known: the two modes lay the lens out differently
  useEffect(() => { if (mode && maps) { lensMapSize.current = ''; apply() } }, [mode, maps, apply])

  // pointer: press lifts, drag follows, release drops and goes
  // measured from where the bar rests, not from where a tug has moved it
  const localX = (e: React.PointerEvent) => e.clientX - ((barRef.current?.getBoundingClientRect().left ?? 0) - st.current.tug)

  const onDown = (e: React.PointerEvent<HTMLElement>) => {
    // modified and non-primary clicks stay ordinary link clicks (open in new tab and so on)
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const p = st.current
    // capture keeps the drag alive when the pointer leaves the bar. it can refuse (a pointer that is
    // already gone); the drag still works while the pointer stays over the bar.
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
    p.drag = true; p.pid = e.pointerId
    const x = localX(e)
    p.tl = 1; p.tx = hold(x); p.tt = tugFor(x)
    kick()
  }
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const p = st.current
    if (!p.drag || e.pointerId !== p.pid) return
    const x = localX(e)
    p.tx = hold(x); p.tt = tugFor(x)
    kick()
  }
  const onUp = (e: React.PointerEvent<HTMLElement>) => {
    const p = st.current
    if (!p.drag || e.pointerId !== p.pid) return
    p.drag = false; p.tl = 0; p.tt = 0
    const i = Math.max(0, Math.min(TABS.length - 1, Math.round((localX(e) - X_MIN) / TAB_W)))
    p.tx = centre(i)
    kick()
    const link = linkRefs.current[i]
    if (TABS[i].external) {
      // the resume opens in a new tab, so the lens visits it and comes back. the page left behind stops
      // animating while it is in the background, so the tug is put back at once and not left half way.
      p.tug = 0; p.vt = 0
      apply()
      link?.click()
      window.setTimeout(() => { if (!st.current.drag) { st.current.tx = centre(activeRef.current); kick() } }, 450)
    } else if (i !== activeRef.current) {
      link?.click()
    }
  }
  const onCancel = () => {
    const p = st.current
    if (!p.drag) return
    p.drag = false; p.tl = 0; p.tt = 0; p.tx = centre(activeRef.current)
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
          {maps && mode && <GlassFilter key={mode} id="lg-lens" maps={maps.lens} blur={0.6} specular={0.32} saturation={2} fringe={0.05}
            ramp={native ? maps.ramp : undefined} margin={native ? MARGIN : 0} />}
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

        {/* the lens is the selection. a flat fill at rest; lifted, clear glass that shows the bar and the page
            under it smaller, bends them at the rim, and carries crisp labels of its own */}
        <div ref={lensRef} className={s.lens} style={lensInit} aria-hidden="true">
          <div ref={lensRefractRef} className={`${s.lensRefract} ${native ? s.native : ''}`}
            style={native ? { left: -MARGIN, top: -MARGIN, ...lensFilter } : { width: LENS_W, height: LENS_H, ...lensFilter }} inert>
            {!native && <div ref={spaceRef} className={s.space} style={{ width: BAR_W, height: BAR_H }}>
              <div className={s.spacePage}><div ref={lensPageRef} className={s.mirror} /></div>
              <div className={s.spaceBar} />
            </div>}
          </div>
          <div ref={lensFillRef} className={s.lensFill} />
          <div ref={lensLabelsRef} className={s.lensLabels} style={{ width: BAR_W, height: BAR_H }}>
            {TABS.map(t => <span key={t.href} style={{ width: TAB_W, height: TAB_H }}>{t.label}</span>)}
          </div>
          <div className={s.lensRim} />
        </div>
      </nav>
    </header>
  )
}
