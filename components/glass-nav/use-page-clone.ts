'use client'

// clone mode only (safari, firefox, ios). those browsers cannot bend what is behind an element,
// only what is inside it. so the page is copied into the glass, and the copy is moved so that it
// sits exactly where the real page is. the filter then bends the copy.

import { useCallback, useEffect, useRef, type RefObject } from 'react'
import type { Mode } from './config'
import type { Parts } from './paint'

/** copies everything inside [data-glass-source] into the glass and keeps the copies lined up with the page.
    returns `realign`, which the lens calls whenever it moves the bar. in native mode it does nothing. */
export function usePageClone(mode: Mode | null, pathname: string, parts: RefObject<Parts>) {
  const current = useRef(() => {})
  useEffect(() => {
    if (mode !== 'clone') return
    const p = parts.current
    const source = document.querySelector<HTMLElement>('[data-glass-source]')
    const bar = p.bar
    const holders = p.pages.filter(Boolean) as HTMLElement[]
    if (!source || !bar || !holders.length) return

    // each copy sits inside a piece of glass, and is lined up from that glass's own corner. the glass is the
    // nearest [data-glass-origin] above the holder: the bar (for the bar and the lens) or the back button.
    const origins = holders.map(h => h.closest<HTMLElement>('[data-glass-origin]') ?? bar)
    const rest = holders.map(() => ({ left: 0, top: 0 }))  // where each glass sits when nothing is tugging it
    const tug = (el: HTMLElement) => parseFloat(el.style.left) || 0

    /** moves the copies to match the page: called on scroll and whenever the bar is tugged */
    const realign = () => {
      // a 2d translate on purpose. a 3d one gives the copy its own layer, and safari then draws it
      // past the filter instead of through it.
      holders.forEach((h, i) => { h.style.transform = `translate(${-rest[i].left - tug(origins[i])}px,${-rest[i].top - window.scrollY}px)` })
    }
    /** re-reads where each glass is and how wide the page is: called when the window changes size */
    const measure = () => {
      origins.forEach((el, i) => { const r = el.getBoundingClientRect(); rest[i] = { left: r.left - tug(el), top: r.top } })
      for (const h of holders) h.style.width = `${document.documentElement.clientWidth}px`
      realign()
    }
    /** throws the copies away and makes fresh ones: called when the page's content changes */
    let queued = 0
    const recopy = () => {
      queued = 0
      const live = source.querySelectorAll('img')
      for (const h of holders) {
        const copy = source.cloneNode(true) as HTMLElement
        copy.removeAttribute('data-glass-source')
        copy.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'))
        // a copied image loads only after the real one has, so the copy never downloads ahead of the page
        copy.querySelectorAll('img').forEach((img, i) => { if (live[i]?.complete) img.loading = 'eager' })
        h.replaceChildren(copy)
      }
      measure()
    }
    const queueRecopy = () => { if (!queued) queued = requestAnimationFrame(recopy) }

    recopy()
    current.current = realign
    const changes = new MutationObserver(queueRecopy)
    changes.observe(source, { childList: true, subtree: true, characterData: true, attributes: true })
    const sizes = new ResizeObserver(measure)
    sizes.observe(document.documentElement)
    source.addEventListener('load', queueRecopy, true)      // an image finished loading
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', realign, { passive: true })
    return () => {
      current.current = () => {}
      changes.disconnect(); sizes.disconnect()
      source.removeEventListener('load', queueRecopy, true)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', realign)
      if (queued) cancelAnimationFrame(queued)
    }
  }, [mode, pathname, parts])
  return useCallback(() => current.current(), [])
}
