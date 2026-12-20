'use client'

// TEMPORARY: a switch between geist and inter so paul can pick one on the real page.
// once the choice is made, delete this file, its use in app/(site)/layout.tsx, the
// html[data-font] rule in globals.css, and the unused font in app/layout.tsx.

import { useEffect, useState } from 'react'
import s from './font-toggle.module.css'

const FONTS = ['geist', 'inter'] as const
type Font = (typeof FONTS)[number]

function applyFont(f: Font) {
  document.documentElement.dataset.font = f
  try { localStorage.setItem('font', f) } catch {}
}

export function FontToggle() {
  const [font, setFont] = useState<Font>('geist')

  useEffect(() => {
    let saved: string | null = null
    try { saved = localStorage.getItem('font') } catch {}
    if (saved === 'inter') { applyFont('inter'); setFont('inter') }
  }, [])

  const pick = (f: Font) => { applyFont(f); setFont(f) }

  return (
    <div className={s.toggle} role="group" aria-label="Typeface">
      {FONTS.map(f => (
        <button key={f} type="button" aria-pressed={font === f} onClick={() => pick(f)}>{f}</button>
      ))}
    </div>
  )
}
