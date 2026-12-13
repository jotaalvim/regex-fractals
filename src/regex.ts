export type Compiled =
  | { ok: true; re: RegExp; source: string; flags: string }
  | { ok: false; error: string }

/**
 * Accept a bare JavaScript pattern, or a /pattern/flags literal.
 * An opening slash that has not been closed yet is treated as source text,
 * so the field does not flash an error while a literal is being typed.
 */
export function compileRegex(input: string): Compiled {
  let source = input
  let flags = ''
  if (input.startsWith('/')) {
    let i = 1
    let body = ''
    let closed = false
    while (i < input.length) {
      const ch = input[i]
      if (ch === '\\') {
        body += ch
        if (i + 1 < input.length) body += input[i + 1]
        i += 2
        continue
      }
      if (ch === '/') {
        closed = true
        break
      }
      body += ch
      i++
    }
    if (closed) {
      source = body
      flags = input.slice(i + 1)
      if (!/^[gimsuy]*$/.test(flags)) {
        return { ok: false, error: `Unknown flag in /${flags || ''}/. Use g, i, m, s, u, or y.` }
      }
    }
  }
  try {
    const re = new RegExp(source, flags)
    return { ok: true, re, source, flags }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid regular expression'
    return { ok: false, error: message }
  }
}

export type GroupView = { label: string; value: string | null }

export type Inspection = {
  address: string
  matched: boolean
  matchText: string
  matchIndex: number
  groups: GroupView[]
}

export function inspectAddress(re: RegExp, address: string): Inspection {
  re.lastIndex = 0
  const match = re.exec(address)
  if (!match) {
    return { address, matched: false, matchText: '', matchIndex: 0, groups: [] }
  }
  const groups: GroupView[] = []
  for (let i = 1; i < match.length; i++) {
    groups.push({ label: `$${i}`, value: match[i] === undefined ? null : match[i] })
  }
  if (match.groups) {
    for (const [name, value] of Object.entries(match.groups)) {
      groups.push({ label: name, value: value === undefined ? null : value })
    }
  }
  return {
    address,
    matched: true,
    matchText: match[0],
    matchIndex: match.index,
    groups,
  }
}
