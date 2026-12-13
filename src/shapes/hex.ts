import type { Bounds, Point } from '../types'

/**
 * Gosper 7-tile on the Eisenstein integers.
 *
 * λ = 2 + ω₆ with ω₆ = exp(iπ/3) (a 60° turn). In the usual cube-root
 * presentation ω₃ = exp(2πi/3), the same element is λ = 3 + ω₃, because
 * ω₆ = 1 + ω₃. Its norm is a² − ab + b² = 7, so each parent splits into
 * seven children with no gaps and no overlaps.
 *
 * Digits are a complete residue system: 0 at the origin and 1–6 the six
 * lattice neighbors, counterclockwise from the positive real axis.
 * An address d₀d₁…dₙ₋₁ (coarse first) is the lattice point
 * ((…(d₀)λ + d₁)λ + …) + dₙ₋₁.
 */

const SQRT3 = Math.sqrt(3)

/** Axial (a, b) for a + b·ω₃. */
const OFFSET: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
]

/** (a + 4b) mod 7 → digit. ω₃ ≡ −3 ≡ 4 (mod λ). */
const RESIDUE_TO_DIGIT = [0, 1, 5, 6, 3, 2, 4]

/** Center-to-vertex radius of a unit-spacing pointy hex. Slightly fat so AA seams disappear. */
export const HEX_RADIUS = (1 / Math.sqrt(3)) * 1.012

function mod7(n: number): number {
  const r = Math.round(n) % 7
  return r < 0 ? r + 7 : r
}

export function addressToAxial(address: string): [number, number] {
  let a = 0
  let b = 0
  for (let i = 0; i < address.length; i++) {
    const digit = address.charCodeAt(i) - 48
    const off = OFFSET[digit]
    const na = 3 * a - b + off[0]
    const nb = a + 2 * b + off[1]
    a = na
    b = nb
  }
  return [a, b]
}

export function axialToAddress(a0: number, b0: number, depth: number): string | null {
  let a = a0
  let b = b0
  const fine: number[] = []
  for (let i = 0; i < depth; i++) {
    const digit = RESIDUE_TO_DIGIT[mod7(a + 4 * b)]
    const off = OFFSET[digit]
    const aa = a - off[0]
    const bb = b - off[1]
    const qa = (2 * aa + bb) / 7
    const qb = (-aa + 3 * bb) / 7
    const rqa = Math.round(qa)
    const rqb = Math.round(qb)
    if (Math.abs(qa - rqa) > 1e-6 || Math.abs(qb - rqb) > 1e-6) return null
    fine.push(digit)
    a = rqa
    b = rqb
  }
  if (a !== 0 || b !== 0) return null
  let address = ''
  for (let i = fine.length - 1; i >= 0; i--) address += fine[i]
  return address
}

export function axialToPixel(a: number, b: number): [number, number] {
  return [a - b / 2, (SQRT3 / 2) * b]
}

function cubeRound(af: number, bf: number): [number, number] {
  let ra = Math.round(af)
  let rb = Math.round(bf)
  const rc = Math.round(-af - bf)
  const da = Math.abs(ra - af)
  const db = Math.abs(rb - bf)
  const dc = Math.abs(rc + af + bf)
  if (da > db && da > dc) ra = -rb - rc
  else if (db > dc) rb = -ra - rc
  return [ra, rb]
}

export function pixelToAxial(x: number, y: number): [number, number] {
  const b = (y * 2) / SQRT3
  const a = x + b / 2
  return cubeRound(a, b)
}

export function hexAddressFromIndex(index: number, depth: number): string {
  const chars = new Array<string>(depth)
  let n = index
  for (let i = depth - 1; i >= 0; i--) {
    chars[i] = String(n % 7)
    n = Math.floor(n / 7)
  }
  return chars.join('')
}

export function hexPolygon(address: string): Point[] {
  const [a, b] = addressToAxial(address)
  const [cx, cy] = axialToPixel(a, b)
  const points: Point[] = []
  for (let i = 0; i < 6; i++) {
    const ang = Math.PI / 6 + (i * Math.PI) / 3
    points.push({
      x: cx + HEX_RADIUS * Math.cos(ang),
      y: cy + HEX_RADIUS * Math.sin(ang),
    })
  }
  return points
}

export function hitHex(x: number, y: number, depth: number): string | null {
  const [a, b] = pixelToAxial(x, y)
  return axialToAddress(a, b, depth)
}

const boundsCache = new Map<number, Bounds>()

export function hexBounds(depth: number): Bounds {
  const cached = boundsCache.get(depth)
  if (cached) return cached
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const total = 7 ** depth
  for (let i = 0; i < total; i++) {
    const [a, b] = addressToAxial(hexAddressFromIndex(i, depth))
    const [x, y] = axialToPixel(a, b)
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  const bounds = {
    minX: minX - HEX_RADIUS,
    minY: minY - HEX_RADIUS,
    maxX: maxX + HEX_RADIUS,
    maxY: maxY + HEX_RADIUS,
  }
  boundsCache.set(depth, bounds)
  return bounds
}
