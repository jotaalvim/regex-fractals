import type { Point } from '../types'

/**
 * Golden pentaflake. Six children at scale 1/(1+φ) = (3−√5)/2:
 * digits 1–5 sit on the parent's vertices, same orientation;
 * digit 0 is the concentric pentagon rotated 180°.
 */

export const PENTA_SCALE = (3 - Math.sqrt(5)) / 2

export type Pen = { cx: number; cy: number; r: number; rot: number }

export function rootPentagon(): Pen {
  return { cx: 0, cy: 0, r: 1, rot: Math.PI / 2 }
}

export function childPentagon(p: Pen, digit: string): Pen {
  const r = p.r * PENTA_SCALE
  if (digit === '0') {
    return { cx: p.cx, cy: p.cy, r, rot: p.rot + Math.PI }
  }
  const k = digit.charCodeAt(0) - 49
  const ang = p.rot + k * ((2 * Math.PI) / 5)
  const dist = p.r - r
  return {
    cx: p.cx + dist * Math.cos(ang),
    cy: p.cy + dist * Math.sin(ang),
    r,
    rot: p.rot,
  }
}

export function pentagonOf(address: string): Pen {
  let p = rootPentagon()
  for (let i = 0; i < address.length; i++) p = childPentagon(p, address[i])
  return p
}

export function pentagonVertices(p: Pen): Point[] {
  const points: Point[] = []
  for (let i = 0; i < 5; i++) {
    const a = p.rot + i * ((2 * Math.PI) / 5)
    points.push({ x: p.cx + p.r * Math.cos(a), y: p.cy + p.r * Math.sin(a) })
  }
  return points
}

export function pentagonPolygon(address: string): Point[] {
  return pentagonVertices(pentagonOf(address))
}

export function pointInConvex(x: number, y: number, v: Point[]): boolean {
  let sign = 0
  for (let i = 0; i < v.length; i++) {
    const j = (i + 1) % v.length
    const cross = (v[j].x - v[i].x) * (y - v[i].y) - (v[j].y - v[i].y) * (x - v[i].x)
    if (Math.abs(cross) <= 1e-12) continue
    const s = cross > 0 ? 1 : -1
    if (sign === 0) sign = s
    else if (s !== sign) return false
  }
  return true
}

const CHILD_ORDER = ['1', '2', '3', '4', '5', '0']

export function hitPentagon(x: number, y: number, depth: number): string | null {
  let p = rootPentagon()
  let addr = ''
  for (let level = 0; level < depth; level++) {
    let found: string | null = null
    for (let i = 0; i < CHILD_ORDER.length; i++) {
      const digit = CHILD_ORDER[i]
      const child = childPentagon(p, digit)
      if (pointInConvex(x, y, pentagonVertices(child))) {
        found = digit
        p = child
        break
      }
    }
    if (!found) return null
    addr += found
  }
  return addr
}

export function pentagonIndexAddress(index: number, depth: number): string {
  const chars = new Array<string>(depth)
  let n = index
  for (let i = depth - 1; i >= 0; i--) {
    chars[i] = String(n % 6)
    n = Math.floor(n / 6)
  }
  return chars.join('')
}

export function pentagonBounds() {
  const v = pentagonVertices(rootPentagon())
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of v) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY }
}
