export type ShapeId =
  | 'hex'
  | 'square'
  | 'triangle'
  | 'carpet'
  | 'pentagon'
  | 'polar'
  | 'penrose'
  | 'pinwheel'
  | 'cube'
  | 'tri9'
  | 'hyperbolic'

export type SquareScheme = 'classic' | 'reading' | 'base0'

export type ColorMode = 'capture' | 'length' | 'index' | 'binary' | 'distance'

export type PaletteId = 'obsidian' | 'neon' | 'viridis' | 'magma' | 'mono'

export type ThemeName = 'dark' | 'light'

export type Point = { x: number; y: number }

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number }

export type Drawable =
  | { kind: 'poly'; points: Point[] }
  | { kind: 'sector'; r0: number; r1: number; a0: number; a1: number }
