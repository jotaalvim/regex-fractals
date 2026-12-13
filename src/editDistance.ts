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

const INF = 0xffff
const MAX_NFA = 220
const MAX_DFA = 480
const MAX_REPEAT = 24

export type DistanceMachine = {
  alphabet: string
  states: number
  start: number
  delta: Int16Array
  acceptNow: Uint8Array
  acceptEnd: Uint8Array
}

export type DistanceCompile =
  | { ok: true; machine: DistanceMachine; impossible: boolean }
  | { ok: false; reason: string }

class EditUnsupported extends Error {}

type Frag = { start: number; accept: number; assertion: boolean }

class Builder {
  states = 0
  eps: number[][] = []
  bol: number[][] = []
  eol: number[][] = []
  sym: { chars: string; to: number }[][] = []
  accept = -1

  fresh(): number {
    if (this.states >= MAX_NFA) {
      throw new EditUnsupported('This pattern is too large to turn into an automaton. Showing match or no match instead.')
    }
    const id = this.states++
    this.eps.push([])
    this.bol.push([])
    this.eol.push([])
    this.sym.push([])
    return id
  }
}

function epsilon(b: Builder): Frag {
  const start = b.fresh()
  const accept = b.fresh()
  b.eps[start].push(accept)
  return { start, accept, assertion: false }
}

function symbolFrag(b: Builder, chars: string): Frag {
  const start = b.fresh()
  const accept = b.fresh()
  if (chars.length > 0) b.sym[start].push({ chars, to: accept })
  return { start, accept, assertion: false }
}

function concat(b: Builder, parts: Frag[]): Frag {
  if (parts.length === 0) return epsilon(b)
  let acc = parts[0]
  for (let i = 1; i < parts.length; i++) {
    b.eps[acc.accept].push(parts[i].start)
    acc = { start: acc.start, accept: parts[i].accept, assertion: false }
  }
  return acc
}

function alternate(b: Builder, left: Frag, right: Frag): Frag {
  const start = b.fresh()
  const accept = b.fresh()
  b.eps[start].push(left.start, right.start)
  b.eps[left.accept].push(accept)
  b.eps[right.accept].push(accept)
  return { start, accept, assertion: false }
}

function star(b: Builder, frag: Frag): Frag {
  const start = b.fresh()
  const accept = b.fresh()
  b.eps[start].push(frag.start, accept)
  b.eps[frag.accept].push(frag.start, accept)
  return { start, accept, assertion: false }
}

function plus(b: Builder, frag: Frag): Frag {
  const accept = b.fresh()
  b.eps[frag.accept].push(frag.start, accept)
  return { start: frag.start, accept, assertion: false }
}

function optional(b: Builder, frag: Frag): Frag {
  const start = b.fresh()
  const accept = b.fresh()
  b.eps[start].push(frag.start, accept)
  b.eps[frag.accept].push(accept)
  return { start, accept, assertion: false }
}

class Parser {
  private i = 0
  readonly b: Builder

  constructor(
    private readonly src: string,
    private readonly alphabet: string,
    b?: Builder,
  ) {
    this.b = b ?? new Builder()
  }

  parseTop(sticky: boolean): void {
    const frag = this.alternation()
    if (this.i !== this.src.length) {
      throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
    }
    const wrapped = sticky ? frag : this.withSearch(frag)
    this.b.accept = wrapped.accept
    this.start = wrapped.start
  }

  start = 0

  private withSearch(frag: Frag): Frag {
    const skip = this.b.fresh()
    this.b.eps[skip].push(frag.start)
    this.b.sym[skip].push({ chars: this.alphabet, to: skip })
    return { start: skip, accept: frag.accept, assertion: false }
  }

  private peek(): string {
    return this.i < this.src.length ? this.src[this.i] : ''
  }

  private alternation(): Frag {
    let left = this.concatenation()
    while (this.peek() === '|') {
      this.i++
      left = alternate(this.b, left, this.concatenation())
    }
    return left
  }

  private concatenation(): Frag {
    const parts: Frag[] = []
    while (this.i < this.src.length && this.peek() !== '|' && this.peek() !== ')') {
      parts.push(this.quantified())
    }
    return concat(this.b, parts)
  }

  private quantified(): Frag {
    const atomStart = this.i
    const atom = this.atom()
    const atomEnd = this.i
    const q = this.peek()
    if (q !== '*' && q !== '+' && q !== '?' && q !== '{') return atom
    if (atom.assertion) {
      throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
    }
    if (q === '{') return this.braces(this.src.slice(atomStart, atomEnd))
    this.i++
    if (this.peek() === '?') this.i++
    if (q === '*') return star(this.b, atom)
    if (q === '+') return plus(this.b, atom)
    return optional(this.b, atom)
  }

