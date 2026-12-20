'use client'

// the top bar: About, Memories, Resume. a bar of glass that bends the page scrolling under it,
// with a lens that marks the current tab. press and the lens lifts into clear glass; drag and it
// follows; let go and it drops on the nearest tab and takes you there.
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
  TABS, TAB_W, TAB_H, PAD, BAR_W, BAR_H, LENS_W, LENS_H, MARGIN, SHRINK_TAPER,
  BAR_GLASS, LENS_GLASS, BAR_LOOK, LENS_LOOK, centre, tabForPath, detectMode, type Mode,
} from './config'
import { GlassFilter, type Ramps } from './filter'
import { useLens } from './use-lens'
import { usePageClone } from './use-page-clone'
import type { Parts } from './paint'
import s from './glass-nav.module.css'

type Glass = { mode: Mode; bar: GlassMaps; lens: GlassMaps; ramp: Ramps }

export function GlassNav() {
  const pathname = usePathname()
  const active = tabForPath(pathname)
  const parts = useRef<Parts>({ links: [], pages: [] })

  // built once in the browser: which mode this browser gets, and the maps the filters read
  const [glass, setGlass] = useState<Glass | null>(null)
  useEffect(() => {
    const bar = buildGlassMaps(BAR_W, BAR_H, BAR_GLASS)
    const lens = buildGlassMaps(LENS_W, LENS_H, LENS_GLASS)
    // the shrink maps, at twice the size for a clean edge: one that fades at both ends of the lens, and one each
    // for the bar's two ends, where only the inner end fades
    const ramp = (ends: 'both' | 'left' | 'right') => buildRampMap((LENS_W + MARGIN * 2) * 2, (LENS_H + MARGIN * 2) * 2, MARGIN * 2, SHRINK_TAPER * 2, ends)
    if (bar && lens) setGlass({ mode: detectMode(), bar, lens, ramp: { both: ramp('both'), left: ramp('left'), right: ramp('right') } })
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
  const [lensStart] = useState(() => ({ width: TAB_W, height: TAB_H, transform: `translate3d(${centre(active) - TAB_W / 2}px,${PAD}px,0)` }))
  const sizes = { width: BAR_W, height: BAR_H, '--pad': `${PAD}px` } as CSSProperties
  const tabSize = { width: TAB_W, height: TAB_H }

  return (
    <header className={s.wrap}>
      <svg aria-hidden="true" width="0" height="0" className={s.defs}>
        <defs>
          {glass && <GlassFilter id="lg-bar" maps={glass.bar} {...BAR_LOOK} />}
          {glass && <GlassFilter key={glass.mode} id="lg-lens" maps={glass.lens} {...LENS_LOOK}
            ramp={native ? glass.ramp : undefined} margin={native ? MARGIN : 0} />}
        </defs>
      </svg>

      <nav ref={el => { parts.current.bar = el }} aria-label="Primary" className={s.bar} style={sizes} {...lens.bar}>
        {/* the bar's glass, then a faint surface over it */}
        <div className={`${s.refract} ${native ? s.native : ''}`} style={glassStyle('lg-bar')} aria-hidden="true" inert>
          {!native && <div ref={el => { parts.current.pages[0] = el }} className={s.mirror} />}
        </div>
        <div className={s.sheen} aria-hidden="true" />

        {/* the real links */}
        <ul ref={el => { parts.current.tabs = el }} className={s.tabs}>
          {TABS.map((t, i) => (
            <li key={t.href} style={tabSize}>
              {t.external ? (
                <a ref={el => { parts.current.links[i] = el }} className={s.tab} href={t.href} target="_blank" rel="noopener"
                  draggable={false} onClick={lens.onLinkClick}>{t.label}</a>
              ) : (
                <Link ref={el => { parts.current.links[i] = el }} className={s.tab} href={t.href}
                  aria-current={i === active ? 'page' : undefined} draggable={false} onClick={lens.onLinkClick}>{t.label}</Link>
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
            {TABS.map(t => <span key={t.href} style={tabSize}>{t.label}</span>)}
          </div>
          <div className={s.lensRim} />
        </div>
        {/* the lens's shadow, drawn after it so the glass does not see it */}
        <div ref={el => { parts.current.shadow = el }} className={s.lensShadow} style={lensStart} aria-hidden="true" />
      </nav>
    </header>
  )
}
