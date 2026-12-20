'use client'

// TEMPORARY: a switch between candidate faces so paul can pick one on the real page.
// seven sans options plus "original", the newsreader serif the site had before.
// once the choice is made, delete this file, its use in app/(site)/layout.tsx, the
// html[data-font] rule in globals.css, and the unused font in app/layout.tsx.

import { useEffect, useState } from 'react'
import s from './font-toggle.module.css'

const FONTS = [
  ['geist', 'geist'], ['inter', 'inter'], ['instrument', 'instrument sans'], ['dm', 'dm sans'],
  ['hanken', 'hanken grotesk'], ['figtree', 'figtree'], ['schibsted', 'schibsted grotesk'], ['newsreader', 'original'],
  ['system', 'sf (system)'], ['compact', 'sf compact'],
] as const
type Font = (typeof FONTS)[number][0]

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