  private braces(atomSrc: string): Frag {
    this.i++ // {
    let n = 0
    if (!/\d/.test(this.peek())) {
      throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
    }
    while (/\d/.test(this.peek())) n = n * 10 + Number(this.src[this.i++])
    let m = n
    let unbounded = false
    if (this.peek() === ',') {
      this.i++
      if (this.peek() === '}') unbounded = true
      else {
        m = 0
        if (!/\d/.test(this.peek())) {
          throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
        }
        while (/\d/.test(this.peek())) m = m * 10 + Number(this.src[this.i++])
      }
    }
    if (this.peek() !== '}') {
      throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
    }
    this.i++
    if (this.peek() === '?') this.i++
    if (n > MAX_REPEAT || (!unbounded && m > MAX_REPEAT) || (!unbounded && m < n)) {
      throw new EditUnsupported('This pattern is too large to turn into an automaton. Showing match or no match instead.')
    }
    const copy = () => new Parser(atomSrc, this.alphabet, this.b).parseAtomOnly()
    const parts: Frag[] = []
    for (let k = 0; k < n; k++) parts.push(copy())
    if (unbounded) {
      parts.push(star(this.b, copy()))
    } else {
      for (let k = n; k < m; k++) parts.push(optional(this.b, copy()))
    }
    return concat(this.b, parts)
  }

  parseAtomOnly(): Frag {
    const frag = this.atom()
    if (this.i !== this.src.length) {
      throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
    }
    return frag
  }

  private atom(): Frag {
    const ch = this.peek()
    if (ch === '(') return this.group()
    if (ch === '[') return symbolFrag(this.b, this.charClass())
    if (ch === '.') {
      this.i++
      return symbolFrag(this.b, this.alphabet)
    }
    if (ch === '^') {
      this.i++
      const start = this.b.fresh()
      const accept = this.b.fresh()
      this.b.bol[start].push(accept)
      return { start, accept, assertion: true }
    }
    if (ch === '$') {
      this.i++
      const start = this.b.fresh()
      const accept = this.b.fresh()
      this.b.eol[start].push(accept)
      return { start, accept, assertion: true }
    }
    if (ch === '\\') return symbolFrag(this.b, this.escapeSet(false))
    if (ch === '' || ')|*+?{}'.includes(ch)) {
      throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
    }
    this.i++
    return symbolFrag(this.b, this.alphabet.includes(ch) ? ch : '')
  }

  private group(): Frag {
    this.i++
    if (this.peek() === '?') {
      if (this.src.startsWith('?:', this.i)) this.i += 2
      else throw new EditUnsupported('Edit distance can’t use lookarounds. Showing match or no match instead.')
    }
    const inner = this.alternation()
    if (this.peek() !== ')') {
      throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
    }
    this.i++
    return inner
  }

  private charClass(): string {
    this.i++ // [
    let neg = false
    if (this.peek() === '^') {
      neg = true
      this.i++
    }
    const included = new Set<string>()
    if (this.peek() === ']') {
      included.add(']')
      this.i++
    }
    while (this.peek() && this.peek() !== ']') {
      const start = this.classAtom()
      if (this.peek() === '-' && this.src[this.i + 1] && this.src[this.i + 1] !== ']') {
        this.i++
        const end = this.classAtom()
        const a = start.codePointAt(0) ?? 0
        const c = end.codePointAt(0) ?? 0
        const lo = Math.min(a, c)
        const hi = Math.max(a, c)
        if (hi - lo > 512) {
          throw new EditUnsupported('This pattern is too large to turn into an automaton. Showing match or no match instead.')
        }
        for (let code = lo; code <= hi; code++) included.add(String.fromCodePoint(code))
      } else if (start.startsWith('\u0000set:')) {
        for (const ch of start.slice(5)) included.add(ch)
      } else included.add(start)
    }
    if (this.peek() !== ']') {
      throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
    }
    this.i++
    let chars = ''
    for (const ch of this.alphabet) {
      const has = included.has(ch)
      if (neg ? !has : has) chars += ch
    }
    return chars
  }

  /** A single class item. A shorthand escape returns a tagged set string. */
  private classAtom(): string {
    if (this.peek() === '\\') return this.escapeSet(true)
    const ch = this.src[this.i++]
    return ch
  }

  private escapeSet(inClass: boolean): string {
    this.i++ // backslash
    const e = this.src[this.i++]
    if (!e) throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
    if (!inClass && e >= '1' && e <= '9') {
      throw new EditUnsupported('Edit distance can’t use backreferences. Showing match or no match instead.')
    }
    if (e === 'd' || e === 'D') return this.shorthand(inClass, (ch) => ch >= '0' && ch <= '9', e === 'd')
    if (e === 'w' || e === 'W') return this.shorthand(inClass, (ch) => /[A-Za-z0-9_]/.test(ch), e === 'w')
    if (e === 's' || e === 'S') return this.shorthand(inClass, (ch) => ch === ' ' || ch === '\t' || ch === '\n', e === 's')
    const literal = this.escapeLiteral(e)
    if (inClass) return literal
    return this.alphabet.includes(literal) ? literal : ''
  }

