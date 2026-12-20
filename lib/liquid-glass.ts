// maps for the liquid glass nav. the refraction maths is the old site's
// (lib/glass-physics.ts, same as components/ui/glasspill.tsx): a height profile across the
// bezel is ray-traced through snell's law into a displacement map, and a specular map
// lights the rim. what changed is where the filter runs: on a live clone of the page
// inside the glass (css `filter`), not on `backdrop-filter`, because safari cannot run
// an svg filter as a backdrop. the picture is the same in both engines.

import {
  SURFACE_FNS,
  calculateRefractionProfile,
  generateSpecularRGBA,
  type SurfaceFnName,
} from './glass-physics'

export type GlassSpec = {
  radius: number
  bezel: number
  thickness: number
  ior: number
  surface?: SurfaceFnName
  /** width of the lit rim as a multiple of the bezel. the old pill used 2.5; a thin lens wants less */
  rim?: number
}

export type GlassMaps = {
  w: number
  h: number
  disp: string
  spec: string
  scale: number
}

function toUrl(w: number, h: number, data: Uint8ClampedArray): string {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) return ''
  const img = ctx.createImageData(w, h)
  img.data.set(data)
  ctx.putImageData(img, 0, 0)
  return c.toDataURL()
}

export function buildGlassMaps(w: number, h: number, spec: GlassSpec): GlassMaps | null {
  if (typeof document === 'undefined' || w < 2 || h < 2) return null
  const r = Math.max(1, Math.min(spec.radius, Math.floor(Math.min(w, h) / 2)))
  const bezel = Math.max(1, Math.min(spec.bezel, r - 1, Math.min(w, h) / 2 - 1))
  const profile = calculateRefractionProfile(
    spec.thickness, bezel, SURFACE_FNS[spec.surface ?? 'convex_squircle'], spec.ior, 128,
  )
  const maxDisp = Math.max(...Array.from(profile).map(Math.abs)) || 1

  // displacement: neutral grey means "do not move this pixel"; red and green carry x and y
  const d = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < d.length; i += 4) { d[i] = 128; d[i + 1] = 128; d[i + 2] = 0; d[i + 3] = 255 }
  const rSq = r * r, r1Sq = (r + 1) ** 2, rBSq = Math.max(r - bezel, 0) ** 2
  const wB = w - r * 2, hB = h - r * 2, S = profile.length
  for (let y1 = 0; y1 < h; y1++) {
    for (let x1 = 0; x1 < w; x1++) {
      const x = x1 < r ? x1 - r : x1 >= w - r ? x1 - r - wB : 0
      const y = y1 < r ? y1 - r : y1 >= h - r ? y1 - r - hB : 0
      const dSq = x * x + y * y
      if (dSq > r1Sq || dSq < rBSq) continue
      const dist = Math.sqrt(dSq)
      const op = dSq < rSq ? 1 : 1 - (dist - Math.sqrt(rSq)) / (Math.sqrt(r1Sq) - Math.sqrt(rSq))
      if (op <= 0 || dist === 0) continue
      const bi = Math.min((((r - dist) / bezel) * S) | 0, S - 1)
      const disp = profile[bi] || 0
      const idx = (y1 * w + x1) * 4
      d[idx] = (128 + (-(x / dist) * disp / maxDisp) * 127 * op + 0.5) | 0
      d[idx + 1] = (128 + (-(y / dist) * disp / maxDisp) * 127 * op + 0.5) | 0
    }
  }

  return {
    w, h,
    disp: toUrl(w, h, d),
    spec: toUrl(w, h, generateSpecularRGBA(w, h, r, bezel * (spec.rim ?? 2.5))),
    scale: maxDisp,
  }
}

// a linear ramp for feDisplacementMap: red rises left to right, green top to bottom, neutral at the centre,
// both measured against the image's width. displacing by it with scale s samples each pixel from
// s * (offset from centre) / width further out, which shrinks the picture about its centre.
// that is how the lens makes a real backdrop look smaller: a backdrop cannot be scaled directly.
export function buildRampMap(w: number, h: number): string {
  if (typeof document === 'undefined') return ''
  const d = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      d[i] = 127.5 + (255 * (x + 0.5 - w / 2)) / w
      d[i + 1] = 127.5 + (255 * (y + 0.5 - h / 2)) / w
      d[i + 3] = 255
    }
  }
  return toUrl(w, h, d)
}
