// every number the top bar is built from. to change how the bar looks or feels, change it here.

// ---- the tabs. `w` is the tab's width in css px: the width of its label at LABEL_PX, plus LABEL_GAP on each
// side. so the space between any two labels is the same, whatever their lengths. after changing a label or
// the font, measure the new label and set w = label width + 2 * LABEL_GAP.
export const LABEL_PX = 13.5
export const LABEL_GAP = 11.2
export const TABS: readonly { label: string; href: string; w: number; external: boolean }[] = [
  // About is short. it is given the last tab's width, not label + gap, so the two outer tabs match and the
  // bar is symmetric about the middle tab.
  { label: 'About', href: '/', w: 84, external: false },              // label is 38.8 wide
  { label: 'Thoughts', href: '/thoughts', w: 82, external: false },   // 59.9
  { label: 'Memories', href: '/memories', w: 84, external: false },   // 61.9
  // a tab can also be { external: true }: it then opens in a new tab and the lens comes back
]

// ---- size, in css px
export const TAB_H = 34
export const PAD = 3.5                                  // gap between the tabs and the bar's edge
export const TAB_W = TABS.reduce((sum, t) => sum + t.w, 0) / TABS.length   // the average tab
export const BAR_W = PAD * 2 + TAB_W * TABS.length
export const BAR_H = TAB_H + PAD * 2
// the lens when held is this much bigger than the tab it is over
export const LENS_GROW = 20
export const LENS_W = Math.max(...TABS.map(t => t.w)) + LENS_GROW   // the widest it gets; the glass maps are made this size
export const LENS_H = TAB_H + LENS_GROW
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
export const TUG_MAX = 3                                // and never by more than this many px
// a tugged bar also gets thinner, like the lens does when it moves: at the full tug it is this share less tall.
// the squash follows the tug's spring, so it gives and bounces back with it. 0 is off.
export const TUG_SQUASH = 0.02
// touch only: a finger that lifts sooner than this, without moving further than that, is a tap
export const HOLD_MS = 140
export const HOLD_MOVE = 6

// ---- small helpers on those numbers
const LEFTS = TABS.map((_, i) => PAD + TABS.slice(0, i).reduce((sum, t) => sum + t.w, 0))
/** x of the middle of tab i, measured from the bar's left edge */
export const centre = (i: number) => LEFTS[i] + TABS[i].w / 2
// the middle of this tab sits on the middle of the page. the bar is not symmetric (its tabs differ in width),
// so it is this tab that is centred, not the bar's own outline. null centres the outline instead.
export const CENTRE_TAB: number | null = 1
/** how far the bar's outline is moved sideways from the page's middle to do that */
export const BAR_SHIFT = CENTRE_TAB === null ? 0 : BAR_W / 2 - centre(CENTRE_TAB)
/** keeps the lens between the first and last tab */
export const hold = (x: number) => Math.max(centre(0), Math.min(centre(TABS.length - 1), x))
/** which tab an x falls on */
export const tabAt = (x: number) => { let i = 0; while (i < TABS.length - 1 && x >= LEFTS[i + 1]) i++; return i }
/** how wide the lens is at rest when its middle is at x: a tab's width over a tab, blending between neighbours */
export const widthAt = (x: number) => {
  const last = TABS.length - 1
  if (x <= centre(0)) return TABS[0].w
  if (x >= centre(last)) return TABS[last].w
  let i = 0
  while (x > centre(i + 1)) i++
  const t = (x - centre(i)) / (centre(i + 1) - centre(i))
  return TABS[i].w + (TABS[i + 1].w - TABS[i].w) * t
}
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
