import { compileBinaryForShape, childDigits, digitIndex, leafCount, parentPaintSafe } from './binaryMatch'
import { GALLERY } from './gallery/catalog'
import { PRESETS } from './presets'
import {
  SHAPE_ORDER,
  SHAPES,
  addressFromIndex,
  cellCount,
  gridAddress,
  gridSize,
  shapeAlphabet,
} from './shapes'
import type { ShapeId, SquareScheme } from './types'

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg)
}

function jsMatch(source: string, flags: string, address: string): boolean {
  const re = new RegExp(source, flags)
  re.lastIndex = 0
  return re.test(address)
}

function eachAddress(shape: ShapeId, depth: number, scheme: SquareScheme, visit: (address: string) => void): void {
  const n = gridSize(shape, depth)
  if (n !== null) {
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) visit(gridAddress(shape, col, row, depth, scheme))
    }
    return
  }
  const total = cellCount(shape, depth)
  for (let i = 0; i < total; i++) visit(addressFromIndex(shape, i, depth))
}

function checkShapePattern(
  shape: ShapeId,
  depth: number,
  scheme: SquareScheme,
  source: string,
  flags: string,
  invert: boolean,
): { compiled: boolean; cells: number } {
  try {
    void new RegExp(source, flags)
  } catch {
    return { compiled: false, cells: 0 }
  }
  const compiled = compileBinaryForShape(source, flags, shape, scheme, depth)
  if (!compiled.ok) return { compiled: false, cells: 0 }
  const query = compiled.query
  let cells = 0
  eachAddress(shape, depth, scheme, (address) => {
    const js = jsMatch(source, flags, address)
    const dfa = query.matchAddress(address)
    const litJs = invert ? !js : js
    const litDfa = invert ? !dfa : dfa
    if (js !== dfa || litJs !== litDfa) {
      throw new Error(
        `${shape} d${depth} ${scheme} /${source}/${flags} invert=${invert} ${address}: js=${js} dfa=${dfa}`,
      )
    }
    cells++
  })
  return { compiled: true, cells }
}

function prefixesOf(shape: ShapeId, depth: number, scheme: SquareScheme): string[] {
  const out: string[] = ['']
  const walk = (prefix: string) => {
    if (prefix.length >= depth) return
    const digits = childDigits(shape, prefix, scheme)
    for (let i = 0; i < digits.length; i++) {
      const next = prefix + digits[i]
      if (shape === 'hyperbolic' && next.length > 1 && !next.startsWith('0')) continue
      out.push(next)
      walk(next)
    }
  }
  walk('')
  return out
}

function descendantAddresses(shape: ShapeId, prefix: string, depth: number, scheme: SquareScheme): string[] {
  if (shape === 'hyperbolic') return []
  const out: string[] = []
  const walk = (addr: string) => {
    if (addr.length === depth) {
      out.push(addr)
      return
    }
    const digits = childDigits(shape, addr, scheme)
    for (let i = 0; i < digits.length; i++) walk(addr + digits[i])
  }
  if (prefix.length === 0) {
    const digits = childDigits(shape, '', scheme)
    for (let i = 0; i < digits.length; i++) walk(digits[i])
  } else walk(prefix)
  return out
}

function checkPrune(shape: ShapeId, depth: number, scheme: SquareScheme, source: string, flags: string): void {
  if (shape === 'hyperbolic') return
  const compiled = compileBinaryForShape(source, flags, shape, scheme, depth)
  if (!compiled.ok) return
  const query = compiled.query
  const alphabet = query.machine.alphabet
  for (const prefix of prefixesOf(shape, depth, scheme)) {
    if (prefix.length > depth) continue
    let q = query.machine.start
    let seen = query.alreadyMatched(q)
    let valid = true
    for (let i = 0; i < prefix.length; i++) {
      const digit = digitIndex(alphabet, prefix[i])
      if (digit < 0) {
        valid = false
        break
      }
      q = query.step(q, digit)
      if (query.alreadyMatched(q)) seen = true
    }
    if (!valid) continue
    const remaining = depth - prefix.length
    const prune = query.prune(q, remaining, seen)
    if (prune === 'mixed') continue
    const leaves = descendantAddresses(shape, prefix, depth, scheme)
    if (prefix.length > 0) {
      assert(leaves.length === leafCount(shape, prefix, depth, scheme), `${shape} leafCount ${prefix}`)
    }
    for (const address of leaves) {
      const matched = query.matchAddress(address)
      if (prune === 'all' && !matched) {
        throw new Error(`${shape} /${source}/${flags} prune-all but ${address} misses`)
      }
      if (prune === 'dead' && matched) {
        throw new Error(`${shape} /${source}/${flags} prune-dead but ${address} matches`)
      }
    }
  }
}

const SCHEMES: SquareScheme[] = ['reading', 'classic', 'base0']

