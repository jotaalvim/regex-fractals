import { PALETTE_ORDER } from './color'
import { PRESETS, resolvePattern } from './presets'
import { SHAPES, SHAPE_ORDER } from './shapes'
import type { ColorMode, PaletteId, ShapeId, SquareScheme, ThemeName } from './types'

/** Landing pattern for squares. Other shapes start from their first example. */
export const LANDING_PATTERN = '(.*)2(.*)'

export const DEFAULT_SHAPE: ShapeId = 'square'
export const DEFAULT_MODE: ColorMode = 'capture'
export const DEFAULT_PALETTE: PaletteId = 'viridis'
export const DEFAULT_SCHEME: SquareScheme = 'reading'

const COLOR_MODES: readonly ColorMode[] = ['capture', 'length', 'index', 'binary', 'distance']
const SQUARE_VARIANTS: readonly SquareScheme[] = ['classic', 'reading', 'base0']
const THEMES: readonly ThemeName[] = ['dark', 'light']

/** Patterns longer than this are treated as malformed and replaced with the shape default. */
export const MAX_PATTERN_LENGTH = 2000

export type FractalQuery = {
  shape: ShapeId
  pattern: string
  depth: number
  mode: ColorMode
  palette: PaletteId
  scheme: SquareScheme
  invert: boolean
  theme: ThemeName
}

/**
 * Query keys, in URL order. Short names keep shared links compact.
 * `v` is the square numbering variant. `i` is invert. `t` is the theme.
 */
const KEY = {
  shape: 's',
  pattern: 'r',
  depth: 'd',
  mode: 'm',
  palette: 'p',
  scheme: 'v',
  invert: 'i',
  theme: 't',
} as const

export function defaultPattern(shape: ShapeId, scheme: SquareScheme): string {
  if (shape === 'square') return LANDING_PATTERN
  return resolvePattern(PRESETS[shape][0], shape, scheme)
}

export function defaultFractal(theme: ThemeName): FractalQuery {
  return {
    shape: DEFAULT_SHAPE,
    pattern: LANDING_PATTERN,
    depth: SHAPES[DEFAULT_SHAPE].defaultDepth,
    mode: DEFAULT_MODE,
    palette: DEFAULT_PALETTE,
    scheme: DEFAULT_SCHEME,
    invert: false,
    theme,
  }
}

export function presetIdForPattern(shape: ShapeId, scheme: SquareScheme, pattern: string): string | null {
  const found = PRESETS[shape].find((preset) => resolvePattern(preset, shape, scheme) === pattern)
  return found ? found.id : null
}

function oneOf<T extends string>(raw: string | null, allowed: readonly T[]): T | null {
  if (raw === null) return null
  const value = raw.trim().toLowerCase()
  return (allowed as readonly string[]).includes(value) ? (value as T) : null
}

function parseDepth(shape: ShapeId, raw: string | null): number {
  const info = SHAPES[shape]
  if (raw === null) return info.defaultDepth
  const text = raw.trim()
  if (!/^\d{1,4}$/.test(text)) return info.defaultDepth
  const n = Number(text)
  if (n < info.minDepth || n > info.maxDepth) return Math.min(info.maxDepth, Math.max(info.minDepth, n))
  return n
}

function parsePattern(shape: ShapeId, scheme: SquareScheme, raw: string | null): string {
  const fallback = defaultPattern(shape, scheme)
  if (raw === null) return fallback
  if (raw.length > MAX_PATTERN_LENGTH || raw.includes('\0')) return fallback
  return raw
}

function parseInvert(raw: string | null): boolean {
  if (raw === null) return false
  const value = raw.trim().toLowerCase()
  return value === '1' || value === 'true'
}

/**
 * Read a share link. Missing or invalid fields fall back to a valid fractal:
 * unknown shapes, modes, palettes, variants, and themes use their defaults,
 * and a depth outside that shape's range is clamped. An empty query is the
 * landing fractal: squares and `(.*)2(.*)`. `themeFallback` is used when `t`
 * is missing or invalid (the viewer's saved or system theme).
 */
export function parseFractalSearch(search: string, themeFallback: ThemeName): FractalQuery {
  const themeDefault = THEMES.includes(themeFallback) ? themeFallback : 'dark'
  let params: URLSearchParams
  try {
    const raw = search.startsWith('?') ? search.slice(1) : search
    params = new URLSearchParams(raw)
  } catch {
    return defaultFractal(themeDefault)
  }

  const shape = oneOf(params.get(KEY.shape), SHAPE_ORDER) ?? DEFAULT_SHAPE
  const scheme = oneOf(params.get(KEY.scheme), SQUARE_VARIANTS) ?? DEFAULT_SCHEME
  const mode = oneOf(params.get(KEY.mode), COLOR_MODES) ?? DEFAULT_MODE
  const palette = oneOf(params.get(KEY.palette), PALETTE_ORDER) ?? DEFAULT_PALETTE
  const theme = oneOf(params.get(KEY.theme), THEMES) ?? themeDefault

  return {
    shape,
    scheme,
    mode,
    palette,
    theme,
    depth: parseDepth(shape, params.get(KEY.depth)),
    pattern: parsePattern(shape, scheme, params.get(KEY.pattern)),
    invert: parseInvert(params.get(KEY.invert)),
  }
}

/** Encode a query value, including regex metacharacters that `+` would otherwise turn into a space. */
export function encodeParam(value: string): string {
  return encodeURIComponent(value).replace(/\*/g, '%2A')
}

function push(parts: string[], key: string, value: string): void {
  parts.push(`${key}=${encodeParam(value)}`)
}

/** Serialize a fractal. Defaults are omitted so an untouched landing view stays `?t=dark` or `?t=light`. */
export function serializeFractal(state: FractalQuery): string {
  const parts: string[] = []
  if (state.shape !== DEFAULT_SHAPE) push(parts, KEY.shape, state.shape)
  if (state.pattern !== defaultPattern(state.shape, state.scheme)) push(parts, KEY.pattern, state.pattern)
  if (state.depth !== SHAPES[state.shape].defaultDepth) push(parts, KEY.depth, String(state.depth))
  if (state.mode !== DEFAULT_MODE) push(parts, KEY.mode, state.mode)
  if (state.palette !== DEFAULT_PALETTE) push(parts, KEY.palette, state.palette)
  if (state.scheme !== DEFAULT_SCHEME) push(parts, KEY.scheme, state.scheme)
  if (state.invert) push(parts, KEY.invert, '1')
  push(parts, KEY.theme, state.theme)
  return parts.join('&')
}

export function fractalPath(state: FractalQuery, pathname: string, hash = ''): string {
  const query = serializeFractal(state)
  return `${pathname}${query ? `?${query}` : ''}${hash}`
}

export function fractalHref(state: FractalQuery, origin: string, pathname: string): string {
  return `${origin}${fractalPath(state, pathname)}`
}

/** Keep the address bar equal to the fractal without pushing browser history. */
export function syncFractalUrl(state: FractalQuery): void {
  if (typeof window === 'undefined') return
  const next = fractalPath(state, window.location.pathname, window.location.hash)
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (next === current) return
  window.history.replaceState(window.history.state, '', next)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* permission denied or unavailable; try the fallback */
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '0'
    area.style.left = '0'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.focus()
    area.select()
    area.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}
