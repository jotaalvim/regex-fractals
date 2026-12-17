import type { Bounds, Drawable, ShapeId, SquareScheme } from '../types'
import { cubeBounds, cubeCount, cubeIndexAddress, cubePolygon, hitCube } from './cube'
import { carpetAddress, carpetCell, carpetPolygon, squareAddress, squareCell, squarePolygon } from './grid'
import { hexAddressFromIndex, hexBounds, hexPolygon, hitHex } from './hex'
import { hyperbolicBounds, hyperbolicCount, hyperbolicIndexAddress, hyperbolicPolygon, hitHyperbolic } from './hyperbolic'
import { hitPenrose, penroseBounds, penroseCount, penroseIndexAddress, penrosePolygon } from './penrose'
import { hitPentagon, pentagonBounds, pentagonIndexAddress, pentagonPolygon } from './pentagon'
import { hitPinwheel, pinwheelBounds, pinwheelIndexAddress, pinwheelPolygon } from './pinwheel'
import { hitPolar, polarBounds, polarIndexAddress, sectorOf } from './polar'
import { hitTri9, tri9Bounds, tri9IndexAddress, tri9Polygon } from './tri9'
import { hitTriangle, triangleBounds, triangleIndexAddress, trianglePolygon } from './triangle'

export type ShapeInfo = {
  id: ShapeId
  name: string
  short: string
  caption: string
  alphabet: string
  minDepth: number
  maxDepth: number
  defaultDepth: number
  countLabel: (depth: number) => string
}

export const SHAPES: Record<ShapeId, ShapeInfo> = {
  hex: {
    id: 'hex',
    name: 'Hexagons',
    short: 'Gosper 7-tile',
    caption:
      'Digit 0 is the center. Digits 1–6 run counterclockwise from the right. Deeper levels trace the Gosper island on λ = 2 + ω₆.',
    alphabet: '0–6',
    minDepth: 2,
    maxDepth: 5,
    defaultDepth: 4,
    countLabel: (d) => `7^${d}`,
  },
  square: {
    id: 'square',
    name: 'Squares',
    short: 'Quadtree',
    caption: 'Each square splits into four quadrants. The numbering scheme chooses which digit sits where.',
    alphabet: '1–4',
    minDepth: 6,
    maxDepth: 9,
    defaultDepth: 8,
    countLabel: (d) => `2^${d} × 2^${d}`,
  },
  triangle: {
    id: 'triangle',
    name: 'Triangles',
    short: '4-subdivision',
    caption:
      '1 top, 2 bottom-left, 3 bottom-right, 4 the inverted center. Inside an inverted triangle the labels follow its own apex.',
    alphabet: '1–4',
    minDepth: 4,
    maxDepth: 7,
    defaultDepth: 6,
    countLabel: (d) => `4^${d}`,
  },
  carpet: {
    id: 'carpet',
    name: '3×3 Carpet',
    short: 'Nonatree',
    caption: 'A 3×3 grid numbered like a keypad, 5 in the center, repeated inside every cell.',
    alphabet: '1–9',
    minDepth: 2,
    maxDepth: 6,
    defaultDepth: 4,
    countLabel: (d) => `3^${d} × 3^${d}`,
  },
  pentagon: {
    id: 'pentagon',
    name: 'Pentagons',
    short: 'Golden pentaflake',
    caption:
      'Digit 0 is the inverted center pentagon. Digits 1–5 sit on the vertices, counterclockwise from the top, at scale (3 − √5) / 2.',
    alphabet: '0–5',
    minDepth: 2,
    maxDepth: 5,
    defaultDepth: 4,
    countLabel: (d) => `6^${d}`,
  },
  polar: {
    id: 'polar',
    name: 'Polar disc',
    short: 'Radial × angular',
    caption:
      '1 and 2 are the inner ring, 3 and 4 the outer. Odd digits are the first angular half (left, at the root); even digits are the second.',
    alphabet: '1–4',
    minDepth: 4,
    maxDepth: 7,
    defaultDepth: 6,
    countLabel: (d) => `4^${d}`,
  },
  penrose: {
    id: 'penrose',
    name: 'Penrose',
    short: 'Robinson triangles',
    caption:
      'A decagon of 10 acute triangles, digits 0–9, alternating mirror images. Acute triangles then split into 1–3 and obtuse triangles into 1–2.',
    alphabet: '0–9',
    minDepth: 3,
    maxDepth: 9,
    defaultDepth: 7,
    countLabel: (d) => `Robinson ${d}`,
  },
  pinwheel: {
    id: 'pinwheel',
    name: 'Pinwheel',
    short: 'Conway 5-tile',
    caption: 'A 1–2–√5 right triangle split into five congruent copies, digits 1–5, at scale 1/√5.',
    alphabet: '1–5',
    minDepth: 2,
    maxDepth: 7,
    defaultDepth: 5,
    countLabel: (d) => `5^${d}`,
  },
  cube: {
    id: 'cube',
    name: 'Isometric cube',
    short: '3 rhombuses',
    caption:
      'Digit 1 is the top face, 2 the left, 3 the right. Each face then splits into four rhombi, 1 at the inner corner through 4 at the outer corner.',
    alphabet: '1–4',
    minDepth: 3,
    maxDepth: 8,
    defaultDepth: 6,
    countLabel: (d) => `3×4^${d - 1}`,
  },
  tri9: {
    id: 'tri9',
    name: 'Triangle 3×3',
    short: '9-subdivision',
    caption:
      'Digits 1–9 read in rows from the apex: 1, then 2–4, then 5–9. Inverted triangles (3, 6, 8) keep digit 1 on their own apex.',
    alphabet: '1–9',
    minDepth: 2,
    maxDepth: 5,
    defaultDepth: 4,
    countLabel: (d) => `9^${d}`,
  },
  hyperbolic: {
    id: 'hyperbolic',
    name: 'Poincaré',
    short: 'Hyperbolic {4,5}',
    caption:
      'Squares in the Poincaré disc, five at each vertex. Address 0 is the center. Each later digit is the side 0–3 crossed to a new neighbor.',
    alphabet: '0–3',
    minDepth: 3,
    maxDepth: 11,
    defaultDepth: 8,
    countLabel: (d) => `{4,5} ≤ ${d}`,
  },
}

