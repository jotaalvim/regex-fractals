import { squarePattern } from './presets'
import { carpetAddress, carpetCell, squareAddress, squareCell } from './shapes/grid'
import { addressToAxial, axialToAddress, axialToPixel, hexAddressFromIndex, pixelToAxial } from './shapes/hex'
import {
  childPentagon,
  pentagonIndexAddress,
  pentagonOf,
  pentagonVertices,
  hitPentagon,
  rootPentagon,
} from './shapes/pentagon'
import { hitPolar, polarIndexAddress, sectorOf } from './shapes/polar'
import { hitTriangle, triangleIndexAddress, triangleOf } from './shapes/triangle'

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

checkHex()
checkSquare()
checkCarpet()
checkTriangle()
checkPentagon()
checkPolar()
console.log('geometry ok')
