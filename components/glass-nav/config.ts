// every number the top bar is built from. to change how the bar looks or feels, change it here.

export const TABS = [
  { label: 'About', href: '/', external: false },
  { label: 'Thoughts', href: '/thoughts', external: false },
  { label: 'Memories', href: '/memories', external: false },
  // a tab can also be { external: true }: it then opens in a new tab and the lens comes back
] as readonly { label: string; href: string; external: boolean }[]

// ---- size, in css px. every tab is the same width, so the lens never has to change size mid-drag.
export const TAB_W = 72
export const TAB_H = 33
export const PAD = 3.5                                  // gap between the tabs and the bar's edge
export const BAR_W = PAD * 2 + TAB_W * TABS.length
export const BAR_H = TAB_H + PAD * 2
export const LENS_W = TAB_W + 17                        // the lens when held: a pill this big
export const LENS_H = TAB_H + 21
export const MARGIN = 26                                // native mode: how far the lens's glass reaches past the lens

// ---- glass. see lib/glass-maps.ts for what each field means.
export const BAR_GLASS = { radius: BAR_H / 2, bezel: 15, thickness: 65, ior: 3, res: 2 }
// the lens is thinner glass than the bar: it should bend what is near its rim, not fold the label over
export const LENS_GLASS = { radius: LENS_H / 2, bezel: 15, thickness: 26, ior: 1.7, rim: 0.7, res: 2, maxBend: 10 }
export const BAR_LOOK = { blur: 4, specular: 0.5, saturation: 4 }
export const LENS_LOOK = { blur: 0, specular: 0.32, saturation: 2, fringe: 0.10 }
export const SHRINK = 0.15                              // through the held lens, things look this much smaller
// the bar's thinning fades out over this many px before each end of the lens, so its edge glides back out
// to meet the real bar. longer is gentler.
export const SHRINK_TAPER = 22
// a hair of blur before the shrink, px. shrinking skips pixels, which leaves grain on photos; this evens it out. 0 is off.
export const SHRINK_BLUR = 0.35

// ---- feel. a spring is [stiffness, damping]. more damping means less bounce.
export type Spring = readonly [number, number]
export const FOLLOW: Spring = [900, 52]                 // lens position while the pointer is down
export const SETTLE: Spring = [330, 26]                 // lens position after release: a faint overshoot
export const LIFT: Spring = [520, 44]                   // lens rising and dropping: quick, no bounce
export const JELLY: Spring = [620, 40]                  // lens stretching: a faint give when it stops
export const TUG_SPRING: Spring = [520, 34]             // the whole bar being pulled and let go
export const STRETCH_PER_SPEED = 1 / 2400               // stretch gained per px/s of lens speed
export const STRETCH_MAX = 0.26
export const TUG = 0.045                                // pull past the bar's edge and the bar follows by this share
export const TUG_MAX = 5                                // and never by more than this many px
// touch only: a finger that lifts sooner than this, without moving further than that, is a tap
export const HOLD_MS = 140
export const HOLD_MOVE = 6

// ---- small helpers on those numbers
/** x of the middle of tab i, measured from the bar's left edge */
export const centre = (i: number) => PAD + TAB_W * i + TAB_W / 2
/** keeps the lens between the first and last tab */
export const hold = (x: number) => Math.max(centre(0), Math.min(centre(TABS.length - 1), x))
/** which tab an x falls on */
export const tabAt = (x: number) => Math.max(0, Math.min(TABS.length - 1, Math.round((x - centre(0)) / TAB_W)))
/** how far to tug the bar for a pointer at x. zero while the pointer is still on the bar. */
export const tugFor = (x: number) => {
  const over = x < 0 ? x : x > BAR_W ? x - BAR_W : 0
  return Math.sign(over) * Math.min(Math.abs(over) * TUG, TUG_MAX)
}
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
/** which tab a url belongs to */
export const tabForPath = (path: string) => Math.max(0, TABS.findIndex(t => t.href !== '/' && (path === t.href || path.startsWith(t.href + '/'))))
/** the page a back button on this url goes to: an article goes back to its list. null means no back button. */
export const backFor = (path: string) => (/^\/thoughts\/.+/.test(path) ? '/thoughts' : null)

// ---- how the glass is drawn
// native: chromium. the filter is a backdrop-filter, so the glass bends the real pixels behind it.
// clone:  safari, firefox, every ios browser. they cannot use an svg filter as a backdrop, so the same
//         filter runs on a live copy of the page placed inside the glass.
export type Mode = 'native' | 'clone'
/** there is no feature test for "svg filter as a backdrop", so this names the one engine that has it */
export function detectMode(): Mode {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod|CriOS|FxiOS|EdgiOS/.test(ua)
  return !ios && /Chrom(e|ium)\//.test(ua) ? 'native' : 'clone'
}
