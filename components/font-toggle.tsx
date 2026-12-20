'use client'

// TEMPORARY: lets paul try candidate typefaces on the real page.
// when a face is chosen: delete this file and its css, remove <FontToggle /> from app/layout.tsx,
// and trim lib/fonts.ts and the html[data-font] rules in app/globals.css down to the winner.

import { useEffect, useState } from 'react'
import s from './font-toggle.module.css'

const FONTS = [
  ['geist', 'geist'], ['inter', 'inter'], ['instrument', 'instrument sans'], ['dm', 'dm sans'],
  ['hanken', 'hanken grotesk'], ['figtree', 'figtree'], ['schibsted', 'schibsted grotesk'], ['newsreader', 'original'],
  ['system', 'sf (system)'], ['compact', 'sf compact'],
] as const
type Font = (typeof FONTS)[number][0]

/** switches the page to a face and remembers the choice for next visit */
function applyFont(f: Font) {
  document.documentElement.dataset.font = f
  try { localStorage.setItem('font', f) } catch {}
}

export function FontToggle() {
  const [font, setFont] = useState<Font>('geist')

  useEffect(() => {
    let saved: string | null = null
    try { saved = localStorage.getItem('font') } catch {}
    const hit = FONTS.find(([k]) => k === saved)
    if (hit && hit[0] !== 'geist') { applyFont(hit[0]); setFont(hit[0]) }
  }, [])

  const pick = (f: Font) => { applyFont(f); setFont(f) }

  return (
    <div className={s.toggle} role="group" aria-label="Typeface">
      {FONTS.map(([k, label]) => (
        <button key={k} type="button" aria-pressed={font === k} onClick={() => pick(k)}>{label}</button>
      ))}
    </div>
  )
}
