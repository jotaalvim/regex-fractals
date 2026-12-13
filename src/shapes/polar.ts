/**
 * Disc as a polar quadtree.
 * Each annular sector splits in half radially (equal radius) and in half by angle.
 *   1 inner, first angular half (left at the root)
 *   2 inner, second angular half (right at the root)
 *   3 outer, first angular half
 *   4 outer, second angular half
 * The root interval starts at π/2 and runs counterclockwise, so the first half
 * is the western semicircle.
 */

export type Sector = { r0: number; r1: number; a0: number; a1: number }

const ROOT_A0 = Math.PI / 2

export function sectorOf(address: string): Sector {
  let r0 = 0
  let r1 = 1
  let a0 = ROOT_A0
  let a1 = ROOT_A0 + Math.PI * 2
  for (let i = 0; i < address.length; i++) {
    const rm = (r0 + r1) / 2
    const am = (a0 + a1) / 2
    const digit = address[i]
    if (digit === '1' || digit === '2') r1 = rm
    else r0 = rm
    if (digit === '1' || digit === '3') a1 = am
    else a0 = am
  }
  return { r0, r1, a0, a1 }
}

export function polarIndexAddress(index: number, depth: number): string {
  const chars = new Array<string>(depth)
  let n = index
  for (let i = depth - 1; i >= 0; i--) {
    chars[i] = String((n % 4) + 1)
    n = Math.floor(n / 4)
  }
  return chars.join('')
}

function wrap(theta: number): number {
  const span = Math.PI * 2
  let x = (theta - ROOT_A0) % span
  if (x < 0) x += span
  return ROOT_A0 + x
}

export function hitPolar(x: number, y: number, depth: number): string | null {
  const r = Math.hypot(x, y)
  if (r > 1 + 1e-3) return null
  let th = wrap(Math.atan2(y, x))
  let r0 = 0
  let r1 = 1
  let a0 = ROOT_A0
  let a1 = ROOT_A0 + Math.PI * 2
  let addr = ''
  for (let i = 0; i < depth; i++) {
    const rm = (r0 + r1) / 2
    const am = (a0 + a1) / 2
    const inner = r < rm
    const first = th < am
    addr += inner ? (first ? '1' : '2') : first ? '3' : '4'
    if (inner) r1 = rm
    else r0 = rm
    if (first) a1 = am
    else a0 = am
  }
  return addr
}

export function polarBounds() {
  return { minX: -1, minY: -1, maxX: 1, maxY: 1 }
}
