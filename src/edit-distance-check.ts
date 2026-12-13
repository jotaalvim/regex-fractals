import { compileDistance, createDistanceQuery, distanceOfAddress } from './editDistance'

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg)
}

function brute(address: string, alphabet: string, source: string, flags = ''): number | null {
  const width = alphabet.length
  const depth = address.length
  const total = width ** depth
  const re = new RegExp(source, flags.replace(/g/g, ''))
  let best: number | null = null
  const chars = new Array<string>(depth)
  for (let mask = 0; mask < total; mask++) {
    let value = mask
    let dist = 0
    for (let i = depth - 1; i >= 0; i--) {
      const digit = value % width
      value = Math.floor(value / width)
      chars[i] = alphabet[digit]
      if (chars[i] !== address[i]) dist++
    }
    re.lastIndex = 0
    if (re.test(chars.join(''))) {
      if (best === null || dist < best) best = dist
    }
  }
  return best
}

function checkAll(alphabet: string, source: string, depth: number, flags = ''): void {
  const compiled = compileDistance(source, flags, alphabet, depth)
  assert(compiled.ok, `${source} should compile (${compiled.ok ? '' : compiled.reason})`)
  if (!compiled.ok) return
  const query = createDistanceQuery(compiled.machine, depth)
  const width = alphabet.length
  const total = width ** depth
  const digits = new Array<number>(depth).fill(0)
  for (let n = 0; n < total; n++) {
    let value = n
    let address = ''
    for (let i = depth - 1; i >= 0; i--) {
      digits[i] = value % width
      value = Math.floor(value / width)
      address = alphabet[digits[i]] + address
    }
    const got = query.distance(digits)
    const expect = brute(address, alphabet, source, flags)
    const single = distanceOfAddress(compiled.machine, address)
    if (got !== expect || single !== expect) {
      throw new Error(`${source} on ${address}: dp ${got}, single ${single}, brute ${expect}, impossible ${compiled.impossible}`)
    }
  }
  const any = brute(alphabet[0].repeat(depth), alphabet, source, flags)
  assert(compiled.impossible === (any === null && total > 0 && brute(alphabet[alphabet.length - 1].repeat(depth), alphabet, source, flags) === null), 'impossible flag')
  // impossible flag: if ANY string matches, impossible is false. Check one full scan.
  let saw: number | null = null
  for (let n = 0; n < total && saw === null; n++) {
    let value = n
    const chars = new Array<string>(depth)
    for (let i = depth - 1; i >= 0; i--) {
      chars[i] = alphabet[value % width]
      value = Math.floor(value / width)
    }
    if (brute(chars.join(''), alphabet, source, flags) !== null) {
      // brute of a matching string is 0 if it matches itself; we only need existence
      saw = 0
    }
  }
  // Recompute existence directly
  let exists = false
  const re = new RegExp(source, flags.replace(/g/g, ''))
  for (let n = 0; n < total; n++) {
    let value = n
    const chars = new Array<string>(depth)
    for (let i = depth - 1; i >= 0; i--) {
      chars[i] = alphabet[value % width]
      value = Math.floor(value / width)
    }
    re.lastIndex = 0
    if (re.test(chars.join(''))) {
      exists = true
      break
    }
  }
  assert(compiled.impossible === !exists, `${source} impossible=${compiled.impossible} exists=${exists}`)
}

const square = '1234'
checkAll(square, '^[123]*$', 3)
checkAll(square, '[23]$', 3)
checkAll(square, '^[12]', 3)
checkAll(square, '[12]*', 2)
checkAll(square, '', 2)
checkAll(square, '^$', 2)
checkAll(square, '^4$', 2)
checkAll(square, '4', 3)
checkAll(square, '^[14]+$', 3)
checkAll(square, '[13][24]', 3)
checkAll(square, '[^4]', 2)
checkAll(square, '^[123]{2}$', 2)
checkAll(square, '^1|4', 3)
checkAll(square, '(?:12|3)+', 3)
checkAll('0123456', '0', 2)
checkAll('0123456', '^[135]*$', 2)
checkAll('0123456', '^[1-6]*$', 2)
checkAll('123456789', '^[^5]*$', 2)
checkAll('012345', '^[1-5]*$', 2)
checkAll(square, 'a', 2, 'y')

// Sierpinski distance is the count of 4s.
{
  const compiled = compileDistance('^[123]*$', '', square, 4)
  assert(compiled.ok && !compiled.impossible, 'sierpinski compiles')
  if (compiled.ok) {
    assert(distanceOfAddress(compiled.machine, '1231') === 0, 'no fours')
    assert(distanceOfAddress(compiled.machine, '4444') === 4, 'four fours')
    assert(distanceOfAddress(compiled.machine, '1423') === 1, 'one four')
  }
}

const backref = compileDistance('(.)\\1', '', square, 3)
assert(!backref.ok, 'backreference is rejected')

const look = compileDistance('(?=1)', '', square, 2)
assert(!look.ok, 'lookahead is rejected')

console.log('edit distance ok')