export const SHAPE_ORDER: ShapeId[] = [
  'hex',
  'square',
  'triangle',
  'carpet',
  'pentagon',
  'polar',
  'penrose',
  'pinwheel',
  'cube',
  'tri9',
  'hyperbolic',
]

export function addressFromIndex(shape: ShapeId, index: number, depth: number): string {
  switch (shape) {
    case 'hex':
      return hexAddressFromIndex(index, depth)
    case 'triangle':
      return triangleIndexAddress(index, depth)
    case 'pentagon':
      return pentagonIndexAddress(index, depth)
    case 'polar':
      return polarIndexAddress(index, depth)
    case 'penrose':
      return penroseIndexAddress(index, depth)
    case 'pinwheel':
      return pinwheelIndexAddress(index, depth)
    case 'cube':
      return cubeIndexAddress(index, depth)
    case 'tri9':
      return tri9IndexAddress(index, depth)
    case 'hyperbolic':
      return hyperbolicIndexAddress(index, depth)
    default:
      return ''
  }
}

export function cellCount(shape: ShapeId, depth: number): number {
  switch (shape) {
    case 'hex':
      return 7 ** depth
    case 'square':
      return 4 ** depth
    case 'triangle':
      return 4 ** depth
    case 'carpet':
      return 9 ** depth
    case 'pentagon':
      return 6 ** depth
    case 'polar':
      return 4 ** depth
    case 'penrose':
      return penroseCount(depth)
    case 'pinwheel':
      return 5 ** depth
    case 'cube':
      return cubeCount(depth)
    case 'tri9':
      return 9 ** depth
    case 'hyperbolic':
      return hyperbolicCount(depth)
  }
}

export function shapeAlphabet(shape: ShapeId, scheme: SquareScheme): string {
  switch (shape) {
    case 'hex':
      return '0123456'
    case 'square':
      return scheme === 'base0' ? '0123' : '1234'
    case 'triangle':
      return '1234'
    case 'carpet':
      return '123456789'
    case 'pentagon':
      return '012345'
    case 'polar':
      return '1234'
    case 'penrose':
      return '0123456789'
    case 'pinwheel':
      return '12345'
    case 'cube':
      return '1234'
    case 'tri9':
      return '123456789'
    case 'hyperbolic':
      return '0123'
  }
}

export function maxDigit(shape: ShapeId, scheme: SquareScheme): number {
  if (shape === 'hex') return 6
  if (shape === 'carpet' || shape === 'tri9' || shape === 'penrose') return 9
  if (shape === 'pentagon' || shape === 'pinwheel') return 5
  if (shape === 'hyperbolic') return 3
  if (shape === 'square' && scheme === 'base0') return 3
  return 4
}

