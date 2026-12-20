'use client'

// touch screens have no hover. this gives them one: whatever sits on a line across the screen is
// marked data-on, and the stylesheets show the hover look for [data-on]. as you scroll, each
// thing lights as it reaches the line and goes dark as it leaves. nothing else lights.
// the idea is the old site's use-mobile-scroll-line hook. it renders nothing.

import { useEffect } from 'react'

// how far down the screen the line is. it is in the middle for most of the page, but it starts high and
// ends low, because the first and last things on a page can never be scrolled to the middle.
const LINE_TOP = 0.2, LINE_END = 0.8
const TARGETS = '[data-glass-source] :is(figure, a)'

export function ScrollHover() {
  useEffect(() => {
    const touch = window.matchMedia('(hover: none)')
    let frame = 0

    /** mark what the line crosses, unmark the rest */
    const check = () => {
      frame = 0
      const room = document.documentElement.scrollHeight - window.innerHeight
      const done = room > 0 ? Math.min(1, Math.max(0, window.scrollY / room)) : 0.4
      const y = window.innerHeight * (LINE_TOP + (LINE_END - LINE_TOP) * done)
      for (const el of document.querySelectorAll<HTMLElement>(TARGETS)) {
        const r = el.getBoundingClientRect()
        const on = touch.matches && r.top <= y && r.bottom >= y
        if (on !== el.hasAttribute('data-on')) el.toggleAttribute('data-on', on)
      }
    }
    /** at most one check per frame */
    const queue = () => { if (!frame) frame = requestAnimationFrame(check) }

    queue()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue, { passive: true })
    touch.addEventListener('change', queue)
    // a new page swaps the content in without a scroll
    const swaps = new MutationObserver(queue)
    const source = document.querySelector('[data-glass-source]')
    if (source) swaps.observe(source, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
      touch.removeEventListener('change', queue)
      swaps.disconnect()
    }
  }, [])
  return null
}
