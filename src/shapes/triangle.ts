import type { Point } from '../types'

/**
 * Equilateral triangle, midpoint subdivision.
 * Local frame (apex, left base, right base):
 *   1 shares the apex, 2 the left base corner, 3 the right, 4 the inverted middle.
 * For an upward root, that is top / bottom-left / bottom-right / inverted center.
 */

type Tri = {
  ax: number
  ay: number
  lx: number
  ly: number
  rx: number
  ry: number
}

function mid(x1: number, y1: number, x2: number, y2: number): [number, number] {
  return [(x1 + x2) / 2, (y1 + y2) / 2]
}

export function rootTriangle(): Tri {
  const h = Math.sqrt(3) / 2
  return {
    ax: 0,
    ay: (2 / 3) * h,
    lx: -0.5,
    ly: (-1 / 3) * h,
    rx: 0.5,
    ry: (-1 / 3) * h,
  }
}

function child(t: Tri, digit: string): Tri {
  const [alx, aly] = mid(t.ax, t.ay, t.lx, t.ly)
  const [arx, ary] = mid(t.ax, t.ay, t.rx, t.ry)
  const [lrx, lry] = mid(t.lx, t.ly, t.rx, t.ry)
  switch (digit) {
    case '1':
      return { ax: t.ax, ay: t.ay, lx: alx, ly: aly, rx: arx, ry: ary }
    case '2':
      return { ax: alx, ay: aly, lx: t.lx, ly: t.ly, rx: lrx, ry: lry }
    case '3':
      return { ax: arx, ay: ary, lx: lrx, ly: lry, rx: t.rx, ry: t.ry }
    default:
      return { ax: lrx, ay: lry, lx: alx, ly: aly, rx: arx, ry: ary }
  }
}

export function triangleOf(address: string): Tri {
  let t = rootTriangle()
  for (let i = 0; i < address.length; i++) t = child(t, address[i])
  return t
}

export function trianglePolygon(address: string): Point[] {
  const t = triangleOf(address)
  return [
    { x: t.ax, y: t.ay },
    { x: t.lx, y: t.ly },
    { x: t.rx, y: t.ry },
  ]
}

export function triangleIndexAddress(index: number, depth: number): string {
  const chars = new Array<string>(depth)
  let n = index
  for (let i = depth - 1; i >= 0; i--) {
    chars[i] = String((n % 4) + 1)
    n = Math.floor(n / 4)
  }
  return chars.join('')
}

function bary(px: number, py: number, t: Tri): [number, number, number] | null {
  const den = (t.ly - t.ry) * (t.ax - t.rx) + (t.rx - t.lx) * (t.ay - t.ry)
  if (Math.abs(den) < 1e-15) return null
  const a = ((t.ly - t.ry) * (px - t.rx) + (t.rx - t.lx) * (py - t.ry)) / den
  const b = ((t.ry - t.ay) * (px - t.rx) + (t.ax - t.rx) * (py - t.ry)) / den
  const c = 1 - a - b
  return [a, b, c]
}

export function hitTriangle(x: number, y: number, depth: number): string | null {
  const root = rootTriangle()
  const coords = bary(x, y, root)
  if (!coords) return null
  let a = coords[0]
  let b = coords[1]
  let c = coords[2]
  const eps = 1e-8
  if (a < -eps || b < -eps || c < -eps) return null
  let addr = ''
  for (let i = 0; i < depth; i++) {
    let digit: string
    let na: number
    let nb: number
    let nc: number
    if (a >= 0.5) {
      digit = '1'
      na = 2 * a - 1
      nb = 2 * b
      nc = 2 * c
    } else if (b >= 0.5) {
      digit = '2'
      na = 2 * a
      nb = 2 * b - 1
      nc = 2 * c
    } else if (c >= 0.5) {
      digit = '3'
      na = 2 * a
      nb = 2 * b
      nc = 2 * c - 1
    } else {
      digit = '4'
      na = 1 - 2 * a
      nb = 1 - 2 * c
      nc = 1 - 2 * b
    }
    addr += digit
    a = na
    b = nb
    c = nc
  }
  return addr
}

export function triangleBounds() {
  const t = rootTriangle()
  const xs = [t.ax, t.lx, t.rx]
  const ys = [t.ay, t.ly, t.ry]
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  }
}