  private escapeLiteral(e: string): string {
    if (e === 'n') return '\n'
    if (e === 't') return '\t'
    if (e === 'r') return '\r'
    if (e === 'f') return '\f'
    if (e === 'v') return '\v'
    if (e === '0') return '\0'
    if ('\\^$.|?*+()[]{}-/'.includes(e) || e === '-') return e
    if (e >= '0' && e <= '9') return e
    throw new EditUnsupported('Edit distance doesn’t support this pattern yet. Showing match or no match instead.')
  }

  private shorthand(inClass: boolean, pred: (ch: string) => boolean, positive: boolean): string {
    let chars = ''
    for (const ch of this.alphabet) {
      if (pred(ch) === positive) chars += ch
    }
    return inClass ? `\u0000set:${chars}` : chars
  }
}

function closure(builder: Builder, seeds: number[], bol: boolean, eol: boolean): number[] {
  const seen = new Uint8Array(builder.states)
  const stack: number[] = []
  for (const seed of seeds) {
    if (seed >= 0 && seed < builder.states && !seen[seed]) {
      seen[seed] = 1
      stack.push(seed)
    }
  }
  while (stack.length > 0) {
    const state = stack.pop() as number
    const lists = [builder.eps[state]]
    if (bol) lists.push(builder.bol[state])
    if (eol) lists.push(builder.eol[state])
    for (const list of lists) {
      for (const next of list) {
        if (!seen[next]) {
          seen[next] = 1
          stack.push(next)
        }
      }
    }
  }
  const out: number[] = []
  for (let i = 0; i < seen.length; i++) if (seen[i]) out.push(i)
  return out
}

function buildMachine(builder: Builder, alphabet: string, start: number): DistanceMachine {
  const accept = builder.accept
  const index = new Map<string, number>()
  const sets: number[][] = []
  const queue: number[] = []

  const add = (set: number[]): number => {
    const key = set.join(',')
    const found = index.get(key)
    if (found !== undefined) return found
    if (sets.length >= MAX_DFA) {
      throw new EditUnsupported('This pattern is too large to turn into an automaton. Showing match or no match instead.')
    }
    const id = sets.length
    sets.push(set)
    index.set(key, id)
    queue.push(id)
    return id
  }

  const startSet = closure(builder, [start], true, false)
  const startId = add(startSet)
  const rows: number[][] = []

  while (queue.length > 0) {
    const id = queue.shift() as number
    const set = sets[id]
    const row: number[] = []
    for (let a = 0; a < alphabet.length; a++) {
      const ch = alphabet[a]
      const moved: number[] = []
      for (const state of set) {
        for (const edge of builder.sym[state]) {
          if (edge.chars.includes(ch)) moved.push(edge.to)
        }
      }
      if (moved.length === 0) row.push(-1)
      else row.push(add(closure(builder, moved, false, false)))
    }
    rows[id] = row
  }

  const dead = sets.length
  const states = dead + 1
  const delta = new Int16Array(states * alphabet.length)
  const acceptNow = new Uint8Array(states)
  const acceptEnd = new Uint8Array(states)
  for (let id = 0; id < sets.length; id++) {
    const set = sets[id]
    acceptNow[id] = set.includes(accept) ? 1 : 0
    acceptEnd[id] = closure(builder, set, false, true).includes(accept) ? 1 : 0
    for (let a = 0; a < alphabet.length; a++) {
      const dest = rows[id][a]
      delta[id * alphabet.length + a] = dest < 0 ? dead : dest
    }
  }
  for (let a = 0; a < alphabet.length; a++) delta[dead * alphabet.length + a] = dead

  return { alphabet, states, start: startId, delta, acceptNow, acceptEnd }
}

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
  try {
    if (!alphabet) {
      return { ok: false, reason: 'Edit distance doesn’t support this pattern yet. Showing match or no match instead.' }
    }
    const parser = new Parser(pattern, alphabet)
    parser.parseTop(flags.includes('y'))
    const machine = buildMachine(parser.b, alphabet, parser.start)
    return { ok: true, machine, impossible: !canMatch(machine, depth) }
  } catch (err) {
    if (err instanceof EditUnsupported) return { ok: false, reason: err.message }
    return { ok: false, reason: 'Edit distance doesn’t support this pattern yet. Showing match or no match instead.' }
  }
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
