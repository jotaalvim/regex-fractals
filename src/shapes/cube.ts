import type { Point } from '../types'

/**
 * Isometric cube: a regular hexagon split into three 60°/120° rhombi (top 1, left 2, right 3).
 * Each deeper level quarters the rhombus in parallelogram coordinates, digits 1–4.
 * Cell count is 3 × 4^(d−1).
 */

type Rh = { ox: number; oy: number; ux: number; uy: number; vx: number; vy: number }

const HEX: Point[] = Array.from({ length: 6 }, (_, k) => {
  const a = Math.PI / 2 + (k * Math.PI) / 3
  return { x: Math.cos(a), y: Math.sin(a) }
})

function rhomb(ox: number, oy: number, ux: number, uy: number, vx: number, vy: number): Rh {
  return { ox, oy, ux, uy, vx, vy }
}

function roots(): Rh[] {
  const v = HEX
  return [
    rhomb(0, 0, v[5].x, v[5].y, v[1].x, v[1].y),
    rhomb(0, 0, v[1].x, v[1].y, v[3].x, v[3].y),
    rhomb(0, 0, v[5].x, v[5].y, v[3].x, v[3].y),
  ]
}

function child(r: Rh, digit: string): Rh {
  const hu = { x: r.ux / 2, y: r.uy / 2 }
  const hv = { x: r.vx / 2, y: r.vy / 2 }
  let ox = r.ox
  let oy = r.oy
  if (digit === '2' || digit === '4') {
    ox += hu.x
    oy += hu.y
  }
  if (digit === '3' || digit === '4') {
    ox += hv.x
    oy += hv.y
  }
  return rhomb(ox, oy, hu.x, hu.y, hv.x, hv.y)
}

function rhombOf(address: string): Rh {
  const first = address.charCodeAt(0) - 49
  let r = roots()[Math.max(0, Math.min(2, first))]
  for (let i = 1; i < address.length; i++) r = child(r, address[i])
  return r
}

export function cubePolygon(address: string): Point[] {
  const r = rhombOf(address)
  return [
    { x: r.ox, y: r.oy },
    { x: r.ox + r.ux, y: r.oy + r.uy },
    { x: r.ox + r.ux + r.vx, y: r.oy + r.uy + r.vy },
    { x: r.ox + r.vx, y: r.oy + r.vy },
  ]
}

export function cubeCount(depth: number): number {
  return 3 * 4 ** Math.max(0, depth - 1)
}

export function cubeIndexAddress(index: number, depth: number): string {
  const sub = 4 ** Math.max(0, depth - 1)
  const face = Math.min(2, Math.floor(index / sub))
  let n = index - face * sub
  let addr = String(face + 1)
  for (let i = depth - 2; i >= 0; i--) {
    const shift = 4 ** i
    const digit = Math.floor(n / shift)
    n -= digit * shift
    addr += String(digit + 1)
  }
  return addr
}

function solve(r: Rh, x: number, y: number): { u: number; v: number } | null {
  const det = r.ux * r.vy - r.uy * r.vx
  if (Math.abs(det) < 1e-14) return null
  const dx = x - r.ox
  const dy = y - r.oy
  return { u: (dx * r.vy - dy * r.vx) / det, v: (r.ux * dy - r.uy * dx) / det }
}

export function hitCube(x: number, y: number, depth: number): string | null {
  const faces = roots()
  for (let f = 0; f < 3; f++) {
    const uv = solve(faces[f], x, y)
    if (!uv || uv.u < -1e-8 || uv.v < -1e-8 || uv.u > 1 + 1e-8 || uv.v > 1 + 1e-8) continue
    let u = Math.min(1, Math.max(0, uv.u))
    let v = Math.min(1, Math.max(0, uv.v))
    let addr = String(f + 1)
    for (let i = 1; i < depth; i++) {
      const ui = u >= 0.5 ? 1 : 0
      const vi = v >= 0.5 ? 1 : 0
      u = (u - ui * 0.5) * 2
      v = (v - vi * 0.5) * 2
      addr += ui === 0 && vi === 0 ? '1' : ui === 1 && vi === 0 ? '2' : ui === 0 ? '3' : '4'
    }
    return addr
  }
  return null
}

export function cubeBounds() {
  return { minX: -1, minY: -1, maxX: 1, maxY: 1 }
}

export function cubeDiagram(): { label: string; points: Point[] }[] {
  return ['1', '2', '3'].map((label) => ({ label, points: cubePolygon(label) }))
}
