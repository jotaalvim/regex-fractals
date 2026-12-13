import type { Point, SquareScheme } from '../types'

export type SquareSpec = {
  id: SquareScheme
  label: string
  hint: string
  TL: string
  TR: string
  BL: string
  BR: string
}

export const SQUARE_SCHEMES: Record<SquareScheme, SquareSpec> = {
  classic: { id: 'classic', label: 'Math', hint: '2 | 1  /  3 | 4', TL: '2', TR: '1', BL: '3', BR: '4' },
  reading: { id: 'reading', label: 'Reading', hint: '1 | 2  /  3 | 4', TL: '1', TR: '2', BL: '3', BR: '4' },
  base0: { id: 'base0', label: 'Base 0', hint: '0 | 1  /  2 | 3', TL: '0', TR: '1', BL: '2', BR: '3' },
}

function bitsOf(spec: SquareSpec, digit: string): [number, number] | null {
  if (digit === spec.TL) return [0, 0]
  if (digit === spec.TR) return [1, 0]
  if (digit === spec.BL) return [0, 1]
  if (digit === spec.BR) return [1, 1]
  return null
}

export function squareAddress(col: number, row: number, depth: number, scheme: SquareScheme): string {
  const spec = SQUARE_SCHEMES[scheme]
  let addr = ''
  for (let level = depth - 1; level >= 0; level--) {
    const hx = (col >>> level) & 1
    const hy = (row >>> level) & 1
    addr += hy === 0 ? (hx === 0 ? spec.TL : spec.TR) : hx === 0 ? spec.BL : spec.BR
  }
  return addr
}

export function squareCell(address: string, scheme: SquareScheme): { col: number; row: number } | null {
  const spec = SQUARE_SCHEMES[scheme]
  let col = 0
  let row = 0
  for (let i = 0; i < address.length; i++) {
    const bits = bitsOf(spec, address[i])
    if (!bits) return null
    col = (col << 1) | bits[0]
    row = (row << 1) | bits[1]
  }
  return { col, row }
}

export function squarePolygon(address: string, scheme: SquareScheme): Point[] | null {
  const cell = squareCell(address, scheme)
  if (!cell) return null
  const n = 1 << address.length
  const s = 1 / n
  const x = cell.col * s
  const y = 1 - (cell.row + 1) * s
  return [
    { x, y },
    { x: x + s, y },
    { x: x + s, y: y + s },
    { x, y: y + s },
  ]
}

const CARPET = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

export function carpetAddress(col: number, row: number, depth: number): string {
  let stride = 3 ** (depth - 1)
  let addr = ''
  for (let level = 0; level < depth; level++) {
    const dx = Math.floor(col / stride) % 3
    const dy = Math.floor(row / stride) % 3
    addr += CARPET[dy * 3 + dx]
    stride /= 3
  }
  return addr
}

export function carpetCell(address: string): { col: number; row: number } | null {
  let col = 0
  let row = 0
  for (let i = 0; i < address.length; i++) {
    const d = address.charCodeAt(i) - 49
    if (d < 0 || d > 8) return null
    col = col * 3 + (d % 3)
    row = row * 3 + Math.floor(d / 3)
  }
  return { col, row }
}

export function carpetPolygon(address: string): Point[] | null {
  const cell = carpetCell(address)
  if (!cell) return null
  const n = 3 ** address.length
  const s = 1 / n
  const x = cell.col * s
  const y = 1 - (cell.row + 1) * s
  return [
    { x, y },
    { x: x + s, y },
    { x: x + s, y: y + s },
    { x, y: y + s },
  ]
}
