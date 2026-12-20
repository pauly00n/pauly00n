// the pictures the glass filter reads. an svg filter cannot do optics on its own; it can only
// move pixels by amounts it reads out of an image. so the optics are done here, once, and
// baked into images:
//
//   displacement map  for every pixel of the glass, how far to move the pixel behind it
//   specular map      where the rim of the glass catches light
//   ramp map          a plain gradient that shrinks a picture about its centre
//
// the lens maths (a ray bent through a rounded bezel by snell's law) is from the old site's glass pill.

export type GlassSpec = {
  radius: number      // corner radius of the glass, css px
  bezel: number       // width of the curved band inside the edge, where bending happens
  thickness: number   // how thick the glass is: thicker bends more
  ior: number         // index of refraction: higher bends more
  rim?: number        // width of the lit rim, as a multiple of the bezel (default 2.5)
  res?: number        // map pixels per css pixel (default 1; 2 is smoother)
  maxBend?: number    // use a gentle bend that moves the edge pixel this far, css px (default: the real, steep one)
}

export type GlassMaps = { w: number; h: number; disp: string; spec: string; scale: number }

// the height of the glass surface across the bezel: 0 at the outer edge, 1 where it goes flat
const surface = (x: number) => Math.pow(1 - Math.pow(1 - x, 4), 0.25)

/** turns raw rgba bytes into a png data url the filter can load */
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

/** how far a pixel is pushed sideways at each step across the bezel, edge first. snell's law, 128 samples. */
function bendProfile(spec: GlassSpec, bezel: number): Float64Array {
  const eta = 1 / spec.ior
  const profile = new Float64Array(128)
  for (let i = 0; i < profile.length; i++) {
    const x = i / profile.length
    const y = surface(x)
    const slope = (surface(x + 0.0001) - y) / 0.0001
    const len = Math.sqrt(slope * slope + 1)
    const nx = -slope / len, ny = -1 / len            // the surface normal at this point
    const k = 1 - eta * eta * (1 - ny * ny)
    if (k < 0) continue                               // total internal reflection: no ray gets through
    const sq = Math.sqrt(k)
    const rx = -(eta * ny + sq) * nx, ry = eta - (eta * ny + sq) * ny   // the bent ray
    profile[i] = rx * ((y * bezel + spec.thickness) / ry)               // where it lands, sideways
  }
  // the real profile is very steep at the edge: it squeezes many pixels into one, and a filter that squeezes
  // that hard draws stair steps. with maxBend the profile is replaced by a smooth curve of the same kind
  // (most at the edge, none at the inner side of the bezel) that never squeezes more than about 2.5 to 1.
  if (spec.maxBend) for (let i = 0; i < profile.length; i++) profile[i] = spec.maxBend * (1 - i / profile.length) ** 2
  return profile
}

/** for a point in a w by h pill, its offset from the centre of the nearest rounded corner (0 on the flat middle) */
function cornerOffset(x: number, y: number, w: number, h: number, r: number): [number, number] {
  return [x < r ? x - r : x > w - r ? x - (w - r) : 0, y < r ? y - r : y > h - r ? y - (h - r) : 0]
}

/** the displacement map: grey means "leave this pixel alone"; red and green carry the x and y push */
function displacementMap(w: number, h: number, r: number, bezel: number, profile: Float64Array, max: number, res: number): string {
  const W = w * res, H = h * res, S = profile.length
  const d = new Uint8ClampedArray(W * H * 4)
  for (let i = 0; i < d.length; i += 4) { d[i] = 128; d[i + 1] = 128; d[i + 2] = 0; d[i + 3] = 255 }
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const [x, y] = cornerOffset((X + 0.5) / res, (Y + 0.5) / res, w, h, r)
      const dist = Math.sqrt(x * x + y * y)
      if (dist === 0 || dist > r + 1 || dist < r - bezel) continue
      const edge = dist < r ? 1 : 1 - (dist - r)      // fades out over the last pixel so the edge is not jagged
      if (edge <= 0) continue
      // read the profile between its samples, so neighbouring pixels differ smoothly
      const t = Math.max(0, Math.min(S - 1.001, ((r - dist) / bezel) * S))
      const i0 = Math.floor(t), f = t - i0
      const bend = (profile[i0] || 0) * (1 - f) + (profile[Math.min(i0 + 1, S - 1)] || 0) * f
      const i = (Y * W + X) * 4
      d[i] = 128 + (-(x / dist) * bend / max) * 127 * edge + 0.5
      d[i + 1] = 128 + (-(y / dist) * bend / max) * 127 * edge + 0.5
    }
  }
  return toUrl(W, H, d)
}