export function gridSize(shape: ShapeId, depth: number): number | null {
  if (shape === 'square') return 2 ** depth
  if (shape === 'carpet') return 3 ** depth
  return null
}

export function gridAddress(
  shape: ShapeId,
  col: number,
  row: number,
  depth: number,
  scheme: SquareScheme,
): string {
  if (shape === 'carpet') return carpetAddress(col, row, depth)
  return squareAddress(col, row, depth, scheme)
}

export function gridCell(
  shape: ShapeId,
  address: string,
  scheme: SquareScheme,
): { col: number; row: number } | null {
  if (shape === 'carpet') return carpetCell(address)
  return squareCell(address, scheme)
}

export function drawableFor(shape: ShapeId, address: string, scheme: SquareScheme): Drawable | null {
  switch (shape) {
    case 'hex':
      return { kind: 'poly', points: hexPolygon(address) }
    case 'square': {
      const points = squarePolygon(address, scheme)
      return points ? { kind: 'poly', points } : null
    }
    case 'triangle':
      return { kind: 'poly', points: trianglePolygon(address) }
    case 'carpet': {
      const points = carpetPolygon(address)
      return points ? { kind: 'poly', points } : null
    }
    case 'pentagon':
      return { kind: 'poly', points: pentagonPolygon(address) }
    case 'polar': {
      const s = sectorOf(address)
      return { kind: 'sector', r0: s.r0, r1: s.r1, a0: s.a0, a1: s.a1 }
    }
    case 'penrose':
      return { kind: 'poly', points: penrosePolygon(address) }
    case 'pinwheel':
      return { kind: 'poly', points: pinwheelPolygon(address) }
    case 'cube':
      return { kind: 'poly', points: cubePolygon(address) }
    case 'tri9':
      return { kind: 'poly', points: tri9Polygon(address) }
    case 'hyperbolic':
      return { kind: 'poly', points: hyperbolicPolygon(address) }
  }
}

export function locate(
  shape: ShapeId,
  x: number,
  y: number,
  depth: number,
  scheme: SquareScheme,
): string | null {
  switch (shape) {
    case 'hex':
      return hitHex(x, y, depth)
    case 'triangle':
      return hitTriangle(x, y, depth)
    case 'pentagon':
      return hitPentagon(x, y, depth)
    case 'polar':
      return hitPolar(x, y, depth)
    case 'penrose':
      return hitPenrose(x, y, depth)
    case 'pinwheel':
      return hitPinwheel(x, y, depth)
    case 'cube':
      return hitCube(x, y, depth)
    case 'tri9':
      return hitTri9(x, y, depth)
    case 'hyperbolic':
      return hitHyperbolic(x, y, depth)
    case 'square': {
      if (x < 0 || y < 0 || x > 1 || y > 1) return null
      const n = 2 ** depth
      const col = Math.min(n - 1, Math.max(0, Math.floor(x * n)))
      const row = Math.min(n - 1, Math.max(0, Math.floor((1 - y) * n - 1e-12)))
      if (x === 1) return squareAddress(n - 1, row, depth, scheme)
      return squareAddress(col, row, depth, scheme)
    }
    case 'carpet': {
      if (x < 0 || y < 0 || x > 1 || y > 1) return null
      const n = 3 ** depth
      const col = Math.min(n - 1, Math.max(0, x >= 1 ? n - 1 : Math.floor(x * n)))
      const row = Math.min(n - 1, Math.max(0, y <= 0 ? n - 1 : Math.floor((1 - y) * n - 1e-12)))
      return carpetAddress(col, row, depth)
    }
  }
}

export function shapeBounds(shape: ShapeId, depth: number): Bounds {
  switch (shape) {
    case 'hex':
      return hexBounds(depth)
    case 'triangle':
      return triangleBounds()
    case 'pentagon':
      return pentagonBounds()
    case 'polar':
      return polarBounds()
    case 'penrose':
      return penroseBounds()
    case 'pinwheel':
      return pinwheelBounds()
    case 'cube':
      return cubeBounds()
    case 'tri9':
      return tri9Bounds()
    case 'hyperbolic':
      return hyperbolicBounds()
    case 'square':
    case 'carpet':
      return { minX: 0, minY: 0, maxX: 1, maxY: 1 }
  }
}
