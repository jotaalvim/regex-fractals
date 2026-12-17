import { PALETTE_ORDER } from './color'
import { SHAPES, SHAPE_ORDER } from './shapes'
import {
  LANDING_PATTERN,
  MAX_PATTERN_LENGTH,
  defaultFractal,
  defaultPattern,
  encodeParam,
  fractalHref,
  parseFractalSearch,
  serializeFractal,
  type FractalQuery,
} from './share'

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg)
}

function same(a: FractalQuery, b: FractalQuery, msg: string): void {
  assert(a.shape === b.shape, `${msg} shape ${a.shape} !== ${b.shape}`)
  assert(a.pattern === b.pattern, `${msg} pattern ${JSON.stringify(a.pattern)} !== ${JSON.stringify(b.pattern)}`)
  assert(a.depth === b.depth, `${msg} depth ${a.depth} !== ${b.depth}`)
  assert(a.mode === b.mode, `${msg} mode ${a.mode} !== ${b.mode}`)
  assert(a.palette === b.palette, `${msg} palette ${a.palette} !== ${b.palette}`)
  assert(a.scheme === b.scheme, `${msg} scheme ${a.scheme} !== ${b.scheme}`)
  assert(a.invert === b.invert, `${msg} invert ${a.invert} !== ${b.invert}`)
  assert(a.theme === b.theme, `${msg} theme ${a.theme} !== ${b.theme}`)
}

function roundTrip(state: FractalQuery, msg: string): void {
  const query = serializeFractal(state)
  const back = parseFractalSearch(query, state.theme === 'dark' ? 'light' : 'dark')
  same(back, state, msg)
  const href = fractalHref(state, 'https://jotaalvim.github.io', '/regex-fractals/')
  const url = new URL(href)
  assert(url.pathname === '/regex-fractals/', `${msg} pathname ${url.pathname}`)
  same(parseFractalSearch(url.search, 'dark'), state, `${msg} via URL`)
  const local = new URL(fractalHref(state, 'http://localhost:5173', '/'))
  assert(local.pathname === '/', `${msg} local pathname`)
  same(parseFractalSearch(local.search, 'dark'), state, `${msg} via localhost`)
}

function checkLanding(): void {
  const dark = parseFractalSearch('', 'dark')
  same(dark, defaultFractal('dark'), 'empty search')
  same(parseFractalSearch('?', 'light'), defaultFractal('light'), 'bare ?')
  same(parseFractalSearch('?&&&', 'dark'), defaultFractal('dark'), 'empty pairs')
  same(parseFractalSearch('?foo=bar&zzz', 'light'), defaultFractal('light'), 'unknown keys')
  assert(dark.shape === 'square' && dark.pattern === LANDING_PATTERN, 'landing square pattern')
  assert(dark.pattern === '(.*)2(.*)', 'landing text')
  assert(serializeFractal(dark) === 't=dark', `default query ${serializeFractal(dark)}`)
  assert(serializeFractal(defaultFractal('light')) === 't=light', 'light default query')
}

function checkEncoding(): void {
  const spicy = ['^([1-5]).*\\1$', '(.*)2(.*)', '[135]+', 'a+b?c*', '\\d+', 'a b&c=d#e%', '(?<=a).*b']
  for (const pattern of spicy) {
    const state: FractalQuery = { ...defaultFractal('dark'), pattern, shape: 'hex', depth: 3 }
    const query = serializeFractal(state)
    const value = query.split('&').find((part) => part.startsWith('r='))?.slice(2) ?? ''
    assert(value.length > 0, `missing r for ${pattern}`)
    assert(!value.includes('+'), `raw + in ${value}`)
    assert(!value.includes('*'), `raw * in ${value}`)
    assert(!value.includes('?'), `raw ? in ${value}`)
    assert(!value.includes('\\'), `raw backslash in ${value}`)
    assert(!value.includes('['), `raw [ in ${value}`)
    assert(!value.includes(']'), `raw ] in ${value}`)
    assert(!value.includes('^'), `raw ^ in ${value}`)
    assert(!value.includes('$'), `raw $ in ${value}`)
    assert(!value.includes('&'), `raw & in ${value}`)
    assert(!value.includes('#'), `raw # in ${value}`)
    assert(!value.includes(' '), `raw space in ${value}`)
    roundTrip(state, `spicy ${pattern}`)
  }
  assert(encodeParam('*') === '%2A', 'star')
  assert(encodeParam('+') === '%2B', 'plus')
  assert(encodeParam('?') === '%3F', 'question')
  assert(encodeParam('\\') === '%5C', 'backslash')
  assert(encodeParam('[') === '%5B' && encodeParam(']') === '%5D', 'brackets')
  assert(encodeParam('^') === '%5E' && encodeParam('$') === '%24', 'anchors')
  const backref = serializeFractal({ ...defaultFractal('dark'), pattern: '^([1-5]).*\\1$' })
  assert(backref.includes('%2A') && backref.includes('%5C') && backref.includes('%5E') && backref.includes('%24'), backref)
  const plus = serializeFractal({ ...defaultFractal('dark'), pattern: '[135]+' })
  assert(plus.includes('%5B135%5D%2B'), plus)
}

