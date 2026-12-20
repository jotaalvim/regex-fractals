/**
 * Hamming distance from a fixed-length address to the language of a regular
 * expression, over a shape's digit alphabet.
 *
 * The pattern is compiled to an NFA (Thompson), determinized, and then each
 * subdivision step relaxes a vector of min substitution-cost per DFA state.
 * Cost 0 consumes the cell's own digit; any other alphabet digit costs 1.
 * Search is unanchored unless the pattern uses ^ or $, matching JavaScript.
 *
 * Backreferences and lookarounds are not finite automata; those patterns
 * return ok: false so the UI can fall back to match / no match.
 */

import { compileAutomaton, type Automaton } from './automaton'

export type DistanceMachine = Automaton

const INF = 0xffff

export type DistanceCompile =
  | { ok: true; machine: DistanceMachine; impossible: boolean }
  | { ok: false; reason: string }

function canMatch(machine: DistanceMachine, depth: number): boolean {
  const width = machine.alphabet.length
  let prev = new Uint8Array(machine.states)
  prev[machine.start] = 1
  let sink = machine.acceptNow[machine.start] ? 1 : 0
  for (let i = 0; i < depth; i++) {
    if (sink) return true
    const next = new Uint8Array(machine.states)
    for (let q = 0; q < machine.states; q++) {
      if (!prev[q]) continue
      if (machine.acceptNow[q]) sink = 1
      const base = q * width
      for (let a = 0; a < width; a++) next[machine.delta[base + a]] = 1
    }
    prev = next
  }
  if (sink) return true
  for (let q = 0; q < machine.states; q++) {
    if (prev[q] && (machine.acceptNow[q] || machine.acceptEnd[q])) return true
  }
  return false
}

export function compileDistance(pattern: string, flags: string, alphabet: string, depth: number): DistanceCompile {
  if (!alphabet) {
    return { ok: false, reason: 'Edit distance doesn’t support this pattern yet. Showing match or no match instead.' }
  }
  const compiled = compileAutomaton(pattern, flags, alphabet)
  if (!compiled.ok) {
    const reason = compiled.reason.startsWith('Edit distance') || compiled.reason.startsWith('This pattern is too large')
      ? compiled.reason
      : 'Edit distance doesn’t support this pattern yet. Showing match or no match instead.'
    return { ok: false, reason }
  }
  return { ok: true, machine: compiled.machine, impossible: !canMatch(compiled.machine, depth) }
}

export type DistanceQuery = {
  distance(digits: ArrayLike<number>): number | null
}

export function createDistanceQuery(machine: DistanceMachine, depth: number): DistanceQuery {
  const levels: Uint16Array[] = []
  const sinks = new Uint16Array(depth + 1)
  for (let i = 0; i <= depth; i++) {
    const row = new Uint16Array(machine.states)
    row.fill(INF)
    levels.push(row)
  }
  levels[0][machine.start] = 0
  sinks[0] = machine.acceptNow[machine.start] ? 0 : INF
  const prev = new Int16Array(depth)
  prev.fill(-1)
  const scratch = new Uint16Array(machine.states)

  return {
    distance(digits: ArrayLike<number>): number | null {
      let diverge = 0
      while (diverge < depth && prev[diverge] === digits[diverge]) diverge++
      for (let k = diverge; k < depth; k++) {
        sinks[k + 1] = relax(machine, levels[k], sinks[k], digits[k], scratch)
        levels[k + 1].set(scratch)
        prev[k] = digits[k]
      }
      return readCost(machine, levels[depth], sinks[depth])
    },
  }
}

function relax(machine: DistanceMachine, src: Uint16Array, sink: number, digit: number, dest: Uint16Array): number {
  dest.fill(INF)
  let nextSink = sink
  const width = machine.alphabet.length
  for (let q = 0; q < machine.states; q++) {
    const cost = src[q]
    if (cost === INF) continue
    if (machine.acceptNow[q] && cost < nextSink) nextSink = cost
    const base = q * width
    for (let a = 0; a < width; a++) {
      const next = machine.delta[base + a]
      const step = cost + (a === digit ? 0 : 1)
      if (step < dest[next]) dest[next] = step
    }
  }
  return nextSink
}

function readCost(machine: DistanceMachine, costs: Uint16Array, sink: number): number | null {
  let best = sink
  for (let q = 0; q < machine.states; q++) {
    const cost = costs[q]
    if (cost === INF) continue
    if ((machine.acceptNow[q] || machine.acceptEnd[q]) && cost < best) best = cost
  }
  return best >= INF ? null : best
}

export function distanceOfAddress(machine: DistanceMachine, address: string): number | null {
  const digits = new Int16Array(address.length)
  for (let i = 0; i < address.length; i++) {
    const digit = machine.alphabet.indexOf(address[i])
    if (digit < 0) return null
    digits[i] = digit
  }
  return createDistanceQuery(machine, address.length).distance(digits)
}
