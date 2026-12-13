import type { Bounds, Point } from '../types'

export type MathView = { kind: 'math'; ox: number; oy: number; scale: number }
export type GridView = { kind: 'grid'; ox: number; oy: number; cell: number; n: number }
export type View = MathView | GridView

export function fitBounds(bounds: Bounds, cssW: number, cssH: number): MathView {
  const pad = 0.07
  const bw = Math.max(1e-9, bounds.maxX - bounds.minX)
  const bh = Math.max(1e-9, bounds.maxY - bounds.minY)
  const scale = Math.min((cssW * (1 - 2 * pad)) / bw, (cssH * (1 - 2 * pad)) / bh)
  const cx = (bounds.minX + bounds.maxX) / 2
  const cy = (bounds.minY + bounds.maxY) / 2
  return {
    kind: 'math',
    ox: cssW / 2 - cx * scale,
    oy: cssH / 2 + cy * scale,
    scale,
  }
}

export function fitGrid(n: number, cssW: number, cssH: number): GridView {
  const pad = 0.06
  const fit = Math.min(cssW * (1 - 2 * pad), cssH * (1 - 2 * pad)) / n
  const cell = fit >= 1 ? Math.floor(fit) : Math.max(fit, 0)
  const dest = cell * n
  return {
    kind: 'grid',
    ox: (cssW - dest) / 2,
    oy: (cssH - dest) / 2,
    cell,
    n,
  }
}

export function toCanvas(view: MathView, x: number, y: number): [number, number] {
  return [view.ox + x * view.scale, view.oy - y * view.scale]
}

export function fromCanvas(view: MathView, x: number, y: number): [number, number] {
  return [(x - view.ox) / view.scale, (view.oy - y) / view.scale]
}

export function screenBox(view: MathView, points: Point[]) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    const [x, y] = toCanvas(view, p.x, p.y)
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    size: Math.max(maxX - minX, maxY - minY),
  }
}
