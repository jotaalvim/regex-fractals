import { squarePattern } from './presets'
import { carpetAddress, carpetCell, squareAddress, squareCell } from './shapes/grid'
import { addressToAxial, axialToAddress, axialToPixel, hexAddressFromIndex, pixelToAxial } from './shapes/hex'
import { hitHyperbolic, hyperbolicCount, hyperbolicIndexAddress, hyperbolicPolygon } from './shapes/hyperbolic'
import { hitPenrose, penroseCount, penroseIndexAddress, penrosePolygon } from './shapes/penrose'
import {
  childPentagon,
  pentagonIndexAddress,
  pentagonOf,
  pentagonVertices,
  hitPentagon,
  rootPentagon,
} from './shapes/pentagon'
import { hitPolar, polarIndexAddress, sectorOf } from './shapes/polar'
import { SHAPES } from './shapes'
import { hitTriangle, triangleIndexAddress, triangleOf } from './shapes/triangle'
import type { Point } from './types'

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg)
}

function near(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) < eps
}

function checkHex(): void {
  const depth1: Array<[string, number, number]> = [
    ['0', 0, 0],
    ['1', 1, 0],
    ['2', 1, 1],
    ['3', 0, 1],
    ['4', -1, 0],
    ['5', -1, -1],
    ['6', 0, -1],
  ]
  for (const [addr, a, b] of depth1) {
    const got = addressToAxial(addr)
    assert(got[0] === a && got[1] === b, `axial ${addr} → ${got}, expected ${a},${b}`)
    assert(axialToAddress(a, b, 1) === addr, `address roundtrip ${addr}`)
  }

  for (const depth of [2, 3, 4]) {
    const total = 7 ** depth
    const seen = new Set<string>()
    for (let i = 0; i < total; i++) {
      const addr = hexAddressFromIndex(i, depth)
      const [a, b] = addressToAxial(addr)
      const key = `${a},${b}`
      assert(!seen.has(key), `duplicate hex ${key} at depth ${depth}`)
      seen.add(key)
      assert(axialToAddress(a, b, depth) === addr, `axial roundtrip ${addr}`)
      const [x, y] = axialToPixel(a, b)
      const [ra, rb] = pixelToAxial(x, y)
      assert(ra === a && rb === b, `pixel roundtrip ${addr} got ${ra},${rb}`)
      assert(axialToAddress(ra, rb, depth) === addr, `hit roundtrip ${addr}`)
    }
  }
}

function checkSquare(): void {
  assert(squareAddress(0, 0, 1, 'reading') === '1', 'reading TL')
  assert(squareAddress(1, 0, 1, 'reading') === '2', 'reading TR')
  assert(squareAddress(0, 1, 1, 'reading') === '3', 'reading BL')
  assert(squareAddress(1, 1, 1, 'reading') === '4', 'reading BR')
  assert(squareAddress(0, 0, 1, 'classic') === '2', 'classic TL')
  assert(squareAddress(1, 0, 1, 'classic') === '1', 'classic TR')
  assert(squareAddress(0, 1, 1, 'classic') === '3', 'classic BL')
  assert(squareAddress(1, 1, 1, 'classic') === '4', 'classic BR')
  assert(squareAddress(0, 0, 1, 'base0') === '0', 'base0 TL')
  assert(squareAddress(1, 0, 1, 'base0') === '1', 'base0 TR')
  assert(squareAddress(0, 1, 1, 'base0') === '2', 'base0 BL')
  assert(squareAddress(1, 1, 1, 'base0') === '3', 'base0 BR')

  for (const scheme of ['reading', 'classic', 'base0'] as const) {
    const depth = 4
    const n = 1 << depth
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const addr = squareAddress(col, row, depth, scheme)
        const cell = squareCell(addr, scheme)
        assert(cell !== null && cell.col === col && cell.row === row, `square ${scheme} ${col},${row} → ${addr}`)
      }
    }
  }
  assert(squarePattern('^[14]+$', 'classic') === '^[24]+$', 'diagonal classic')
  assert(squarePattern('[23]$', 'base0') === '[12]$', 'checker base0')
  assert(squarePattern('[13][24][^1][^2][^3][^4]', 'classic') === '[23][14][^2][^1][^3][^4]', 'challenge classic')
}

function checkCarpet(): void {
  assert(carpetAddress(0, 0, 1) === '1', 'carpet TL')
  assert(carpetAddress(2, 0, 1) === '3', 'carpet TR')
  assert(carpetAddress(1, 1, 1) === '5', 'carpet center')
  assert(carpetAddress(0, 2, 1) === '7', 'carpet BL')
  assert(carpetAddress(2, 2, 1) === '9', 'carpet BR')
  const depth = 2
  const n = 3 ** depth
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const addr = carpetAddress(col, row, depth)
      const cell = carpetCell(addr)
      assert(cell !== null && cell.col === col && cell.row === row, `carpet ${col},${row} → ${addr}`)
    }
  }
}

