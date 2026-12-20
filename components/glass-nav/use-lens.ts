'use client'

// runs the lens: listens to the pointer, sets targets, and animates toward them.
// springs.ts does the maths, paint.ts does the drawing; this file connects them to the user.

import { useCallback, useEffect, useRef, type RefObject, type PointerEvent, type MouseEvent } from 'react'
import { TABS, centre, hold, tabAt, tugFor, type Mode } from './config'
import { startAt, step, settle, atRest, type Motion } from './springs'
import { paint, type Parts, type Memo } from './paint'

export function useLens(active: number, mode: Mode | null, ready: boolean, parts: RefObject<Parts>, realign: () => void) {
  // all of this changes every frame, so it lives in refs: changing it must not re-render react
  const motion = useRef<Motion>(startAt(centre(active)))
  const run = useRef({ frame: 0, last: 0, pointer: -1, still: false })   // still: the user asked for reduced motion
  const now = useRef({ active, mode })                                   // the latest props, for code that runs later

  const memo = useRef<Memo>({ glass: '' })

  /** writes the current motion onto the page */
  const draw = useRef(() => {})
  useEffect(() => {
    draw.current = () => paint(motion.current, parts.current, now.current.mode, memo.current, realign)
  }, [parts, realign])

  /** one animation frame: move the springs, draw, and ask for another frame unless everything has stopped */
  const tick = useRef<(time: number) => void>(() => {})
  useEffect(() => {
    tick.current = (time: number) => {
      const m = motion.current, r = run.current
      r.frame = 0
      const dt = Math.min((time - (r.last || time)) / 1000, 1 / 30) || 1 / 60
      r.last = time
      if (r.still) settle(m); else step(m, dt)
      if (r.still || atRest(m)) { settle(m); r.last = 0; draw.current(); return }
      draw.current()
      r.frame = requestAnimationFrame(t => tick.current(t))
    }
  }, [])

  /** starts the animation if it is not already running. call after changing any target. */
  const wake = useCallback(() => {
    const r = run.current
    if (!r.frame) { r.last = 0; r.frame = requestAnimationFrame(t => tick.current(t)) }
  }, [])

  // respect "reduce motion", and stop the animation when the bar goes away
  useEffect(() => {
    const r = run.current
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const read = () => { r.still = query.matches }
    read()
    query.addEventListener('change', read)
    return () => { query.removeEventListener('change', read); if (r.frame) cancelAnimationFrame(r.frame); r.frame = 0 }
  }, [])

  // when the page changes, slide the lens to the new tab
  useEffect(() => {
    now.current.active = active
    if (!motion.current.drag) { motion.current.tx = centre(active); wake() }
  }, [active, wake])

  // once the browser's mode is known and the filters exist, draw the lens the way that mode needs
  useEffect(() => {
    now.current.mode = mode
    memo.current.glass = ''
    if (ready) draw.current()
  }, [mode, ready])

  /** the pointer's x measured from the bar's resting left edge (not from where a tug has moved it) */
  const xOf = (e: PointerEvent) => e.clientX - ((parts.current.bar?.getBoundingClientRect().left ?? 0) - motion.current.tug)

  /** press: lift the lens and bring it under the pointer */
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    // a click with a modifier key or another button stays an ordinary link click (open in new tab, and so on)
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    // capture keeps the drag going when the pointer leaves the bar. it can refuse; the drag still works over the bar.
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
    const m = motion.current, x = xOf(e)
    run.current.pointer = e.pointerId
    m.drag = true; m.tl = 1; m.tx = hold(x); m.tt = tugFor(x)
    wake()
  }

  /** drag: the lens follows, stopping at the end tabs; past the bar's edge the bar itself gives a little */
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const m = motion.current
    if (!m.drag || e.pointerId !== run.current.pointer) return
    const x = xOf(e)
    m.tx = hold(x); m.tt = tugFor(x)
    wake()
  }

  /** release: drop the lens on the nearest tab and go there */
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const m = motion.current
    if (!m.drag || e.pointerId !== run.current.pointer) return
    const i = tabAt(xOf(e))
    m.drag = false; m.tl = 0; m.tt = 0; m.tx = centre(i)
    wake()
    const link = parts.current.links[i]
    if (TABS[i].external) {
      // this tab opens elsewhere, so the lens visits it and comes back. the page left behind stops
      // animating in the background, so the tug is undone at once, not left half way.
      m.tug = 0; m.vt = 0
      draw.current()
      link?.click()
      window.setTimeout(() => { if (!motion.current.drag) { motion.current.tx = centre(now.current.active); wake() } }, 450)
    } else if (i !== now.current.active) {
      link?.click()
    }
  }

  /** the browser took the pointer away (a system gesture, say): put the lens back */
  const onPointerCancel = () => {
    const m = motion.current
    if (!m.drag) return
    m.drag = false; m.tl = 0; m.tt = 0; m.tx = centre(now.current.active)
    wake()
  }

  /** a real mouse or finger click was already handled on release, so it is cancelled here.
      keyboard activation and the link.click() above are let through. */
  const onLinkClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const modified = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
    if (e.nativeEvent.isTrusted && e.detail > 0 && e.button === 0 && !modified) e.preventDefault()
  }

  return { bar: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel }, onLinkClick }
}