const CORE_PATTERNS: Array<[string, string]> = [
  ['^[123]*$', ''],
  ['[23]$', ''],
  ['^[12]', ''],
  ['[12]*', ''],
  ['', ''],
  ['^$', ''],
  ['^4$', ''],
  ['4', ''],
  ['^[14]+$', ''],
  ['[13][24]', ''],
  ['[^4]', ''],
  ['^[123]{2}$', ''],
  ['^1|4', ''],
  ['(?:12|3)+', ''],
  ['.*', ''],
  ['^', ''],
  ['$', ''],
  ['.', ''],
  ['.+', ''],
  ['1.*2', ''],
  ['1|2|3|4', ''],
  ['1?', ''],
  ['1??', ''],
  ['()', ''],
  ['(1)', ''],
  ['1{2,3}', ''],
  ['1{0}', ''],
  ['[1-3]', ''],
  ['\\d', ''],
  ['\\w', ''],
  ['\\s', ''],
  ['\\D', ''],
  ['1|', ''],
  ['|1', ''],
  ['0', ''],
  ['5', ''],
  ['9', ''],
  ['^0$', ''],
  ['^0[0-3]?$', ''],
  ['[02]$', ''],
  ['^00', ''],
  ['^[0-9]1*$', ''],
  ['^[135]+$', ''],
  ['^[^5]*$', ''],
  ['^[1-5]*$', ''],
  ['a', 'y'],
  ['1', 'y'],
  ['^1', 'y'],
  ['', 'y'],
  ['.*', 'y'],
  ['2*', 'y'],
  ['1', 'g'],
  ['1', 'i'],
  ['[A-D]', 'i'],
  ['[a-z]', 'i'],
  ['[^a-z]', 'i'],
  ['.', 's'],
  ['^1', 'm'],
  ['1$', 'm'],
  ['1', 'u'],
  ['1', 'gy'],
  ['1', 'gim'],
  ['[1234]', 'uy'],
]

const FALLBACK = ['(.)\\1', '(?=1)', '(?!1)', '(?<=1)', '(.)\\1..\\1', '[^]', '\\b1', '(?<n>1)']

const DEPTHS: Record<ShapeId, number[]> = {
  hex: [2, 3],
  square: [4, 5],
  triangle: [4, 5],
  carpet: [2, 3],
  pentagon: [2, 3],
  polar: [4, 5],
  penrose: [3, 4],
  pinwheel: [2, 3],
  cube: [3, 4],
  tri9: [2, 3],
  hyperbolic: [3, 4, 5],
}

let compared = 0
let compiledCases = 0
let fallbackCases = 0

for (const shape of SHAPE_ORDER) {
  const schemes: SquareScheme[] = shape === 'square' ? SCHEMES : ['reading']
  for (const scheme of schemes) {
    for (const depth of DEPTHS[shape]) {
      for (const invert of [false, true]) {
        for (const [source, flags] of CORE_PATTERNS) {
          const result = checkShapePattern(shape, depth, scheme, source, flags, invert)
          if (result.compiled) {
            compiledCases++
            compared += result.cells
          }
        }
        for (const preset of PRESETS[shape]) {
          const result = checkShapePattern(shape, depth, scheme, preset.source, '', invert)
          if (result.compiled) {
            compiledCases++
            compared += result.cells
          } else fallbackCases++
        }
      }
      for (const source of FALLBACK) {
        const compiled = compileBinaryForShape(source, '', shape, scheme, depth)
        assert(!compiled.ok, `${source} should fall back on ${shape}`)
        fallbackCases++
        eachAddress(shape, depth, scheme, (address) => {
          const js = jsMatch(source, '', address)
          void js
        })
      }
      checkPrune(shape, depth, scheme, '^[123]*$', '')
      checkPrune(shape, depth, scheme, '4', '')
      checkPrune(shape, depth, scheme, '[23]$', '')
      checkPrune(shape, depth, scheme, '.*', '')
      checkPrune(shape, depth, scheme, '^$', '')
      checkPrune(shape, depth, scheme, '', '')
    }
  }
}

for (const entry of GALLERY) {
  if (!entry.compiles) continue
  for (const invert of [false, true]) {
    const result = checkShapePattern('square', 5, 'reading', entry.regex, '', invert)
    if (result.compiled) {
      compiledCases++
      compared += result.cells
      checkPrune('square', 4, 'reading', entry.regex, '')
    } else {
      fallbackCases++
      try {
        eachAddress('square', 4, 'reading', (address) => {
          jsMatch(entry.regex, '', address)
        })
      } catch (err) {
        throw new Error(`gallery fallback ${entry.regex}: ${err instanceof Error ? err.message : err}`)
      }
    }
  }
}

assert(parentPaintSafe('triangle') && !parentPaintSafe('hex') && !parentPaintSafe('pentagon') && !parentPaintSafe('hyperbolic'), 'parent paint safety')
assert(compared > 0 && compiledCases > 0 && fallbackCases > 0, 'checks ran')
assert(shapeAlphabet('square', 'base0') === '0123', 'base0 alphabet')
assert(SHAPES.hyperbolic.maxDepth >= 5, 'hyperbolic depth')

console.log(`binary dfa ok: ${compared} cells, ${compiledCases} compiled cases, ${fallbackCases} fallbacks`)
