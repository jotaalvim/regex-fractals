import type { Point } from '../types'

/**
 * Conway pinwheel: a 1–2–√5 right triangle split into five congruent copies at scale 1/√5.
 * Vertex roles: b is the right angle, a is the far end of the long leg, c the far end of the short leg.
 * Digits 1–5 follow the standard five-piece dissection (right-angle corner, long leg, middle, hinge, short leg).
 */

type Tri = { ax: number; ay: number; bx: number; by: number; cx: number; cy: number }

function mid(px: number, py: number, qx: number, qy: number): [number, number] {
  return [(px + qx) / 2, (py + qy) / 2]
}

function root(): Tri {
  return { ax: 0, ay: 0, bx: 2, by: 0, cx: 2, cy: 1 }
}

function asTri(p: Point, q: Point, r: Point): Tri {
  const pts = [p, q, r]
  for (let i = 0; i < 3; i++) {
    const b = pts[i]
    const u = pts[(i + 1) % 3]
    const v = pts[(i + 2) % 3]
    const dux = u.x - b.x
    const duy = u.y - b.y
    const dvx = v.x - b.x
    const dvy = v.y - b.y
    if (Math.abs(dux * dvx + duy * dvy) > 1e-8) continue
    const lu = Math.hypot(dux, duy)
    const lv = Math.hypot(dvx, dvy)
    if (lu >= lv) return { ax: u.x, ay: u.y, bx: b.x, by: b.y, cx: v.x, cy: v.y }
    return { ax: v.x, ay: v.y, bx: b.x, by: b.y, cx: u.x, cy: u.y }
  }
  return { ax: p.x, ay: p.y, bx: q.x, by: q.y, cx: r.x, cy: r.y }
}

function children(t: Tri): Tri[] {
  const hx = t.ax + 0.8 * (t.cx - t.ax)
  const hy = t.ay + 0.8 * (t.cy - t.ay)
  const [m1x, m1y] = mid(t.ax, t.ay, hx, hy)
  const [m2x, m2y] = mid(hx, hy, t.bx, t.by)
  const [m3x, m3y] = mid(t.ax, t.ay, t.bx, t.by)
  const raw: [Point, Point, Point][] = [
    [
      { x: t.bx, y: t.by },
      { x: hx, y: hy },
      { x: t.cx, y: t.cy },
    ],
    [
      { x: t.ax, y: t.ay },
      { x: m1x, y: m1y },
      { x: m3x, y: m3y },
    ],
    [
      { x: m1x, y: m1y },
      { x: hx, y: hy },
      { x: m2x, y: m2y },
    ],
    [
      { x: m3x, y: m3y },
      { x: m2x, y: m2y },
      { x: t.bx, y: t.by },
    ],
    [
      { x: m2x, y: m2y },
      { x: m3x, y: m3y },
      { x: m1x, y: m1y },
    ],
  ]
  return raw.map(([p, q, r]) => asTri(p, q, r))
}

function triangleOf(address: string): Tri {
  let t = root()
  for (let i = 0; i < address.length; i++) {
    const digit = address.charCodeAt(i) - 49
    const next = children(t)
    t = next[Math.max(0, Math.min(4, digit))]
  }
  return t
}

export function pinwheelPolygon(address: string): Point[] {
  const t = triangleOf(address)
  return [
    { x: t.ax, y: t.ay },
    { x: t.bx, y: t.by },
    { x: t.cx, y: t.cy },
  ]
}

export function pinwheelIndexAddress(index: number, depth: number): string {
  const chars = new Array<string>(depth)
  let n = index
  for (let i = depth - 1; i >= 0; i--) {
    chars[i] = String((n % 5) + 1)
    n = Math.floor(n / 5)
  }
  return chars.join('')
}

function sign(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  return (px - bx) * (ay - by) - (ax - bx) * (py - by)
}

function contains(t: Tri, x: number, y: number): boolean {
  const ab = sign(x, y, t.ax, t.ay, t.bx, t.by)
  const bc = sign(x, y, t.bx, t.by, t.cx, t.cy)
  const ca = sign(x, y, t.cx, t.cy, t.ax, t.ay)
  const neg = ab < -1e-10 || bc < -1e-10 || ca < -1e-10
  const pos = ab > 1e-10 || bc > 1e-10 || ca > 1e-10
  return !(neg && pos)
}

export function hitPinwheel(x: number, y: number, depth: number): string | null {
  let t = root()
  if (!contains(t, x, y)) return null
  let addr = ''
  for (let level = 0; level < depth; level++) {
    const next = children(t)
    let found = -1
    for (let i = 0; i < 5; i++) {
      if (contains(next[i], x, y)) {
        found = i
        break
      }
    }
    if (found < 0) found = 0
    addr += String(found + 1)
    t = next[found]
  }
  return addr
}

export function pinwheelBounds() {
  return { minX: 0, minY: 0, maxX: 2, maxY: 1 }
}

export function pinwheelDiagram(): { label: string; points: Point[] }[] {
  return children(root()).map((t, i) => ({
    label: String(i + 1),
    points: [
      { x: t.ax, y: t.ay },
      { x: t.bx, y: t.by },
      { x: t.cx, y: t.cy },
    ],
  }))
}
