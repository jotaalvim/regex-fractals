import type { Point } from '../types'

/**
 * Penrose tiling by Robinson triangle inflation.
 * Depth 1 is a decagonal sun of 10 acute triangles, digits 0–9, alternating handedness.
 * An acute triangle splits into two acute children and one obtuse child (digits 1–3);
 * an obtuse triangle splits into one acute and one obtuse (digits 1–2).
 */

const PHI = (1 + Math.sqrt(5)) / 2

type Kind = 'A' | 'O'

type Robinson = { ax: number; ay: number; bx: number; by: number; cx: number; cy: number; kind: Kind }

const memo = new Map<string, number>()

function leaves(kind: Kind, levels: number): number {
  if (levels <= 0) return 1
  const key = kind + levels
  const hit = memo.get(key)
  if (hit !== undefined) return hit
  const n =
    kind === 'A'
      ? 2 * leaves('A', levels - 1) + leaves('O', levels - 1)
      : leaves('A', levels - 1) + leaves('O', levels - 1)
  memo.set(key, n)
  return n
}

export function penroseCount(depth: number): number {
  return 10 * leaves('A', Math.max(0, depth - 1))
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by)
}

function pack(p: Point, q: Point, r: Point, winding: number): Robinson {
  const sides = [
    { apex: p, b: q, c: r, len: dist(q.x, q.y, r.x, r.y) },
    { apex: q, b: r, c: p, len: dist(r.x, r.y, p.x, p.y) },
    { apex: r, b: p, c: q, len: dist(p.x, p.y, q.x, q.y) },
  ]
  sides.sort((a, b) => a.len - b.len)
  const closerShort = Math.abs(sides[0].len - sides[1].len) <= Math.abs(sides[1].len - sides[2].len)
  const base = closerShort ? sides[2] : sides[0]
  const equal = closerShort ? (sides[0].len + sides[1].len) / 2 : (sides[1].len + sides[2].len) / 2
  const apex = base.apex
  let b = base.b
  let c = base.c
  const cross = (b.x - apex.x) * (c.y - apex.y) - (b.y - apex.y) * (c.x - apex.x)
  if (cross * winding < 0) {
    const swap = b
    b = c
    c = swap
  }
  return {
    ax: apex.x,
    ay: apex.y,
    bx: b.x,
    by: b.y,
    cx: c.x,
    cy: c.y,
    kind: base.len < equal ? 'A' : 'O',
  }
}

function windingOf(t: Robinson): number {
  const cross = (t.bx - t.ax) * (t.cy - t.ay) - (t.by - t.ay) * (t.cx - t.ax)
  return cross >= 0 ? 1 : -1
}

function lerp(ax: number, ay: number, bx: number, by: number, t: number): Point {
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t }
}

function split(t: Robinson): Robinson[] {
  const wind = windingOf(t)
  if (t.kind === 'A') {
    const p = lerp(t.ax, t.ay, t.bx, t.by, 1 / PHI)
    const q = lerp(t.ax, t.ay, t.cx, t.cy, 1 / PHI)
    return [
      pack({ x: t.ax, y: t.ay }, p, q, wind),
      pack({ x: t.cx, y: t.cy }, p, { x: t.bx, y: t.by }, wind),
      pack(q, { x: t.cx, y: t.cy }, p, wind),
    ]
  }
  const p = lerp(t.bx, t.by, t.cx, t.cy, 1 / PHI)
  return [
    pack({ x: t.bx, y: t.by }, { x: t.ax, y: t.ay }, p, wind),
    pack(p, { x: t.ax, y: t.ay }, { x: t.cx, y: t.cy }, wind),
  ]
}

function sun(): Robinson[] {
  const tris: Robinson[] = []
  for (let k = 0; k < 10; k++) {
    const a0 = (k * Math.PI) / 5
    const a1 = ((k + 1) * Math.PI) / 5
    const b = { x: PHI * Math.cos(a0), y: PHI * Math.sin(a0) }
    const c = { x: PHI * Math.cos(a1), y: PHI * Math.sin(a1) }
    const apex = { x: 0, y: 0 }
    tris.push(k % 2 === 0 ? pack(apex, b, c, 1) : pack(apex, c, b, -1))
  }
  return tris
}

const roots = sun()

function triangleOf(address: string): Robinson {
  let t = roots[address.charCodeAt(0) - 48] ?? roots[0]
  for (let i = 1; i < address.length; i++) {
    const kids = split(t)
    const index = address.charCodeAt(i) - 49
    t = kids[Math.max(0, Math.min(kids.length - 1, index))]
  }
  return t
}

export function penrosePolygon(address: string): Point[] {
  const t = triangleOf(address)
  return [
    { x: t.ax, y: t.ay },
    { x: t.bx, y: t.by },
    { x: t.cx, y: t.cy },
  ]
}

export function penroseIndexAddress(index: number, depth: number): string {
  const per = leaves('A', Math.max(0, depth - 1))
  const root = Math.min(9, Math.floor(index / per))
  let rest = index - root * per
  let addr = String(root)
  let kind: Kind = 'A'
  for (let level = depth - 1; level > 0; level--) {
    const spec: Kind[] = kind === 'A' ? ['A', 'A', 'O'] : ['A', 'O']
    let chosen = 0
    for (let i = 0; i < spec.length; i++) {
      const n = leaves(spec[i], level - 1)
      if (rest < n) {
        chosen = i
        break
      }
      rest -= n
      chosen = i
    }
    addr += String(chosen + 1)
    kind = spec[chosen]
  }
  return addr
}

function contains(t: Robinson, x: number, y: number): boolean {
  const c1 = (t.bx - t.ax) * (y - t.ay) - (t.by - t.ay) * (x - t.ax)
  const c2 = (t.cx - t.bx) * (y - t.by) - (t.cy - t.by) * (x - t.bx)
  const c3 = (t.ax - t.cx) * (y - t.cy) - (t.ay - t.cy) * (x - t.cx)
  const neg = c1 < -1e-9 || c2 < -1e-9 || c3 < -1e-9
  const pos = c1 > 1e-9 || c2 > 1e-9 || c3 > 1e-9
  return !(neg && pos)
}

export function hitPenrose(x: number, y: number, depth: number): string | null {
  let found = -1
  for (let i = 0; i < 10; i++) {
    if (contains(roots[i], x, y)) {
      found = i
      break
    }
  }
  if (found < 0) return null
  let t = roots[found]
  let addr = String(found)
  for (let level = 1; level < depth; level++) {
    const kids = split(t)
    let next = 0
    for (let i = 0; i < kids.length; i++) {
      if (contains(kids[i], x, y)) {
        next = i
        break
      }
    }
    addr += String(next + 1)
    t = kids[next]
  }
  return addr
}

export function penroseBounds() {
  return { minX: -PHI, minY: -PHI, maxX: PHI, maxY: PHI }
}

export function penroseDiagram(): { label: string; points: Point[] }[] {
  return roots.map((t, i) => ({
    label: String(i),
    points: [
      { x: t.ax, y: t.ay },
      { x: t.bx, y: t.by },
      { x: t.cx, y: t.cy },
    ],
  }))
}