/** the specular map: white along the rim, brightest where the rim faces the light (which comes from 60 degrees) */
function specularMap(w: number, h: number, r: number, rim: number): string {
  const d = new Uint8ClampedArray(w * h * 4)
  const lx = Math.cos(Math.PI / 3), ly = Math.sin(Math.PI / 3)
  const rSq = r * r, outerSq = (r + 1) ** 2, innerSq = Math.max(r - rim, 0) ** 2
  for (let y1 = 0; y1 < h; y1++) {
    for (let x1 = 0; x1 < w; x1++) {
      const x = x1 < r ? x1 - r : x1 >= w - r ? x1 - r - (w - r * 2) : 0
      const y = y1 < r ? y1 - r : y1 >= h - r ? y1 - r - (h - r * 2) : 0
      const dSq = x * x + y * y
      if (dSq > outerSq || dSq < innerSq) continue
      const dist = Math.sqrt(dSq)
      const edge = dSq < rSq ? 1 : 1 - (dist - Math.sqrt(rSq)) / (Math.sqrt(outerSq) - Math.sqrt(rSq))
      if (edge <= 0 || dist === 0) continue
      const facing = Math.abs((x / dist) * lx + (-y / dist) * ly)
      const light = facing * Math.sqrt(Math.max(0, 1 - (1 - (r - dist)) ** 2))
      const v = Math.max(0, Math.min(255, (255 * light) | 0))
      const i = (y1 * w + x1) * 4
      d[i] = d[i + 1] = d[i + 2] = v
      d[i + 3] = Math.max(0, Math.min(255, (v * light * edge) | 0))
    }
  }
  return toUrl(w, h, d)
}

/** everything one piece of glass needs: its two maps, and the scale that turns map values back into pixels */
export function buildGlassMaps(w: number, h: number, spec: GlassSpec): GlassMaps | null {
  if (typeof document === 'undefined' || w < 2 || h < 2) return null
  const r = Math.max(1, Math.min(spec.radius, Math.floor(Math.min(w, h) / 2)))
  const bezel = Math.max(1, Math.min(spec.bezel, r - 1, Math.min(w, h) / 2 - 1))
  const profile = bendProfile(spec, bezel)
  const max = Math.max(...Array.from(profile).map(Math.abs)) || 1
  return {
    w, h,
    disp: displacementMap(w, h, r, bezel, profile, max, Math.max(1, Math.round(spec.res ?? 1))),
    spec: specularMap(w, h, r, bezel * (spec.rim ?? 2.5)),
    scale: max,
  }
}

/** 0 at 0, 1 at 1, level at both ends */
const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * c * (c * (c * 6 - 15) + 10) }

/** a gradient map: red rises left to right, green top to bottom, grey at the centre. displacing a picture by it
    pulls every pixel in from further out, which makes the picture smaller about its centre. the native lens
    uses it because a backdrop cannot be scaled any other way.
    the up-and-down pull fades to nothing over the last `taper` px before each end of the lens, which sits
    `inset` px inside the map. so the bar looks thinner in the middle of the lens, and its edge glides back
    out to meet the real bar at the lens's ends, with no step. `ends` says which ends fade: where the bar
    itself stops under the lens there is nothing to meet, so that end does not fade. */
export function buildRampMap(w: number, h: number, inset = 0, taper = 0, ends: 'both' | 'left' | 'right' = 'both'): string {
  if (typeof document === 'undefined') return ''
  const d = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const dx = x + 0.5 - w / 2, dy = y + 0.5 - h / 2
      const fades = ends === 'both' || (ends === 'left') === (dx < 0)
      const fromEnd = fades ? w / 2 - inset - Math.abs(dx) : Infinity
      d[i] = 127.5 + (255 * dx) / w
      d[i + 1] = 127.5 + (255 * dy * (taper > 0 ? ease(fromEnd / taper) : 1)) / w
      d[i + 3] = 255
    }
  }
  return toUrl(w, h, d)
}
