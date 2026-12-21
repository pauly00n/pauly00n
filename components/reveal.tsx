'use client'

// the old site's scroll reveal: a thing below the screen stays hidden until you scroll to it, then fades up
// once. anything marked data-reveal gets this. things already on screen when the page loads are left alone;
// they come in with the page's own entrance (app/site.module.css). it renders nothing.
// without javascript nothing is ever hidden.

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

const STAGGER = 70   // ms between things that come into view together

export function Reveal() {
  const pathname = usePathname()
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const seen = new IntersectionObserver(entries => {
      let n = 0
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const el = e.target as HTMLElement
        el.style.animationDelay = `${n++ * STAGGER}ms`
        el.dataset.reveal = 'in'
        seen.unobserve(el)
      }
    }, { threshold: 0.05 })
    for (const el of document.querySelectorAll<HTMLElement>('[data-glass-source] [data-reveal=""]')) {
      if (el.getBoundingClientRect().top < window.innerHeight) continue   // on screen already
      el.dataset.reveal = 'wait'
      seen.observe(el)
    }
    return () => seen.disconnect()
  }, [pathname])
  return null
}