function checkTriangle(): void {
  for (const depth of [1, 2, 3, 4]) {
    const total = 4 ** depth
    for (let i = 0; i < total; i++) {
      const addr = triangleIndexAddress(i, depth)
      const t = triangleOf(addr)
      const cx = (t.ax + t.lx + t.rx) / 3
      const cy = (t.ay + t.ly + t.ry) / 3
      const hit = hitTriangle(cx, cy, depth)
      assert(hit === addr, `triangle centroid ${addr} hit ${hit}`)
    }
  }
  const root = triangleOf('')
  assert(hitTriangle(root.ax, root.ay, 3)?.startsWith('1') === true, 'apex is digit 1')
  assert(hitTriangle(root.lx, root.ly, 3)?.startsWith('2') === true, 'left base is digit 2')
  assert(hitTriangle(root.rx, root.ry, 3)?.startsWith('3') === true, 'right base is digit 3')
  assert(hitTriangle(0, 0, 3) === '444', 'center is inverted child')
}

function checkPentagon(): void {
  const parent = rootPentagon()
  const top = childPentagon(parent, '1')
  const parentTop = pentagonVertices(parent)[0]
  const childTop = pentagonVertices(top)[0]
  assert(near(parentTop.x, childTop.x) && near(parentTop.y, childTop.y), 'top child shares the parent vertex')

  const center = childPentagon(parent, '0')
  const centerHigh = pentagonVertices(center).reduce((best, p) => (p.y > best.y ? p : best))
  const topLow = pentagonVertices(top).reduce((best, p) => (p.y < best.y ? p : best))
  assert(near(centerHigh.y, topLow.y, 1e-9), 'center and top child meet')

  for (const depth of [1, 2, 3]) {
    const total = 6 ** depth
    for (let i = 0; i < total; i++) {
      const addr = pentagonIndexAddress(i, depth)
      const p = pentagonOf(addr)
      const hit = hitPentagon(p.cx, p.cy, depth)
      assert(hit === addr, `pentagon center ${addr} hit ${hit}`)
    }
  }
}

function checkPolar(): void {
  for (const depth of [1, 2, 3, 4]) {
    const total = 4 ** depth
    for (let i = 0; i < total; i++) {
      const addr = polarIndexAddress(i, depth)
      const s = sectorOf(addr)
      const r = (s.r0 + s.r1) / 2
      const a = (s.a0 + s.a1) / 2
      const hit = hitPolar(r * Math.cos(a), r * Math.sin(a), depth)
      assert(hit === addr, `polar ${addr} hit ${hit}`)
    }
  }
  const right = hitPolar(0.2, 0, 1)
  const left = hitPolar(-0.2, 0, 1)
  const outerLeft = hitPolar(-0.8, 0, 1)
  assert(right === '2', `inner right got ${right}`)
  assert(left === '1', `inner left got ${left}`)
  assert(outerLeft === '3', `outer left got ${outerLeft}`)
}

function polyArea(points: Point[]): number {
  let sum = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) / 2
}

