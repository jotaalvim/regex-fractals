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

function tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, kind: Kind): Robinson {
  return { ax, ay, bx, by, cx, cy, kind }
}

/**
 * Robinson deflation. A is the apex (36° on an acute triangle, 108° on an obtuse one).
 * B and C keep matching-rule order: an acute triangle cuts both long edges at 1/φ from A,
 * and an obtuse triangle cuts its base at 1/φ from B toward C.
 * Swapping B and C to force a winding would move that cut and leave T-junctions on shared edges.
 */
function split(t: Robinson): Robinson[] {
  if (t.kind === 'A') {
    const px = t.ax + (t.bx - t.ax) / PHI
    const py = t.ay + (t.by - t.ay) / PHI
    const qx = t.ax + (t.cx - t.ax) / PHI
    const qy = t.ay + (t.cy - t.ay) / PHI
    return [
      tri(t.ax, t.ay, qx, qy, px, py, 'A'),
      tri(t.cx, t.cy, px, py, t.bx, t.by, 'A'),
      tri(qx, qy, t.cx, t.cy, px, py, 'O'),
    ]
  }
  const px = t.bx + (t.cx - t.bx) / PHI
  const py = t.by + (t.cy - t.by) / PHI
  return [tri(t.bx, t.by, px, py, t.ax, t.ay, 'A'), tri(px, py, t.cx, t.cy, t.ax, t.ay, 'O')]
}

function sun(): Robinson[] {
  const tris: Robinson[] = []
  for (let k = 0; k < 10; k++) {
    const a0 = (k * Math.PI) / 5
    const a1 = ((k + 1) * Math.PI) / 5
    const v0x = PHI * Math.cos(a0)
    const v0y = PHI * Math.sin(a0)
    const v1x = PHI * Math.cos(a1)
    const v1y = PHI * Math.sin(a1)
    // Alternate handedness so each radius shared by two slices is cut from the center.
    tris.push(k % 2 === 0 ? tri(0, 0, v0x, v0y, v1x, v1y, 'A') : tri(0, 0, v1x, v1y, v0x, v0y, 'A'))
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