function checkShapes(): void {
  const modes = ['capture', 'length', 'index', 'binary', 'distance'] as const
  const schemes = ['classic', 'reading', 'base0'] as const
  let i = 0
  for (const shape of SHAPE_ORDER) {
    const info = SHAPES[shape]
    for (const depth of [info.minDepth, info.defaultDepth, info.maxDepth]) {
      const state: FractalQuery = {
        shape,
        pattern: i % 2 === 0 ? `^([1-5]).*\\${(i % 9) + 1}$` : '[135]+',
        depth,
        mode: modes[i % modes.length],
        palette: PALETTE_ORDER[i % PALETTE_ORDER.length],
        scheme: schemes[i % schemes.length],
        invert: i % 2 === 1,
        theme: i % 2 === 0 ? 'dark' : 'light',
      }
      roundTrip(state, `${shape} d${depth}`)
      i++
    }
    const partial = parseFractalSearch(`?s=${shape}`, 'dark')
    assert(partial.shape === shape, `partial shape ${shape}`)
    assert(partial.pattern === defaultPattern(shape, 'reading'), `partial pattern ${shape} ${partial.pattern}`)
    assert(partial.depth === info.defaultDepth, `partial depth ${shape}`)
    assert(!partial.invert && partial.mode === 'capture' && partial.palette === 'viridis', `partial defaults ${shape}`)
  }
}

function checkMalformed(): void {
  const fallback = parseFractalSearch('?s=circle&m=rainbow&p=jet&v=column&t=sepia&i=maybe&d=nope', 'light')
  same(fallback, defaultFractal('light'), 'all invalid')

  const clamped = parseFractalSearch('?s=hex&d=99', 'dark')
  assert(clamped.shape === 'hex' && clamped.depth === SHAPES.hex.maxDepth, `hex clamp ${clamped.depth}`)
  const shallow = parseFractalSearch('?s=square&d=1', 'dark')
  assert(shallow.depth === SHAPES.square.minDepth, `square clamp low ${shallow.depth}`)
  const hyper = parseFractalSearch('?s=hyperbolic&d=100', 'dark')
  assert(hyper.depth === SHAPES.hyperbolic.maxDepth, `hyperbolic clamp ${hyper.depth}`)
  const penrose = parseFractalSearch('?s=penrose&d=1', 'dark')
  assert(penrose.depth === SHAPES.penrose.minDepth, `penrose clamp ${penrose.depth}`)
  assert(parseFractalSearch('?s=hex&d=', 'dark').depth === SHAPES.hex.defaultDepth, 'empty depth')
  assert(parseFractalSearch('?s=hex&d=4.5', 'dark').depth === SHAPES.hex.defaultDepth, 'fractional depth')
  assert(parseFractalSearch('?s=hex&d=-3', 'dark').depth === SHAPES.hex.defaultDepth, 'negative depth')
  assert(parseFractalSearch('?s=hex&d=0x4', 'dark').depth === SHAPES.hex.defaultDepth, 'hex literal depth')
  assert(parseFractalSearch('?d=7', 'dark').depth === 7, 'depth alone on square')

  const mixed = parseFractalSearch('?s=NOPE&m=BiNaRy&p=MONO&i=TRUE&d=7&v=BASE0&r=%5E123%24&t=LIGHT', 'dark')
  same(
    mixed,
    {
      shape: 'square',
      pattern: '^123$',
      depth: 7,
      mode: 'binary',
      palette: 'mono',
      scheme: 'base0',
      invert: true,
      theme: 'light',
    },
    'mixed sanitizing',
  )

  const named = parseFractalSearch('?s= Hex &m=Distance&p=Magma&v=Classic&i=1&d=5', 'dark')
  assert(named.shape === 'hex' && named.depth === 5 && named.mode === 'distance', 'trimmed enums')
  assert(named.palette === 'magma' && named.scheme === 'classic' && named.invert, 'trimmed rest')

  const huge = 'a'.repeat(MAX_PATTERN_LENGTH + 1)
  const tooLong = parseFractalSearch(`?s=triangle&r=${encodeParam(huge)}`, 'dark')
  assert(tooLong.pattern === defaultPattern('triangle', 'reading'), 'overlong pattern')
  assert(tooLong.shape === 'triangle', 'overlong keeps shape')

  const nulled = parseFractalSearch(`?r=${encodeParam('ok\0no')}`, 'dark')
  assert(nulled.pattern === LANDING_PATTERN, 'nul pattern')

  const emptyPattern = parseFractalSearch('?r=', 'dark')
  assert(emptyPattern.pattern === '', 'explicit empty pattern')
  roundTrip({ ...defaultFractal('dark'), pattern: '' }, 'empty pattern')

  const partial = parseFractalSearch('?r=%5Eabc%24&m=index', 'light')
  assert(partial.shape === 'square' && partial.pattern === '^abc$' && partial.mode === 'index', 'partial regex')
  assert(partial.depth === SHAPES.square.defaultDepth && partial.theme === 'light', 'partial rest')

  assert(parseFractalSearch('?i=0', 'dark').invert === false, 'i=0')
  assert(parseFractalSearch('?i=false', 'dark').invert === false, 'i=false')
  assert(parseFractalSearch('?i=1', 'dark').invert === true, 'i=1')
  assert(parseFractalSearch('?i=true', 'dark').invert === true, 'i=true')
}

function checkPaths(): void {
  const state = { ...defaultFractal('dark'), shape: 'carpet' as const, mode: 'length' as const }
  const pages = fractalHref(state, 'https://jotaalvim.github.io', '/regex-fractals/')
  assert(pages.startsWith('https://jotaalvim.github.io/regex-fractals/?'), pages)
  assert(!pages.includes('/regex-fractals/regex-fractals'), pages)
  const dev = fractalHref(state, 'http://127.0.0.1:5173', '/')
  assert(dev.startsWith('http://127.0.0.1:5173/?s=carpet'), dev)
  assert(parseFractalSearch('?s=cube&s=hex', 'dark').shape === 'cube', 'first shape wins')
}

checkLanding()
checkEncoding()
checkShapes()
checkMalformed()
checkPaths()
console.log('share ok')
