// the svg filter that makes an element look like glass. it is a recipe of steps; each step
// takes a picture and hands a new one to the next:
//
//   (shrink)  native lens only: make the picture smaller about its centre
//   blur      frost it
//   bend      move pixels near the rim, by the displacement map. with `fringe`, red, green and
//             blue are moved by slightly different amounts, which gives a colour edge
//   light     lay the specular map over the rim
//
// the maps come from lib/glass-maps.ts.

import type { GlassMaps } from '@/lib/glass-maps'

// colour matrices that keep one colour channel and throw away the other two
const ONLY = ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0']

type Props = {
  id: string
  maps: GlassMaps
  blur: number
  specular: number      // how bright the rim light is, 0 to 1
  saturation: number    // how much colour the rim light keeps
  fringe?: number       // colour edge: how differently red and blue bend, as a fraction
  ramp?: string         // native lens only: a ramp map. the scale of the shrink is set each frame by paint.ts
  margin?: number       // native lens only: the filtered element is this much bigger than the glass on every side
}

export function GlassFilter({ id, maps, blur, specular, saturation, fringe = 0, ramp, margin = 0 }: Props) {
  // safari only places a map when x, y, width and height are all given
  const placed = { x: margin, y: margin, width: maps.w, height: maps.h, preserveAspectRatio: 'none' as const, 'data-map': 'rim' }
  const bend = (scale: number, result: string) =>
    <feDisplacementMap in="blurred" in2="disp" scale={scale} xChannelSelector="R" yChannelSelector="G" result={result} />

  return (
    <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      {ramp && (
        <>
          <feImage href={ramp} xlinkHref={ramp} x={0} y={0} width={maps.w + margin * 2} height={maps.h + margin * 2} preserveAspectRatio="none" data-map="ramp" result="ramp" />
          <feDisplacementMap in="SourceGraphic" in2="ramp" scale={0} xChannelSelector="R" yChannelSelector="G" data-map="shrink" result="shrunk" />
        </>
      )}
      <feGaussianBlur in={ramp ? 'shrunk' : 'SourceGraphic'} stdDeviation={blur} result="blurred" />
      <feImage href={maps.disp} xlinkHref={maps.disp} {...placed} result="disp" />
      {fringe > 0 ? (
        <>
          {bend(maps.scale * (1 - fringe), 'bent_r')}<feColorMatrix in="bent_r" type="matrix" values={ONLY[0]} result="only_r" />
          {bend(maps.scale, 'bent_g')}<feColorMatrix in="bent_g" type="matrix" values={ONLY[1]} result="only_g" />
          {bend(maps.scale * (1 + fringe), 'bent_b')}<feColorMatrix in="bent_b" type="matrix" values={ONLY[2]} result="only_b" />
          <feBlend in="only_r" in2="only_g" mode="screen" result="rg" />
          <feBlend in="rg" in2="only_b" mode="screen" result="bent" />
        </>
      ) : bend(maps.scale, 'bent')}
      <feColorMatrix in="bent" type="saturate" values={String(saturation)} result="bent_sat" />
      <feImage href={maps.spec} xlinkHref={maps.spec} {...placed} result="spec" />
      <feComposite in="bent_sat" in2="spec" operator="in" result="spec_lit" />
      <feComponentTransfer in="spec" result="spec_soft"><feFuncA type="linear" slope={specular} /></feComponentTransfer>
      <feBlend in="spec_lit" in2="bent" mode="normal" result="lit" />
      <feBlend in="spec_soft" in2="lit" mode="normal" />
    </filter>
  )
}
