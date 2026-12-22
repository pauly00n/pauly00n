// draws one moment of the lens's motion onto the page. springs.ts decides the numbers;
// this file is the only place that writes them into styles.

import { TABS, TAB_W, TAB_H, BAR_H, LENS_W, LENS_H, MARGIN, SHRINK, TUG_MAX, TUG_SQUASH, centre, widthAt, clamp01, type Mode } from './config'
import type { Motion } from './springs'

/** the elements paint writes to. glass-nav.tsx fills these in. */
export type Parts = {
  bar?: HTMLElement | null
  lens?: HTMLElement | null          // the lens itself
  shadow?: HTMLElement | null        // the lens's shadow, a separate element drawn after it
  tabs?: HTMLElement | null          // the list of real links
  glass?: HTMLElement | null         // the refracting layer inside the lens
  scene?: HTMLElement | null         // clone mode: the copy of the bar and page inside that layer
  fill?: HTMLElement | null          // the lens's flat look at rest
  labels?: HTMLElement | null        // the lens's own copy of the tab labels
  links: (HTMLAnchorElement | null)[]   // the real tab links
  pages: (HTMLElement | null)[]      // clone mode: the holders the page is copied into (bar, lens, back button)
}

/** what paint remembers between frames, so it can skip work that would change nothing */
export type Memo = { glass: string; squash?: string }

/** `realign` re-lines the page copies up after the bar moves (clone mode; from use-page-clone) */
export function paint(m: Motion, parts: Parts, mode: Mode | null, memo: Memo, realign: () => void) {
  const { bar, lens, glass, fill, labels } = parts
  if (!lens) return
  const lift = clamp01(m.lift)
  const w = widthAt(m.x) * m.sx, h = TAB_H * m.sy

  // the tug moves the bar with `left`, never a transform: a transform on the bar blanks a native backdrop
  if (bar) bar.style.left = `${m.tug.toFixed(2)}px`
  paintSquash(bar, memo, m.tug)
  realign()

  // the lens changes its real width and height, never a scale: a scaled pill has squashed ends
  lens.style.width = `${w}px`
  lens.style.height = `${h}px`
  lens.style.transform = `translate3d(${m.x - w / 2}px,${BAR_H / 2 - h / 2}px,0)`
  lens.style.setProperty('--lift', String(lift))
  if (parts.shadow) {
    parts.shadow.style.width = lens.style.width
    parts.shadow.style.height = lens.style.height
    parts.shadow.style.transform = lens.style.transform
    parts.shadow.style.setProperty('--lift', String(lift))
  }

  // until the mode is known (the first moments after load) neither kind of glass is drawn
  if (mode === 'native') paintNativeGlass(parts, memo, w, h, lift, m.x)
  if (mode === 'clone') paintCloneGlass(parts, w, h, lift, m.x)
  if (glass) glass.style.opacity = String(clamp01(lift * 1.5))

  // the lens is the selection: a flat fill at rest, gone once lifted
  if (fill) fill.style.opacity = String(1 - lift)

  // labels are never shrunk. inside the lens you see the lens's own crisp copy, lined up with the real ones.
  // the real labels are cut away under the lens, so the glass never bends a second, ghost copy of one.
  if (labels) {
    labels.style.transform = `translate(${w / 2 - m.x}px,${h / 2 - BAR_H / 2}px)`
    labels.style.opacity = '1'
  }
  if (parts.tabs) {
    const x0 = m.x - w / 2, y0 = BAR_H / 2 - h / 2, r = h / 2
    const pill = `M${x0 + r} ${y0}h${w - h}a${r} ${r} 0 0 1 0 ${h}h${h - w}a${r} ${r} 0 0 1 0 ${-h}z`
    parts.tabs.style.clipPath = `path(evenodd, "M-99 -99h999v999h-999z ${pill}")`
  }
  parts.links.forEach((a, i) => {
    if (!a) return
    const near = clamp01(1 - Math.abs(m.x - centre(i)) / TAB_W)
    a.style.opacity = String(0.5 + 0.5 * near)
  })
}

/** the tugged bar gets thinner, by the same share of TUG_SQUASH as the tug is of its limit. the bar's box keeps
    its size (the tabs and the lens are placed in it); only its glass body is inset, top and bottom, by --squash.
    that is a real change of height, not a scale: a scale would blank a native backdrop and flatten the round ends.
    the glass's rim map is stretched to the new height so the bend stays on the rim. */
function paintSquash(bar: HTMLElement | null | undefined, memo: Memo, tug: number) {
  if (!bar) return
  const inset = (BAR_H * TUG_SQUASH * clamp01(Math.abs(tug) / TUG_MAX)) / 2   // px off the top, and off the bottom
  const key = inset.toFixed(2)
  if (key === memo.squash) return
  memo.squash = key
  bar.style.setProperty('--squash', `${key}px`)
  document.getElementById('lg-bar')?.querySelectorAll('[data-map=rim]').forEach(n => n.setAttribute('height', (BAR_H - Number(key) * 2).toFixed(2)))
}

/** native: a backdrop cannot be scaled, so the filter does the shrinking. it displaces the backdrop by a
    ramp map (which makes it smaller), then bends the rim. the glass layer is larger than the lens by MARGIN
    so the shrink has real pixels to pull in. the maps are stretched to the lens's real size each frame. */
function paintNativeGlass(parts: Parts, memo: Memo, w: number, h: number, lift: number, x: number) {
  const key = `${w.toFixed(1)}x${h.toFixed(1)}@${lift.toFixed(3)}@${x.toFixed(1)}`
  if (key === memo.glass) return
  memo.glass = key
  const W = w + MARGIN * 2, H = h + MARGIN * 2
  if (parts.glass) { parts.glass.style.width = `${W}px`; parts.glass.style.height = `${H}px` }
  const filter = document.getElementById('lg-lens')
  const set = (which: string, attrs: Record<string, number>) =>
    filter?.querySelectorAll(`[data-map=${which}]`).forEach(n => { for (const k in attrs) n.setAttribute(k, attrs[k].toFixed(2)) })
  set('rim', { width: w, height: h })
  set('ramp', { width: W, height: H })
  // reading each pixel from (1 / (1 - k) - 1) further out makes the picture (1 - k) of its size
  // over an end tab the bar stops under the lens, so only the lens's inner end fades the shrink out
  const atStart = clamp01(1 - (x - centre(0)) / TAB_W), atEnd = clamp01(1 - (centre(TABS.length - 1) - x) / TAB_W)
  set('mix-start', { k2: atStart, k3: 1 - atStart })
  set('mix-end', { k2: atEnd, k3: 1 - atEnd })
  set('shrink', { scale: (1 / (1 - SHRINK * lift) - 1) * W })
}

/** clone: the copy is real dom, so it is simply scaled. the glass layer is laid out at the full held size
    (the size its map was made for) and fitted to the lens; the scene inside is un-fitted so it keeps its
    shape, lined up with the real bar, then shrunk about the lens's centre. */
function paintCloneGlass(parts: Parts, w: number, h: number, lift: number, x: number) {
  if (!parts.scene) return
  const fx = w / LENS_W, fy = h / LENS_H
  const size = 1 - SHRINK * lift
  parts.scene.style.transform =
    `translate(${LENS_W / 2}px,${LENS_H / 2}px) scale(${size / fx},${size / fy}) translate(${-x}px,${-BAR_H / 2}px)`
  if (parts.glass) parts.glass.style.transform = `scale(${fx},${fy})`
}
