'use client'

// the top bar: About, Thoughts, Memories. a bar of glass that bends the page scrolling under it,
// with a lens that marks the current tab. press and the lens lifts into clear glass; drag and it
// follows; let go and it drops on the nearest tab and takes you there.
// on an article there is also a round glass back button, in the same row, at the left edge of the text.
//
// this file is only the markup. the rest is split up beside it:
//   config.ts          every size and feel number
//   springs.ts         the motion, as numbers
//   paint.ts           writing that motion into styles
//   use-lens.ts        the pointer, and the animation loop
//   use-page-clone.ts  the page copy that safari needs
//   filter.tsx         the svg filter that makes glass

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { buildGlassMaps, buildRampMap, type GlassMaps } from '@/lib/glass-maps'
import {
  TABS, LABEL_PX, TAB_H, PAD, BAR_SHIFT, BAR_W, BAR_H, LENS_W, LENS_H, MARGIN, SHRINK_TAPER,
  BAR_GLASS, LENS_GLASS, BAR_LOOK, LENS_LOOK, centre, tabForPath, backFor, detectMode, type Mode,
} from './config'
import { GlassFilter, type Ramps } from './filter'
import { useLens } from './use-lens'
import { usePageClone } from './use-page-clone'
import type { Parts } from './paint'
import s from './glass-nav.module.css'

type Glass = { mode: Mode; bar: GlassMaps; lens: GlassMaps; back: GlassMaps; ramp: Ramps }

