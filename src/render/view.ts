import type { Bounds, Point } from '../types'

export type MathView = { kind: 'math'; ox: number; oy: number; scale: number }
export type GridView = { kind: 'grid'; ox: number; oy: number; cell: number; n: number }
export type View = MathView | GridView

/** Pixels kept clear at the bottom of the canvas for the address readout. */
function drawingBox(cssW: number, cssH: number) {
  const reserve = Math.min(84, cssH * 0.1)
  return { w: cssW, h: Math.max(1, cssH - reserve) }
}

export function fitBounds(bounds: Bounds, cssW: number, cssH: number): MathView {
  const pad = 0.06
  const box = drawingBox(cssW, cssH)
  const bw = Math.max(1e-9, bounds.maxX - bounds.minX)
  const bh = Math.max(1e-9, bounds.maxY - bounds.minY)
  const scale = Math.min((box.w * (1 - 2 * pad)) / bw, (box.h * (1 - 2 * pad)) / bh)
  const cx = (bounds.minX + bounds.maxX) / 2
  const cy = (bounds.minY + bounds.maxY) / 2
  return {
    kind: 'math',
    ox: box.w / 2 - cx * scale,
    oy: box.h / 2 + cy * scale,
    scale,
  }
}

export function fitGrid(n: number, cssW: number, cssH: number): GridView {
  const pad = 0.05
  const box = drawingBox(cssW, cssH)
  const fit = Math.min(box.w * (1 - 2 * pad), box.h * (1 - 2 * pad)) / n
  // Fractional cells keep the grid filling the box. Flooring to whole pixels
  // made depth 9 smaller than depth 8 (512px vs 768px in an ~800px box).
  const cell = Math.max(fit, 0)
  const dest = cell * n
  return {
    kind: 'grid',
    ox: (box.w - dest) / 2,
    oy: (box.h - dest) / 2,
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
