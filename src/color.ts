import type { ColorMode, PaletteId, ThemeName } from './types'

export type RGB = [number, number, number]

export type PaletteTheme = {
  stops: string[]
  off: string
  stage: string
}

const PALETTES: Record<PaletteId, { name: string; dark: PaletteTheme; light: PaletteTheme }> = {
  obsidian: {
    name: 'Obsidian Gold',
    dark: {
      stops: ['#5c4a2a', '#8a6a32', '#c4923e', '#e0b15c', '#f0d598', '#fff6df'],
      off: '#3a3228',
      stage: '#100e0c',
    },
    light: {
      stops: ['#4a3416', '#7a5520', '#a67c2d', '#c9963e', '#e2c27a', '#f4e4b8'],
      off: '#e6dece',
      stage: '#f4efe6',
    },
  },
  neon: {
    name: 'Neon Cyber',
    dark: {
      stops: ['#155e75', '#0891b2', '#22d3ee', '#e879f9', '#f472b6', '#fdf4ff'],
      off: '#1c3040',
      stage: '#070b10',
    },
    light: {
      stops: ['#155e75', '#0e7490', '#0369a1', '#7c3aed', '#c026d3', '#be185d'],
      off: '#e3eef2',
      stage: '#f3f7f8',
    },
  },
  viridis: {
    name: 'Viridis',
    dark: {
      stops: ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'],
      off: '#242830',
      stage: '#0c0e12',
    },
    light: {
      stops: ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'],
      off: '#e4e6ea',
      stage: '#f4f5f7',
    },
  },
  magma: {
    name: 'Magma',
    dark: {
      stops: ['#000004', '#180f3d', '#440f76', '#721f81', '#9e2f7f', '#cd4071', '#f1605d', '#fd9668', '#feca8d', '#fcfdbf'],
      off: '#2c242c',
      stage: '#100c10',
    },
    light: {
      stops: ['#000004', '#180f3d', '#440f76', '#721f81', '#9e2f7f', '#cd4071', '#f1605d', '#fd9668', '#feca8d', '#fcfdbf'],
      off: '#e8e2e6',
      stage: '#f7f3f5',
    },
  },
  mono: {
    name: 'Monochrome',
    dark: {
      stops: ['#4a4a4a', '#6e6e6e', '#929292', '#b6b6b6', '#dadada', '#ffffff'],
      off: '#323232',
      stage: '#0e0e0e',
    },
    light: {
      stops: ['#8a8a8a', '#6e6e6e', '#525252', '#363636', '#1c1c1c', '#000000'],
      off: '#ececec',
      stage: '#f6f6f6',
    },
  },
}

export const PALETTE_ORDER: PaletteId[] = ['obsidian', 'neon', 'viridis', 'magma', 'mono']

export function paletteName(id: PaletteId): string {
  return PALETTES[id].name
}

export function paletteTheme(id: PaletteId, theme: ThemeName): PaletteTheme {
  return PALETTES[id][theme]
}

export function parseHex(hex: string): RGB {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function lerpStops(stops: RGB[], t: number): RGB {
  if (t <= 0) return stops[0]
  if (t >= 1) return stops[stops.length - 1]
  const scaled = t * (stops.length - 1)
  const i = Math.floor(scaled)
  const f = scaled - i
  const a = stops[i]
  const b = stops[Math.min(stops.length - 1, i + 1)]
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ]
}

export type Ramp = {
  css: string[]
  rgb: RGB[]
  off: RGB
  offCss: string
  stage: string
}

export function buildRamp(id: PaletteId, theme: ThemeName): Ramp {
  const spec = paletteTheme(id, theme)
  const parsed = spec.stops.map(parseHex)
  const css: string[] = []
  const rgb: RGB[] = []
  for (let i = 0; i < 256; i++) {
    const c = lerpStops(parsed, i / 255)
    rgb.push(c)
    css.push(`rgb(${c[0]},${c[1]},${c[2]})`)
  }
  return { css, rgb, off: parseHex(spec.off), offCss: spec.off, stage: spec.stage }
}

/** Map a captured or matched fragment into 0..1 along the ramp. */
export function sampleT(text: string, maxDigit: number): number {
  if (text.length === 0) return 0
  if (/^\d$/.test(text)) return Number(text) / Math.max(1, maxDigit)
  if (/^\d+$/.test(text)) {
    let acc = 0
    const base = maxDigit + 1
    for (const ch of text) acc = (acc * base + Number(ch)) % 997
    return acc / 997
  }
  let h = 2166136261
  for (const ch of text) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 1000) / 1000
}

function firstGroup(match: RegExpExecArray): string | null {
  for (let i = 1; i < match.length; i++) {
    if (match[i] !== undefined) return match[i]
  }
  return null
}

const ACCENT = 200

/**
 * Ramp index for a lit cell, or null when the cell stays off.
 * Invert paints the cells that failed the pattern. Without a match, length
 * and index have nothing to measure, so those cells take the ends of the ramp;
 * capture mode colors them from the address itself.
 */
export function rampIndex(
  address: string,
  match: RegExpExecArray | null,
  mode: ColorMode,
  invert: boolean,
  maxDigitValue: number,
): number | null {
  const matched = match !== null
  const lit = invert ? !matched : matched
  if (!lit) return null
  if (mode === 'binary') return ACCENT
  if (matched && match) {
    if (mode === 'length') {
      const len = address.length || 1
      return Math.round((match[0].length / len) * 255)
    }
    if (mode === 'index') {
      const len = address.length || 1
      return Math.round((match.index / len) * 255)
    }
    const group = firstGroup(match)
    if (group === null) return ACCENT
    return Math.round(sampleT(group, maxDigitValue) * 255)
  }
  if (mode === 'capture') return Math.round(sampleT(address, maxDigitValue) * 255)
  if (mode === 'length') return 255
  if (mode === 'index') return 0
  return ACCENT
}

/** 0 (already a match) sits at the bright end of the ramp. Invert swaps the ends. */
export function distanceRampIndex(distance: number, depth: number, invert: boolean): number {
  const denom = Math.max(1, depth)
  const t = Math.min(1, Math.max(0, distance / denom))
  const u = invert ? t : 1 - t
  return Math.max(0, Math.min(255, Math.round(u * 255)))
}