export function GlassNav() {
  const pathname = usePathname()
  const active = tabForPath(pathname)
  const backTo = backFor(pathname)
  const parts = useRef<Parts>({ links: [], pages: [] })

  // built once in the browser: which mode this browser gets, and the maps the filters read
  const [glass, setGlass] = useState<Glass | null>(null)
  useEffect(() => {
    const bar = buildGlassMaps(BAR_W, BAR_H, BAR_GLASS)
    const lens = buildGlassMaps(LENS_W, LENS_H, LENS_GLASS)
    const back = buildGlassMaps(BAR_H, BAR_H, BAR_GLASS)   // the back button: a circle as tall as the bar
    // the shrink maps, at twice the size for a clean edge: one that fades at both ends of the lens, and one each
    // for the bar's two ends, where only the inner end fades
    const ramp = (ends: 'both' | 'left' | 'right') => buildRampMap((LENS_W + MARGIN * 2) * 2, (LENS_H + MARGIN * 2) * 2, MARGIN * 2, SHRINK_TAPER * 2, ends)
    if (bar && lens && back) setGlass({ mode: detectMode(), bar, lens, back, ramp: { both: ramp('both'), left: ramp('left'), right: ramp('right') } })
  }, [])
  const mode = glass?.mode ?? null
  const native = mode === 'native'

  const realign = usePageClone(mode, pathname, parts)
  const lens = useLens(active, mode, !!glass, parts, realign)

  // native glass bends what is behind the element; clone glass bends what is inside it
  const glassStyle = (id: string): CSSProperties | undefined =>
    !glass ? undefined
      : native ? { backdropFilter: `url(#${id})`, WebkitBackdropFilter: `url(#${id})` }
      : { filter: `url(#${id})` }

  // where the server draws the lens before any script runs. after that only paint.ts moves it.
  const [lensStart] = useState(() => ({ width: TABS[active].w, height: TAB_H, transform: `translate3d(${centre(active) - TABS[active].w / 2}px,${PAD}px,0)` }))
  // --shift, --bar-w and --bar-h feed the stylesheet, which places the bar (and makes room for the back button)
  const sizes = { width: BAR_W, height: BAR_H, '--pad': `${PAD}px`, '--shift': `${BAR_SHIFT}px`, '--bar-w': `${BAR_W}px`, '--bar-h': `${BAR_H}px` } as CSSProperties
  const tabSize = (i: number) => ({ width: TABS[i].w, height: TAB_H })
  const labelSize = { fontSize: LABEL_PX }

  return (
    <header className={s.wrap}>
      <svg aria-hidden="true" width="0" height="0" className={s.defs}>
        <defs>
          {glass && <GlassFilter id="lg-bar" maps={glass.bar} {...BAR_LOOK} />}
          {glass && <GlassFilter id="lg-back" maps={glass.back} {...BAR_LOOK} />}
          {glass && <GlassFilter key={glass.mode} id="lg-lens" maps={glass.lens} {...LENS_LOOK}
            ramp={native ? glass.ramp : undefined} margin={native ? MARGIN : 0} />}
        </defs>
      </svg>

      {/* the back button. it is the same glass as the bar, and only exists on pages that have somewhere to go back to */}
      {backTo && (
        <Link href={backTo} className={s.back} style={{ width: BAR_H, height: BAR_H }} aria-label="Back" data-glass-origin="">
          <div className={`${s.refract} ${native ? s.native : ''}`} style={glassStyle('lg-back')} aria-hidden="true" inert>
            {!native && <div ref={el => { parts.current.pages[2] = el }} className={s.mirror} />}
          </div>
          <div className={s.sheen} aria-hidden="true" />
          <svg className={s.backIcon} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M9.75 3.5 5.25 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      )}

      <nav ref={el => { parts.current.bar = el }} aria-label="Primary" className={`${s.bar} ${backTo ? s.barWithBack : ''}`} style={sizes} data-glass-origin="" {...lens.bar}>
        {/* the bar's glass, then a faint surface over it */}
        <div className={`${s.refract} ${native ? s.native : ''}`} style={glassStyle('lg-bar')} aria-hidden="true" inert>
          {!native && <div ref={el => { parts.current.pages[0] = el }} className={s.mirror} />}
        </div>
        <div className={s.sheen} aria-hidden="true" />

        {/* the real links */}
        <ul ref={el => { parts.current.tabs = el }} className={s.tabs}>
          {TABS.map((t, i) => (
            <li key={t.href} style={tabSize(i)}>
              {t.external ? (
                <a ref={el => { parts.current.links[i] = el }} className={s.tab} href={t.href} target="_blank" rel="noopener"
                  draggable={false} style={labelSize} onClick={lens.onLinkClick}>{t.label}</a>
              ) : (
                <Link ref={el => { parts.current.links[i] = el }} className={s.tab} href={t.href}
                  aria-current={i === active ? 'page' : undefined} draggable={false} style={labelSize} onClick={lens.onLinkClick}>{t.label}</Link>
              )}
            </li>
          ))}
        </ul>

        {/* the lens. at rest: a flat fill on the current tab. held: clear glass that shows the bar and page
            under it smaller, bends them at its rim, and carries a crisp copy of the labels. */}
        <div ref={el => { parts.current.lens = el }} className={s.lens} style={lensStart} aria-hidden="true">
          <div ref={el => { parts.current.glass = el }} className={`${s.lensRefract} ${native ? s.native : ''}`} inert
            style={native ? { left: -MARGIN, top: -MARGIN, ...glassStyle('lg-lens') } : { width: LENS_W, height: LENS_H, ...glassStyle('lg-lens') }}>
            {!native && (
              <div ref={el => { parts.current.scene = el }} className={s.space} style={{ width: BAR_W, height: BAR_H }}>
                <div className={s.spacePage}><div ref={el => { parts.current.pages[1] = el }} className={s.mirror} /></div>
                <div className={s.spaceBar} />
              </div>
            )}
          </div>
          <div ref={el => { parts.current.fill = el }} className={s.lensFill} />
          <div ref={el => { parts.current.labels = el }} className={s.lensLabels} style={{ width: BAR_W, height: BAR_H }}>
            {TABS.map((t, i) => <span key={t.href} style={{ ...tabSize(i), ...labelSize }}>{t.label}</span>)}
          </div>
          <div className={s.lensRim} />
        </div>
        {/* the lens's shadow, drawn after it so the glass does not see it */}
        <div ref={el => { parts.current.shadow = el }} className={s.lensShadow} style={lensStart} aria-hidden="true" />
      </nav>
    </header>
  )
}
