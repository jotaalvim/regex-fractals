import type { Point } from '../types'

/**
 * Order-5 square tiling {4,5} in the Poincaré disc.
 * The central square is address "0". Each later digit is the side (0–3) crossed
 * to reach a new neighbor, so the tiles up to a depth are a gapless, duplicate-free ball.
 */

type V = { x: number; y: number }

type Tile = {
  verts: V[]
  address: string
  parentSide: number
  poly: Point[] | null
}

const P = 4
const SAMPLES = 8

function vertexRadius(): number {
  const angP = Math.PI / P
  const angQ = Math.PI / 5
  const coshIn = Math.cos(angQ) / Math.sin(angP)
  const sinhIn = Math.sqrt(Math.max(0, coshIn * coshIn - 1))
  const tanhIn = sinhIn / coshIn
  const tanhCirc = tanhIn / Math.cos(angP)
  const clamped = Math.min(0.999999, Math.max(-0.999999, tanhCirc))
  const circ = 0.5 * Math.log((1 + clamped) / (1 - clamped))
  return Math.tanh(circ / 2)
}

function near(a: V, b: V): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < 1e-7
}

function reflectLine(z: V, ang: number): V {
  const c = Math.cos(2 * ang)
  const s = Math.sin(2 * ang)
  return { x: c * z.x + s * z.y, y: s * z.x - c * z.y }
}

function reflectPoint(z: V, a: V, b: V): V {
  const cross = a.x * b.y - a.y * b.x
  if (Math.abs(cross) < 1e-10) {
    return reflectLine(z, Math.atan2(a.y + b.y, a.x + b.x))
  }
  const ar = a.x * a.x + a.y * a.y + 1
  const br = b.x * b.x + b.y * b.y + 1
  const det = 2 * (a.x * b.y - a.y * b.x)
  const cx = (ar * b.y - br * a.y) / det
  const cy = (a.x * br - b.x * ar) / det
  const r2 = cx * cx + cy * cy - 1
  const dx = z.x - cx
  const dy = z.y - cy
  const d2 = dx * dx + dy * dy
  if (d2 < 1e-14 || r2 <= 0) return { x: z.x, y: z.y }
  const k = r2 / d2
  return { x: cx + dx * k, y: cy + dy * k }
}

function reflectTile(verts: V[], side: number): { verts: V[]; parentSide: number } {
  const a = verts[side]
  const b = verts[(side + 1) % verts.length]
  const reflected = verts.map((v) => reflectPoint(v, a, b)).reverse()
  let parentSide = 0
  for (let i = 0; i < reflected.length; i++) {
    const p = reflected[i]
    const q = reflected[(i + 1) % reflected.length]
    if ((near(p, a) && near(q, b)) || (near(p, b) && near(q, a))) {
      parentSide = i
      break
    }
  }
  return { verts: reflected, parentSide }
}

function centerKey(verts: V[]): string {
  let x = 0
  let y = 0
  for (const v of verts) {
    x += v.x
    y += v.y
  }
  x /= verts.length
  y /= verts.length
  return `${x.toFixed(6)},${y.toFixed(6)}`
}

function rootVerts(): V[] {
  const rho = vertexRadius()
  const verts: V[] = []
  for (let k = 0; k < P; k++) {
    const ang = Math.PI / P + (2 * Math.PI * k) / P
    verts.push({ x: rho * Math.cos(ang), y: rho * Math.sin(ang) })
  }
  return verts
}

let built: Tile[] = []
let builtDepth = 0
let byAddress = new Map<string, Tile>()

function ensure(depth: number) {
  if (builtDepth >= depth && built.length) return
  const tiles: Tile[] = [{ verts: rootVerts(), address: '0', parentSide: -1, poly: null }]
  const seen = new Set<string>([centerKey(tiles[0].verts)])
  let cursor = 0
  while (cursor < tiles.length) {
    const tile = tiles[cursor++]
    if (tile.address.length >= depth) continue
    for (let side = 0; side < P; side++) {
      if (side === tile.parentSide) continue
      const next = reflectTile(tile.verts, side)
      const key = centerKey(next.verts)
      if (seen.has(key)) continue
      const mid = next.verts.reduce((acc, v) => ({ x: acc.x + v.x, y: acc.y + v.y }), { x: 0, y: 0 })
      const rr = Math.hypot(mid.x / P, mid.y / P)
      if (rr > 0.9995) continue
      seen.add(key)
      tiles.push({ verts: next.verts, address: tile.address + String(side), parentSide: next.parentSide, poly: null })
    }
  }
  built = tiles
  builtDepth = depth
  byAddress = new Map(tiles.map((tile) => [tile.address, tile]))
}