function edgeKey(a: Point, b: Point): string {
  const q = (p: Point) => `${Math.round(p.x * 1e6)},${Math.round(p.y * 1e6)}`
  const ka = q(a)
  const kb = q(b)
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`
}

function onOpenSegment(a: Point, b: Point, p: Point): boolean {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const len2 = abx * abx + aby * aby
  if (len2 < 1e-16) return false
  const t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2
  if (t <= 1e-4 || t >= 1 - 1e-4) return false
  const qx = a.x + abx * t
  const qy = a.y + aby * t
  return Math.hypot(qx - p.x, qy - p.y) < 1e-6
}

function checkPenrose(): void {
  const phi = (1 + Math.sqrt(5)) / 2
  const expected = 5 * phi * phi * Math.sin(Math.PI / 5)
  for (let depth = 1; depth <= SHAPES.penrose.maxDepth; depth++) {
    const total = penroseCount(depth)
    let area = 0
    let junctions = 0
    let overlaps = 0
    let badGolden = 0
    let misses = 0
    const uses = new Map<string, number>()
    const cell = 1e-3
    const buckets = new Map<string, Point[]>()
    const polys: Point[][] = []
    for (let i = 0; i < total; i++) {
      const addr = penroseIndexAddress(i, depth)
      const poly = penrosePolygon(addr)
      polys.push(poly)
      area += polyArea(poly)
      const lens = [0, 1, 2]
        .map((k) => Math.hypot(poly[k].x - poly[(k + 1) % 3].x, poly[k].y - poly[(k + 1) % 3].y))
        .sort((a, b) => a - b)
      const equalPair = Math.abs(lens[0] - lens[1]) <= 1e-6 * lens[2] || Math.abs(lens[1] - lens[2]) <= 1e-6 * lens[2]
      if (!equalPair || Math.abs(lens[2] / lens[0] - phi) > 1e-5) badGolden++
      for (let k = 0; k < 3; k++) {
        const key = edgeKey(poly[k], poly[(k + 1) % 3])
        uses.set(key, (uses.get(key) ?? 0) + 1)
        const bucketKey = `${Math.round(poly[k].x / cell)},${Math.round(poly[k].y / cell)}`
        const bucket = buckets.get(bucketKey)
        if (bucket) bucket.push(poly[k])
        else buckets.set(bucketKey, [poly[k]])
      }
      const cx = (poly[0].x + poly[1].x + poly[2].x) / 3
      const cy = (poly[0].y + poly[1].y + poly[2].y) / 3
      const probes: Array<[number, number]> = [[cx, cy]]
      for (const vertex of poly) probes.push([vertex.x + (cx - vertex.x) * 0.08, vertex.y + (cy - vertex.y) * 0.08])
      for (let k = 0; k < 3; k++) {
        const a = poly[k]
        const b = poly[(k + 1) % 3]
        const mx = (a.x + b.x) / 2
        const my = (a.y + b.y) / 2
        probes.push([mx + (cx - mx) * 0.08, my + (cy - my) * 0.08])
      }
      for (const [x, y] of probes) {
        if (hitPenrose(x, y, depth) !== addr) misses++
      }
    }
    for (const count of uses.values()) if (count > 2) overlaps++
    for (const poly of polys) {
      for (let k = 0; k < 3; k++) {
        const a = poly[k]
        const b = poly[(k + 1) % 3]
        const minX = Math.min(a.x, b.x)
        const maxX = Math.max(a.x, b.x)
        const minY = Math.min(a.y, b.y)
        const maxY = Math.max(a.y, b.y)
        const i0 = Math.floor(minX / cell) - 1
        const i1 = Math.floor(maxX / cell) + 1
        const j0 = Math.floor(minY / cell) - 1
        const j1 = Math.floor(maxY / cell) + 1
        for (let ix = i0; ix <= i1; ix++) {
          for (let iy = j0; iy <= j1; iy++) {
            const bucket = buckets.get(`${ix},${iy}`)
            if (!bucket) continue
            for (const vertex of bucket) {
              if (onOpenSegment(a, b, vertex)) junctions++
            }
          }
        }
      }
    }
    assert(junctions === 0, `penrose depth ${depth} has ${junctions} T-junctions`)
    assert(overlaps === 0, `penrose depth ${depth} has ${overlaps} overlapped edges`)
    assert(badGolden === 0, `penrose depth ${depth} has ${badGolden} non-golden triangles`)
    assert(Math.abs(area - expected) < 1e-6, `penrose depth ${depth} area ${area} expected ${expected}`)
    assert(misses === 0, `penrose depth ${depth} has ${misses} locate misses`)
  }
}

function checkHyperbolic(): void {
  const expectedAdded = [1, 4, 12, 28, 64, 148, 340, 780, 1792, 4116, 9452]
  assert(SHAPES.hyperbolic.maxDepth === expectedAdded.length, 'hyperbolic max depth covers the checked ball')
  let previous = 0
  let previousRadius = 0
  for (let depth = 1; depth <= SHAPES.hyperbolic.maxDepth; depth++) {
    const total = hyperbolicCount(depth)
    const added = total - previous
    assert(added === expectedAdded[depth - 1], `hyperbolic depth ${depth} added ${added}, expected ${expectedAdded[depth - 1]}`)
    let radius = 0
    let misses = 0
    for (let i = 0; i < total; i++) {
      const addr = hyperbolicIndexAddress(i, depth)
      const poly = hyperbolicPolygon(addr)
      let cx = 0
      let cy = 0
      for (const p of poly) {
        cx += p.x
        cy += p.y
        radius = Math.max(radius, Math.hypot(p.x, p.y))
      }
      cx /= poly.length
      cy /= poly.length
      const probes: Array<[number, number]> = [[cx, cy]]
      for (let k = 0; k < poly.length; k += 8) {
        const vertex = poly[k]
        probes.push([vertex.x + (cx - vertex.x) * 0.08, vertex.y + (cy - vertex.y) * 0.08])
      }
      for (let k = 4; k < poly.length; k += 8) {
        const mid = poly[k]
        probes.push([mid.x + (cx - mid.x) * 0.08, mid.y + (cy - mid.y) * 0.08])
      }
      for (const [x, y] of probes) {
        if (hitHyperbolic(x, y, depth) !== addr) misses++
      }
    }
    assert(radius < 1, `hyperbolic depth ${depth} leaves the disc at ${radius}`)
    if (depth > 1) assert(radius > previousRadius, `hyperbolic depth ${depth} does not extend the outer ring`)
    assert(misses === 0, `hyperbolic depth ${depth} has ${misses} locate misses`)
    previous = total
    previousRadius = radius
  }
  for (const addr of ['00', '01', '000']) {
    const poly = hyperbolicPolygon(addr)
    const cx = poly.reduce((sum, p) => sum + p.x, 0) / poly.length
    const cy = poly.reduce((sum, p) => sum + p.y, 0) / poly.length
    const vertex = poly[0]
    const x = vertex.x + (cx - vertex.x) * 0.05
    const y = vertex.y + (cy - vertex.y) * 0.05
    assert(hitHyperbolic(x, y, SHAPES.hyperbolic.maxDepth) === addr, `hyperbolic corner of ${addr} missed`)
  }
}

checkHex()
checkSquare()
checkCarpet()
checkTriangle()
checkPentagon()
checkPolar()
checkPenrose()
checkHyperbolic()
console.log('geometry ok')
