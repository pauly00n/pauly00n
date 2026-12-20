// the motion of the lens, as plain numbers. nothing here touches the page.
//
// four things move, each on its own spring, each chasing a target:
//   x      where the lens is along the bar        -> tx
//   lift   0 flat on the bar, 1 held up           -> tl
//   sx,sy  the lens's width and height (as a multiple of the tab it is over), from lift and speed
//   tug    how far the whole bar is pulled aside  -> tt

import { LENS_GROW, LENS_H, TAB_W, TAB_H, FOLLOW, SETTLE, LIFT, JELLY, TUG_SPRING, STRETCH_PER_SPEED, STRETCH_MAX, type Spring } from './config'

const GROW_X = LENS_GROW / TAB_W    // how much wider the held lens is than a tab, as a share of the average tab
const GROW_Y = LENS_H / TAB_H - 1

export type Motion = {
  x: number; vx: number; tx: number
  lift: number; vl: number; tl: number
  sx: number; vsx: number; sy: number; vsy: number
  tug: number; vt: number; tt: number
  drag: boolean          // true while the pointer is down
}

/** a lens at rest on position x */
export const startAt = (x: number): Motion => ({
  x, vx: 0, tx: x, lift: 0, vl: 0, tl: 0, sx: 1, vsx: 0, sy: 1, vsy: 0, tug: 0, vt: 0, tt: 0, drag: false,
})

/** one spring, one small step in time: returns the new [position, velocity] */
function pull(pos: number, vel: number, target: number, [stiffness, damping]: Spring, h: number): [number, number] {
  const v = vel + (-stiffness * (pos - target) - damping * vel) * h
  return [pos + v * h, v]
}

/** moves everything forward by dt seconds */
export function step(m: Motion, dt: number) {
  // two half steps: stiff springs go unstable if a step is too long
  for (let i = 0; i < 2; i++) {
    const h = dt / 2
    ;[m.x, m.vx] = pull(m.x, m.vx, m.tx, m.drag ? FOLLOW : SETTLE, h)
    ;[m.lift, m.vl] = pull(m.lift, m.vl, m.tl, LIFT, h)
    ;[m.tug, m.vt] = pull(m.tug, m.vt, m.tt, TUG_SPRING, h)
    // a moving lens stretches along its path and thins across it
    const stretch = Math.min(Math.abs(m.vx) * STRETCH_PER_SPEED, STRETCH_MAX)
    ;[m.sx, m.vsx] = pull(m.sx, m.vsx, (1 + GROW_X * m.lift) * (1 + stretch), JELLY, h)
    ;[m.sy, m.vsy] = pull(m.sy, m.vsy, (1 + GROW_Y * m.lift) * (1 - stretch * 0.5), JELLY, h)
  }
}

/** puts everything exactly on its target, with no motion left */
export function settle(m: Motion) {
  m.x = m.tx; m.lift = m.tl; m.tug = m.tt
  m.sx = 1 + GROW_X * m.tl; m.sy = 1 + GROW_Y * m.tl
  m.vx = m.vl = m.vt = m.vsx = m.vsy = 0
}

/** true once nothing is visibly moving, so the animation can stop */
export function atRest(m: Motion): boolean {
  const near = (a: number, b: number, by: number) => Math.abs(a - b) < by
  return !m.drag
    && near(m.x, m.tx, 0.05) && near(m.vx, 0, 2)
    && near(m.lift, m.tl, 0.002) && near(m.vl, 0, 0.02)
    && near(m.tug, m.tt, 0.02) && near(m.vt, 0, 0.5)
    && near(m.sx, 1 + GROW_X * m.tl, 0.002) && near(m.vsx, 0, 0.01)
    && near(m.sy, 1 + GROW_Y * m.tl, 0.002) && near(m.vsy, 0, 0.01)
}