function tilesThrough(depth: number): Tile[] {
  ensure(depth)
  if (depth >= builtDepth) return built
  return built.filter((tile) => tile.address.length <= depth)
}

function circle(a: V, b: V): { cx: number; cy: number; r: number } | null {
  const cross = a.x * b.y - a.y * b.x
  if (Math.abs(cross) < 1e-10) return null
  const ar = a.x * a.x + a.y * a.y + 1
  const br = b.x * b.x + b.y * b.y + 1
  const det = 2 * (a.x * b.y - a.y * b.x)
  const cx = (ar * b.y - br * a.y) / det
  const cy = (a.x * br - b.x * ar) / det
  const r2 = cx * cx + cy * cy - 1
  if (r2 <= 1e-10) return null
  return { cx, cy, r: Math.sqrt(r2) }
}

function sampleEdge(a: V, b: V): V[] {
  const arc = circle(a, b)
  if (!arc) {
    const pts: V[] = []
    for (let i = 0; i <= SAMPLES; i++) {
      const t = i / SAMPLES
      pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
    return pts
  }
  let a0 = Math.atan2(a.y - arc.cy, a.x - arc.cx)
  let a1 = Math.atan2(b.y - arc.cy, b.x - arc.cx)
  let delta = a1 - a0
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  const midAng = a0 + delta / 2
  const mid = { x: arc.cx + arc.r * Math.cos(midAng), y: arc.cy + arc.r * Math.sin(midAng) }
  if (mid.x * mid.x + mid.y * mid.y > 1) delta += delta > 0 ? -Math.PI * 2 : Math.PI * 2
  const pts: V[] = []
  for (let i = 0; i <= SAMPLES; i++) {
    const ang = a0 + delta * (i / SAMPLES)
    pts.push({ x: arc.cx + arc.r * Math.cos(ang), y: arc.cy + arc.r * Math.sin(ang) })
  }
  return pts
}

function polygonOf(tile: Tile): Point[] {
  if (tile.poly) return tile.poly
  const pts: Point[] = []
  for (let i = 0; i < tile.verts.length; i++) {
    const edge = sampleEdge(tile.verts[i], tile.verts[(i + 1) % tile.verts.length])
    for (let k = 0; k < edge.length - 1; k++) pts.push(edge[k])
  }
  tile.poly = pts
  return pts
}

export function hyperbolicCount(depth: number): number {
  return tilesThrough(depth).length
}

export function hyperbolicIndexAddress(index: number, depth: number): string {
  const tiles = tilesThrough(depth)
  return tiles[Math.max(0, Math.min(tiles.length - 1, index))]?.address ?? '0'
}

export function hyperbolicPolygon(address: string): Point[] {
  ensure(Math.max(builtDepth, address.length))
  const tile = byAddress.get(address)
  if (!tile) return hyperbolicPolygon('0')
  return polygonOf(tile)
}

function pointInPoly(x: number, y: number, poly: Point[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const yi = poly[i].y
    const yj = poly[j].y
    const xi = poly[i].x
    const xj = poly[j].x
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 0) + xi) inside = !inside
  }
  return inside
}

export function hitHyperbolic(x: number, y: number, depth: number): string | null {
  if (x * x + y * y >= 1) return null
  const tiles = tilesThrough(depth)
  let best: Tile | null = null
  let bestR = Infinity
  for (const tile of tiles) {
    let cx = 0
    let cy = 0
    for (const v of tile.verts) {
      cx += v.x
      cy += v.y
    }
    cx /= tile.verts.length
    cy /= tile.verts.length
    const reach = Math.hypot(tile.verts[0].x - cx, tile.verts[0].y - cy) + 0.02
    if (Math.hypot(x - cx, y - cy) > reach) continue
    if (!pointInPoly(x, y, polygonOf(tile))) continue
    const r = Math.hypot(x - cx, y - cy)
    if (r < bestR) {
      bestR = r
      best = tile
    }
  }
  return best?.address ?? null
}

export function hyperbolicBounds() {
  return { minX: -1, minY: -1, maxX: 1, maxY: 1 }
}

export function hyperbolicDiagram(): { label: string; points: Point[] }[] {
  const tiles = tilesThrough(2).filter((tile) => tile.address.length <= 2)
  return tiles.map((tile) => ({
    label: tile.address.length === 1 ? '0' : tile.address.slice(-1),
    points: polygonOf(tile),
  }))
}
