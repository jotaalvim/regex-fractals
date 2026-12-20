/**
 * Binary match / no-match evaluation using the shared DFA.
 *
 * Each address is a walk of integer states. For a node with `remaining` digits
 * still to consume, `dead` means no continuation can match and `all` means
 * every continuation matches, so a renderer can prune that subtree.
 */

import {
  compileAutomaton,
  matchAddress,
  matchDigits,
  stepAutomaton,
  type Automaton,
} from './automaton'
import type { ShapeId, SquareScheme } from './types'
import { shapeAlphabet } from './shapes'

export type BinaryCompile =
  | { ok: true; query: BinaryQuery }
  | { ok: false }

export type Prune = 'dead' | 'all' | 'mixed'

export type BinaryQuery = {
  machine: Automaton
  maxLen: number
  matchAddress(address: string): boolean
  matchDigits(digits: ArrayLike<number>, length?: number): boolean
  step(q: number, digit: number): number
  alreadyMatched(q: number): boolean
  leafMatched(q: number, seenAccept: boolean): boolean
  prune(q: number, remaining: number, seenAccept: boolean): Prune
}

function tableIndex(q: number, remaining: number, maxLen: number): number {
  return q * (maxLen + 1) + remaining
}

function buildPruneTables(machine: Automaton, maxLen: number): { can: Uint8Array; all: Uint8Array } {
  const states = machine.states
  const width = machine.alphabet.length
  const span = maxLen + 1
  const can = new Uint8Array(states * span)
  const all = new Uint8Array(states * span)

  for (let q = 0; q < states; q++) {
    const now = machine.acceptNow[q] !== 0
    const end = now || machine.acceptEnd[q] !== 0
    can[tableIndex(q, 0, maxLen)] = end ? 1 : 0
    all[tableIndex(q, 0, maxLen)] = end ? 1 : 0
    if (now) {
      for (let r = 0; r <= maxLen; r++) {
        can[tableIndex(q, r, maxLen)] = 1
        all[tableIndex(q, r, maxLen)] = 1
      }
    }
  }

  for (let r = 1; r <= maxLen; r++) {
    for (let q = 0; q < states; q++) {
      if (machine.acceptNow[q]) continue
      let any = 0
      let every = 1
      const base = q * width
      for (let a = 0; a < width; a++) {
        const next = machine.delta[base + a]
        const i = tableIndex(next, r - 1, maxLen)
        if (can[i]) any = 1
        if (!all[i]) every = 0
      }
      can[tableIndex(q, r, maxLen)] = any
      all[tableIndex(q, r, maxLen)] = every
    }
  }

  return { can, all }
}

export function compileBinary(pattern: string, flags: string, alphabet: string, maxLen: number): BinaryCompile {
  const compiled = compileAutomaton(pattern, flags, alphabet)
  if (!compiled.ok) return { ok: false }
  const machine = compiled.machine
  const limit = Math.max(0, maxLen)
  const { can, all } = buildPruneTables(machine, limit)
  return {
    ok: true,
    query: {
      machine,
      maxLen: limit,
      matchAddress(address: string): boolean {
        return matchAddress(machine, address)
      },
      matchDigits(digits: ArrayLike<number>, length = digits.length): boolean {
        return matchDigits(machine, digits, length)
      },
      step(q: number, digit: number): number {
        return stepAutomaton(machine, q, digit)
      },
      alreadyMatched(q: number): boolean {
        return machine.acceptNow[q] !== 0
      },
      leafMatched(q: number, seenAccept: boolean): boolean {
        return seenAccept || machine.acceptNow[q] !== 0 || machine.acceptEnd[q] !== 0
      },
      prune(q: number, remaining: number, seenAccept: boolean): Prune {
        if (seenAccept || machine.acceptNow[q]) return 'all'
        if (remaining < 0) return 'mixed'
        const r = Math.min(remaining, limit)
        const i = tableIndex(q, r, limit)
        if (!can[i]) return 'dead'
        if (all[i]) return 'all'
        return 'mixed'
      },
    },
  }
}

export function compileBinaryForShape(
  pattern: string,
  flags: string,
  shape: ShapeId,
  scheme: SquareScheme,
  depth: number,
): BinaryCompile {
  return compileBinary(pattern, flags, shapeAlphabet(shape, scheme), depth)
}

/** Parent geometry equals the union of descendant leaves, so a uniform subtree can be painted once. */
export function parentPaintSafe(shape: ShapeId): boolean {
  return (
    shape === 'square' ||
    shape === 'carpet' ||
    shape === 'triangle' ||
    shape === 'polar' ||
    shape === 'pinwheel' ||
    shape === 'cube' ||
    shape === 'tri9' ||
    shape === 'penrose'
  )
}

function penroseKind(prefix: string): 'A' | 'O' {
  let kind: 'A' | 'O' = 'A'
  for (let i = 1; i < prefix.length; i++) {
    const digit = prefix[i]
    if (kind === 'A') kind = digit === '3' ? 'O' : 'A'
    else kind = digit === '2' ? 'O' : 'A'
  }
  return kind
}

/** Digit characters that are real children of `prefix` for this shape. */
export function childDigits(shape: ShapeId, prefix: string, scheme: SquareScheme): string {
  if (shape === 'cube') return prefix.length === 0 ? '123' : '1234'
  if (shape === 'penrose') {
    if (prefix.length === 0) return '0123456789'
    return penroseKind(prefix) === 'A' ? '123' : '12'
  }
  if (shape === 'hyperbolic') {
    if (prefix.length === 0) return '0'
    return '0123'
  }
  return shapeAlphabet(shape, scheme)
}

export function digitIndex(alphabet: string, digit: string): number {
  return alphabet.indexOf(digit)
}

export function leafCount(shape: ShapeId, prefix: string, depth: number, scheme: SquareScheme): number {
  if (shape === 'hyperbolic') {
    // Variable-length tiles: remaining work is not a uniform power.
    return 1
  }
  const remaining = depth - prefix.length
  if (remaining <= 0) return 1
  if (shape === 'penrose') {
    return penroseLeaves(prefix, remaining)
  }
  if (shape === 'cube') {
    if (prefix.length === 0) return 3 * 4 ** Math.max(0, depth - 1)
    return 4 ** remaining
  }
  const width = childDigits(shape, prefix, scheme).length
  return width ** remaining
}

const penroseMemo = new Map<string, number>()

function penroseLeaves(prefix: string, remaining: number): number {
  if (remaining <= 0) return 1
  if (prefix.length === 0) {
    let total = 0
    for (let d = 0; d <= 9; d++) total += penroseLeaves(String(d), remaining - 1)
    return total
  }
  const kind = penroseKind(prefix)
  const key = kind + remaining
  const hit = penroseMemo.get(key)
  if (hit !== undefined) return hit
  const n =
    kind === 'A'
      ? 2 * penroseKindLeaves('A', remaining - 1) + penroseKindLeaves('O', remaining - 1)
      : penroseKindLeaves('A', remaining - 1) + penroseKindLeaves('O', remaining - 1)
  penroseMemo.set(key, n)
  return n
}

function penroseKindLeaves(kind: 'A' | 'O', levels: number): number {
  if (levels <= 0) return 1
  const key = kind + levels
  const hit = penroseMemo.get(key)
  if (hit !== undefined) return hit
  const n =
    kind === 'A'
      ? 2 * penroseKindLeaves('A', levels - 1) + penroseKindLeaves('O', levels - 1)
      : penroseKindLeaves('A', levels - 1) + penroseKindLeaves('O', levels - 1)
  penroseMemo.set(key, n)
  return n
}
