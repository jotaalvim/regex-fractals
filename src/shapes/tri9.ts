import type { Point } from '../types'

/**
 * Equilateral triangle cut into 9 congruent copies (6 upright, 3 inverted).
 * Digits read row by row from the apex. Inside an inverted triangle, digit 1
 * still sits on that triangle’s own apex.
 */

type Tri = { ax: number; ay: number; lx: number; ly: number; rx: number; ry: number }

const SPECS: { d: string; i: number; j: number; up: boolean }[] = [
  { d: '1', i: 0, j: 0, up: true },
  { d: '2', i: 1, j: 0, up: true },
  { d: '3', i: 0, j: 0, up: false },
  { d: '4', i: 0, j: 1, up: true },
  { d: '5', i: 2, j: 0, up: true },
  { d: '6', i: 1, j: 0, up: false },
  { d: '7', i: 1, j: 1, up: true },
  { d: '8', i: 0, j: 1, up: false },
  { d: '9', i: 0, j: 2, up: true },
]

function root(): Tri {
  const h = Math.sqrt(3) / 2
  return { ax: 0, ay: (2 / 3) * h, lx: -0.5, ly: (-1 / 3) * h, rx: 0.5, ry: (-1 / 3) * h }
}

function at(t: Tri, i: number, j: number): Point {
  const a = (3 - i - j) / 3
  const l = i / 3
  const r = j / 3
  return {
    x: a * t.ax + l * t.lx + r * t.rx,
    y: a * t.ay + l * t.ly + r * t.ry,
  }
}

function fromSpec(t: Tri, spec: (typeof SPECS)[number]): Tri {
  if (spec.up) {
    const apex = at(t, spec.i, spec.j)
    const left = at(t, spec.i + 1, spec.j)
    const right = at(t, spec.i, spec.j + 1)
    return { ax: apex.x, ay: apex.y, lx: left.x, ly: left.y, rx: right.x, ry: right.y }
  }
  const apex = at(t, spec.i + 1, spec.j + 1)
  const left = at(t, spec.i + 1, spec.j)
  const right = at(t, spec.i, spec.j + 1)
  return { ax: apex.x, ay: apex.y, lx: left.x, ly: left.y, rx: right.x, ry: right.y }
}

function child(t: Tri, digit: string): Tri {
  const spec = SPECS[Math.max(0, digit.charCodeAt(0) - 49)]
  return fromSpec(t, spec)
}

function triangleOf(address: string): Tri {
  let t = root()
  for (let i = 0; i < address.length; i++) t = child(t, address[i])
  return t
}

export function tri9Polygon(address: string): Point[] {
  const t = triangleOf(address)
  return [
    { x: t.ax, y: t.ay },
    { x: t.lx, y: t.ly },
    { x: t.rx, y: t.ry },
  ]
}

export function tri9IndexAddress(index: number, depth: number): string {
  const chars = new Array<string>(depth)
  let n = index
  for (let i = depth - 1; i >= 0; i--) {
    chars[i] = String((n % 9) + 1)
    n = Math.floor(n / 9)
  }
  return chars.join('')
}

function bary(px: number, py: number, t: Tri): [number, number, number] | null {
  const den = (t.ly - t.ry) * (t.ax - t.rx) + (t.rx - t.lx) * (t.ay - t.ry)
  if (Math.abs(den) < 1e-15) return null
  const a = ((t.ly - t.ry) * (px - t.rx) + (t.rx - t.lx) * (py - t.ry)) / den
  const b = ((t.ry - t.ay) * (px - t.rx) + (t.ax - t.rx) * (py - t.ry)) / den
  return [a, b, 1 - a - b]
}

export function hitTri9(x: number, y: number, depth: number): string | null {
  let t = root()
  const start = bary(x, y, t)
  if (!start || start[0] < -1e-8 || start[1] < -1e-8 || start[2] < -1e-8) return null
  let addr = ''
  for (let level = 0; level < depth; level++) {
    const coords = bary(x, y, t)
    if (!coords) return addr || null
    let u = coords[1] * 3
    let v = coords[2] * 3
    if (u < 0) u = 0
    if (v < 0) v = 0
    let i = Math.floor(u + 1e-10)
    let j = Math.floor(v + 1e-10)
    if (i > 2) i = 2
    if (j > 2) j = 2
    if (i + j > 2) {
      if (i >= j && i > 0) i -= 1
      else if (j > 0) j -= 1
    }
    let fu = u - i
    let fv = v - j
    let up = fu + fv <= 1 + 1e-8
    if (!up && i + j > 1) up = true
    const spec = SPECS.find((item) => item.i === i && item.j === j && item.up === up) ?? SPECS[0]
    addr += spec.d
    t = fromSpec(t, spec)
  }
  return addr
}

export function tri9Bounds() {
  const t = root()
  const xs = [t.ax, t.lx, t.rx]
  const ys = [t.ay, t.ly, t.ry]
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

export function tri9Diagram(): { label: string; points: Point[] }[] {
  return SPECS.map((spec) => {
    const t = fromSpec(root(), spec)
    return {
      label: spec.d,
      points: [
        { x: t.ax, y: t.ay },
        { x: t.lx, y: t.ly },
        { x: t.rx, y: t.ry },
      ],
    }
  })
}
