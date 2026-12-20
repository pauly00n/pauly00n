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
  /** pixels of map per css pixel. 2 gives the filter a smoother field to read, so bent edges stair-step less */
  res?: number
  /** cap on how far any pixel is moved, in css px. the raw profile spikes at the very rim, which shows as speckle */
  maxBend?: number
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
  if (spec.maxBend) for (let i = 0; i < profile.length; i++) profile[i] = Math.max(-spec.maxBend, Math.min(spec.maxBend, profile[i]))
  const maxDisp = Math.max(...Array.from(profile).map(Math.abs)) || 1

  // displacement: neutral grey means "do not move this pixel"; red and green carry x and y.
  // the map is drawn at `res` map pixels per css pixel and sampled at pixel centres.
  const res = Math.max(1, Math.round(spec.res ?? 1))
  const W = w * res, H = h * res
  const d = new Uint8ClampedArray(W * H * 4)
  for (let i = 0; i < d.length; i += 4) { d[i] = 128; d[i + 1] = 128; d[i + 2] = 0; d[i + 3] = 255 }
  const S = profile.length
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const x1 = (X + 0.5) / res, y1 = (Y + 0.5) / res
      const x = x1 < r ? x1 - r : x1 > w - r ? x1 - (w - r) : 0
      const y = y1 < r ? y1 - r : y1 > h - r ? y1 - (h - r) : 0
      const dist = Math.sqrt(x * x + y * y)
      if (dist === 0 || dist > r + 1 || dist < r - bezel) continue
      const op = dist < r ? 1 : 1 - (dist - r)
      if (op <= 0) continue
      // read the profile between its samples, so neighbouring pixels differ smoothly
      const t = Math.max(0, Math.min(S - 1.001, ((r - dist) / bezel) * S))
      const i0 = Math.floor(t), fr = t - i0
      const disp = (profile[i0] || 0) * (1 - fr) + (profile[Math.min(i0 + 1, S - 1)] || 0) * fr
      const idx = (Y * W + X) * 4
      d[idx] = 128 + (-(x / dist) * disp / maxDisp) * 127 * op + 0.5
      d[idx + 1] = 128 + (-(y / dist) * disp / maxDisp) * 127 * op + 0.5
    }
  }

  return {
    w, h,
    disp: toUrl(W, H, d),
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
