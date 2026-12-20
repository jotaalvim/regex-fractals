import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PALETTE_ORDER, paletteName, paletteTheme } from '../color'
import { compileDistance, distanceOfAddress } from '../editDistance'
import { compileRegex, inspectAddress, type Inspection } from '../regex'
import { PRESETS, resolvePattern, squarePattern, type Preset } from '../presets'
import {
  DEFAULT_PALETTE,
  LANDING_PATTERN,
  copyText,
  fractalHref,
  parseFractalSearch,
  presetIdForPattern,
  syncFractalUrl,
  type FractalQuery,
} from '../share'
import { SHAPE_ORDER, SHAPES, cellCount, shapeAlphabet } from '../shapes'
import { SQUARE_SCHEMES } from '../shapes/grid'
import type { ColorMode, PaletteId, ShapeId, SquareScheme, ThemeName } from '../types'
import type { RenderStats } from '../render/engine'
import { ShapeDiagram } from './Diagrams'
import { Gallery } from './Gallery'
import { Stage } from './Stage'
import type { GalleryEntry } from '../gallery/catalog'

const MODES: { id: ColorMode; label: string; hint: string; example: ReactNode }[] = [
  {
    id: 'capture',
    label: 'Capture groups',
    hint: 'Looks at the first pair of parentheses that captured text, and uses that text to pick the color. One digit lands on a fixed place on the palette. A longer capture is mixed into a palette position. If the pattern has no groups, every match uses the same ink.',
    example: (
      <>
        With <code>(.)\1</code>, <code>1123</code> captures <code>1</code> and <code>1221</code> captures <code>2</code>, so those two cells get different colors. <code>1234</code> does not match and stays in the background.
      </>
    ),
  },
  {
    id: 'length',
    label: 'Match length',
    hint: 'Colors a match by how many digits it covers, compared with the full address. A match that covers more of the address sits further along the palette.',
    example: (
      <>
        With <code>2+</code>, <code>1234</code> matches only <code>2</code> (1 of 4 digits), while <code>2222</code> matches all four digits, so <code>2222</code> is brighter.
      </>
    ),
  },
  {
    id: 'index',
    label: 'Match index',
    hint: 'Colors a match by where it starts in the address. A match at the first digit sits at the dark end of the palette. A match that starts later sits further along.',
    example: (
      <>
        With <code>12</code>, <code>1234</code> matches at the first digit and <code>3412</code> matches at the third digit, so they get different colors even though both matches are <code>12</code>.
      </>
    ),
  },
  {
    id: 'binary',
    label: 'Binary',
    hint: 'Uses one ink for every cell that matches. Two matching addresses always get the same color. A cell that does not match stays in the background.',
    example: (
      <>
        With <code>2</code>, both <code>1234</code> and <code>2211</code> light up in that one color, while <code>1111</code> stays in the background.
      </>
    ),
  },
  {
    id: 'distance',
    label: 'Edit distance',
    hint: 'Colors every cell by how many digits you would need to change for its address to match. A cell that already matches is brightest. Each extra change moves the color toward the other end of the palette. Invert swaps those ends.',
    example: (
      <>
        With <code>^[123]*$</code>, <code>1231</code> already matches, so it is brightest. <code>1234</code> needs one change, so it is dimmer. <code>4444</code> needs four changes and sits near the far end.
      </>
    ),
  },
]

type Memory = { pattern: string; depth: number; presetId: string | null }

function bootFractal(): FractalQuery {
  const theme = readTheme()
  if (typeof window === 'undefined') return parseFractalSearch('', theme)
  return parseFractalSearch(window.location.search, theme)
}

function readTheme(): ThemeName {
  try {
    const stored = localStorage.getItem('rf-theme')
    if (stored === 'dark' || stored === 'light') return stored
  } catch {
    /* private mode */
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

function formatMs(ms: number): string {
  if (ms < 10) return ms.toFixed(1)
  return Math.round(ms).toLocaleString('en-US')
}

function emptyStats(shape: ShapeId, depth: number): RenderStats {
  return { cells: cellCount(shape, depth), processed: 0, matches: 0, done: false, ms: 0 }
}

export function App() {
  const bootRef = useRef<FractalQuery | null>(null)
  if (bootRef.current === null) bootRef.current = bootFractal()
  const boot = bootRef.current

  const memory = useRef<Record<ShapeId, Memory> | null>(null)
  if (memory.current === null) {
    const init = {} as Record<ShapeId, Memory>
    for (const id of SHAPE_ORDER) {
      const preset = PRESETS[id][0]
      init[id] = {
        pattern: resolvePattern(preset, id, 'reading'),
        depth: SHAPES[id].defaultDepth,
        presetId: preset.id,
      }
    }
    init.square = { pattern: LANDING_PATTERN, depth: SHAPES.square.defaultDepth, presetId: null }
    init[boot.shape] = {
      pattern: boot.pattern,
      depth: boot.depth,
      presetId: presetIdForPattern(boot.shape, boot.scheme, boot.pattern),
    }
    memory.current = init
  }

  const [shape, setShape] = useState<ShapeId>(boot.shape)
  const [depth, setDepth] = useState(boot.depth)
  const [scheme, setScheme] = useState<SquareScheme>(boot.scheme)
  const [pattern, setPattern] = useState(boot.pattern)
  const [presetId, setPresetId] = useState<string | null>(presetIdForPattern(boot.shape, boot.scheme, boot.pattern))
  const [mode, setMode] = useState<ColorMode>(boot.mode)
  const [palette, setPalette] = useState<PaletteId>(boot.palette)
  const [invert, setInvert] = useState(boot.invert)
  const [theme, setTheme] = useState<ThemeName>(boot.theme)
  const [hover, setHover] = useState<string | null>(null)
  const [locked, setLocked] = useState<string | null>(null)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [stats, setStats] = useState<RenderStats>(() => emptyStats(boot.shape, boot.depth))
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const copyTimer = useRef(0)

  const info = SHAPES[shape]
  const compiled = useMemo(() => compileRegex(pattern), [pattern])
  const re = compiled.ok ? compiled.re : null
  const colors = paletteTheme(palette, theme)
  const shown = galleryOpen ? null : (locked ?? hover)

  const inspection = useMemo<Inspection | null>(() => {
    if (!shown || !compiled.ok) return null
    return inspectAddress(compiled.re, shown)
  }, [compiled, shown])

  const distanceInfo = useMemo(() => {
    if (mode !== 'distance' || !compiled.ok) return null
    return compileDistance(compiled.re.source, compiled.re.flags, shapeAlphabet(shape, scheme), depth)
  }, [mode, compiled, shape, scheme, depth])

  const editDistance = useMemo(() => {
    if (!shown || !distanceInfo?.ok || distanceInfo.impossible) return null
    return distanceOfAddress(distanceInfo.machine, shown)
  }, [shown, distanceInfo])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    syncFractalUrl({ shape, pattern, depth, mode, palette, scheme, invert, theme })
  }, [shape, pattern, depth, mode, palette, scheme, invert, theme])

  useEffect(() => () => window.clearTimeout(copyTimer.current), [])

  useEffect(() => {
    memory.current![shape] = { pattern, depth, presetId }
  }, [shape, pattern, depth, presetId])

  useEffect(() => {
    setHover(null)
    setLocked(null)
  }, [shape, depth, scheme])

  useEffect(() => {
    if (compiled.ok) return
    setStats(emptyStats(shape, depth))
  }, [compiled, shape, depth])

  function selectShape(next: ShapeId) {
    if (next === shape) return
    memory.current![shape] = { pattern, depth, presetId }
    const saved = memory.current![next]
    setShape(next)
    setPattern(saved.pattern)
    setDepth(saved.depth)
    setPresetId(saved.presetId)
  }

  function onPattern(value: string) {
    setPattern(value)
    const found = PRESETS[shape].find((preset) => resolvePattern(preset, shape, scheme) === value)
    setPresetId(found ? found.id : null)
  }

  function applyPreset(preset: Preset) {
    setPattern(resolvePattern(preset, shape, scheme))
    setPresetId(preset.id)
  }

  function loadGallery(entry: GalleryEntry) {
    const pattern = squarePattern(entry.regex, scheme)
    const squareDepth =
      shape === 'square'
        ? Math.min(SHAPES.square.maxDepth, Math.max(SHAPES.square.minDepth, depth))
        : SHAPES.square.defaultDepth
    setShape('square')
    setDepth(squareDepth)
    setPattern(pattern)
    setPresetId(null)
    if (entry.mappedMode) setMode(entry.mappedMode)
  }

  function onScheme(next: SquareScheme) {
    setScheme(next)
    if (shape !== 'square' || !presetId) return
    const preset = PRESETS.square.find((item) => item.id === presetId)
    if (preset) setPattern(resolvePattern(preset, 'square', next))
  }


  function resetExperiment() {
    const preset = PRESETS[shape][0]
    setPattern(resolvePattern(preset, shape, scheme))
    setPresetId(preset.id)
    setDepth(SHAPES[shape].defaultDepth)
    setMode('capture')
    setPalette(DEFAULT_PALETTE)
    setInvert(false)
    setLocked(null)
    setHover(null)
  }

  async function copyLink() {
    const state = { shape, pattern, depth, mode, palette, scheme, invert, theme }
    syncFractalUrl(state)
    const href = fractalHref(state, window.location.origin, window.location.pathname)
    const ok = await copyText(href)
    setCopyState(ok ? 'copied' : 'failed')
    window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopyState('idle'), 1800)
  }

  function exportPng() {
    const canvas = canvasRef.current
    if (!canvas || !stats.done) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `regex-fractal-${shape}-d${depth}.png`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    })
  }

  const count = cellCount(shape, depth)
  const alphabet = shape === 'square' ? (scheme === 'base0' ? '0–3' : '1–4') : info.alphabet
  const activePreset = PRESETS[shape].find((preset) => preset.id === presetId) ?? null
  const denom = stats.done ? stats.cells : stats.processed
  const percent = denom > 0 ? `${((100 * stats.matches) / denom).toFixed(1)}%` : '—'
  const progress = stats.cells > 0 ? stats.processed / stats.cells : 0

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
            <polygon points={logoHex()} className="logo-hex" />
          </svg>
          <div>
            <h1>Regex Fractals</h1>
            <p>A regular expression, evaluated on every cell’s address.</p>
          </div>
        </div>
        <div className="top-actions">
          <Gallery
            palette={palette}
            theme={theme}
            onLoad={loadGallery}
            onOpenChange={(open) => {
              setGalleryOpen(open)
              if (open) setHover(null)
            }}
          />
          <AboutMenu />
          <SettingsMenu
            palette={palette}
            onPalette={setPalette}
            invert={invert}
            onInvert={setInvert}
            theme={theme}
            onTheme={setTheme}
            shape={shape}
            scheme={scheme}
            onScheme={onScheme}
          />
          <button
            type="button"
            className={copyState === 'copied' ? 'on' : ''}
            onClick={() => void copyLink()}
            aria-live="polite"
            title={
              copyState === 'copied'
                ? 'Link copied'
                : copyState === 'failed'
                  ? 'Could not copy. The address bar has the link.'
                  : 'Copy a link to this fractal'
            }
          >
            {copyState === 'copied' ? 'Copied!' : copyState === 'failed' ? 'Copy failed' : 'Copy link'}
          </button>
          <button type="button" className="primary" onClick={exportPng} disabled={!stats.done} title="Download the fractal as a PNG">
            Export PNG
          </button>
        </div>
      </header>

      <aside className="side">
        <section className="regex-block">
          <div className="section-head">
            <h2>
              <label htmlFor="regex-pattern">Regex</label>
            </h2>
            <button type="button" onClick={resetExperiment} title="Restore this shape’s example, default depth, and color. Numbering stays as it is.">
              Reset
            </button>
          </div>
          <input
            id="regex-pattern"
            value={pattern}
            onChange={(event) => onPattern(event.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-invalid={compiled.ok ? undefined : true}
            aria-describedby={compiled.ok ? 'regex-hint' : 'regex-error'}
            placeholder="(.)\1"
          />
          {compiled.ok ? (
            <p id="regex-hint" className="meta">
              {compiled.flags ? `Flags: ${compiled.flags}. ` : ''}
              {activePreset ? activePreset.blurb : 'Editing freely. Pick an example below to start again.'}
            </p>
          ) : (
            <p id="regex-error" className="error" role="alert">
              Invalid pattern. {compiled.error}
            </p>
          )}
          <p className="examples-label">Examples</p>
          <div className="presets">
            {PRESETS[shape].map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={preset.id === presetId ? 'preset on' : 'preset'}
                aria-pressed={preset.id === presetId}
                title={preset.blurb}
                onClick={() => applyPreset(preset)}
              >
                <span>{preset.name}</span>
                <code>{resolvePattern(preset, shape, scheme)}</code>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2>Shape</h2>
          <p className="help">Choose how the plane is subdivided.</p>
          <div className="shape-grid" role="group" aria-label="Geometric subdivision">
            {SHAPE_ORDER.map((id) => {
              const item = SHAPES[id]
              return (
                <button
                  key={id}
                  type="button"
                  className={id === shape ? 'shape on' : 'shape'}
                  aria-pressed={id === shape}
                  onClick={() => selectShape(id)}
                >
                  <span className="shape-name">{item.name}</span>
                  <span className="shape-short">{item.short}</span>
                </button>
              )
            })}
          </div>
          <div className="legend">
            <ShapeDiagram shape={shape} scheme={scheme} />
            <div>
              <p className="alphabet">Digits {alphabet}</p>
              <p>{info.caption}</p>
            </div>
          </div>
        </section>

        <section>
          <h2>Depth</h2>
          <div className="depth-row">
            <button
              type="button"
              onClick={() => setDepth((value) => Math.max(info.minDepth, value - 1))}
              disabled={depth <= info.minDepth}
              aria-label="Shallower"
            >
              −
            </button>
            <input
              type="range"
              min={info.minDepth}
              max={info.maxDepth}
              step={1}
              value={depth}
              aria-label="Subdivision depth"
              aria-valuetext={`depth ${depth}, ${count.toLocaleString('en-US')} cells`}
              onChange={(event) => setDepth(Number(event.target.value))}
            />
            <button
              type="button"
              onClick={() => setDepth((value) => Math.min(info.maxDepth, value + 1))}
              disabled={depth >= info.maxDepth}
              aria-label="Deeper"
            >
              +
            </button>
            <span className="depth-read">{depth}</span>
          </div>
          <p className="meta">
            {info.countLabel(depth)} · {count.toLocaleString('en-US')} cells
          </p>
        </section>

        <section>
          <h2>Color</h2>
          <div className="modes" role="radiogroup" aria-label="Color mode">
            {MODES.map((item) => (
              <ModeButton key={item.id} item={item} on={mode === item.id} onPick={() => setMode(item.id)} />
            ))}
          </div>
          {mode === 'distance' && distanceInfo && !distanceInfo.ok && (
            <p className="distance-note warn" role="status">
              {distanceInfo.reason}
            </p>
          )}
          {mode === 'distance' && distanceInfo?.ok && distanceInfo.impossible && (
            <p className="distance-note" role="status">
              No address of this length can match, so every cell stays in the background color.
            </p>
          )}
        </section>
      </aside>

      <main className="stage">
        <div className="canvas-frame" style={{ background: colors.stage }}>
          <Stage
            shape={shape}
            depth={depth}
            scheme={scheme}
            re={re}
            mode={mode}
            palette={palette}
            invert={invert}
            theme={theme}
            stageColor={colors.stage}
            locked={locked}
            onLock={setLocked}
            onHover={setHover}
            hoverSuspended={galleryOpen}
            onStats={setStats}
            rendering={!stats.done && compiled.ok}
            progress={progress}
            canvasRef={canvasRef}
          />
          {!galleryOpen && (
            <div className="readout">
              <Inspector
                address={shown}
                locked={locked !== null}
                inspection={inspection}
                invalid={!compiled.ok}
                editDistance={mode === 'distance' && distanceInfo?.ok ? editDistance : null}
                editImpossible={mode === 'distance' && !!distanceInfo?.ok && distanceInfo.impossible}
                onRelease={() => setLocked(null)}
              />
              <div className="stats" aria-label="Render statistics">
                <span>
                  <b>{stats.cells.toLocaleString('en-US')}</b> cells
                </span>
                <span>
                  <b>{stats.matches.toLocaleString('en-US')}</b> matches
                </span>
                <span title={stats.done ? 'Share of all cells' : 'Share of cells evaluated so far'}>
                  <b>{percent}</b>
                </span>
                <span>
                  {stats.done ? (
                    <>
                      <b>{formatMs(stats.ms)}</b> ms
                    </>
                  ) : compiled.ok ? (
                    <em className="live">rendering</em>
                  ) : (
                    <em>paused</em>
                  )}
                </span>
              </div>
            </div>
          )}
          <p className="sr-only" role="status">
            {stats.done
              ? `${stats.matches.toLocaleString('en-US')} of ${stats.cells.toLocaleString('en-US')} cells match, rendered in ${Math.round(stats.ms)} milliseconds.`
              : ''}
          </p>
        </div>
      </main>
    </div>
  )
}

function AboutMenu() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    popRef.current?.querySelector<HTMLElement>('a')?.focus()
  }, [open])

  return (
    <div className="settings" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={open ? 'on' : ''}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="about-popover"
        onClick={() => setOpen((value) => !value)}
      >
        About
      </button>
      {open && (
        <div className="settings-pop about-pop" id="about-popover" role="dialog" aria-labelledby="about-title" ref={popRef}>
          <p className="settings-label" id="about-title">
            About
          </p>
          <p>
            Each cell has a digit address: the path of choices from the root of a recursive subdivision down to that cell. A regular expression matched against the address decides the cell’s color.
          </p>
          <p>
            The idea is from{' '}
            <a href="https://ssodelta.wordpress.com/2014/03/24/generating-images-from-regular-expressions/" target="_blank" rel="noopener noreferrer">
              SSOΔ, Generating images from regular expressions
            </a>
            .
          </p>
          <p>
            Color follows{' '}
            <a href="https://ssodelta.wordpress.com/2014/03/25/creating-colored-images-from-regular-expressions/" target="_blank" rel="noopener noreferrer">
              Creating colored images from regular expressions
            </a>
            , and edit distance follows{' '}
            <a href="https://ssodelta.wordpress.com/2015/01/26/gradient-images-from-regular-expressions/" target="_blank" rel="noopener noreferrer">
              Gradient images from regular expressions
            </a>
            .
          </p>
        </div>
      )}
    </div>
  )
}

function SettingsMenu({
  palette,
  onPalette,
  invert,
  onInvert,
  theme,
  onTheme,
  shape,
  scheme,
  onScheme,
}: {
  palette: PaletteId
  onPalette: (id: PaletteId) => void
  invert: boolean
  onInvert: (value: boolean) => void
  theme: ThemeName
  onTheme: (theme: ThemeName) => void
  shape: ShapeId
  scheme: SquareScheme
  onScheme: (scheme: SquareScheme) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const checked = popRef.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')
    ;(checked ?? popRef.current?.querySelector<HTMLElement>('button, input'))?.focus()
  }, [open])

  function chooseTheme(next: ThemeName) {
    onTheme(next)
    try {
      localStorage.setItem('rf-theme', next)
    } catch {
      /* ignore */
    }
  }

  function onRadioKeys(event: ReactKeyboardEvent<HTMLDivElement>, ids: string[], current: string, pick: (id: string) => void) {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = ids[(ids.indexOf(current) + step + ids.length) % ids.length]
    pick(next)
    event.currentTarget.querySelector<HTMLElement>(`[data-id="${next}"]`)?.focus()
  }

  return (
    <div className="settings" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={open ? 'icon-button on' : 'icon-button'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="settings-popover"
        aria-label="Settings"
        title="Settings: palette, invert, theme, numbering"
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </button>
      {open && (
        <div className="settings-pop" id="settings-popover" role="dialog" aria-label="Display settings" ref={popRef}>
          <p className="settings-label" id="settings-palette-label">
            Color scheme
          </p>
          <div
            className="palettes"
            role="radiogroup"
            aria-labelledby="settings-palette-label"
            onKeyDown={(event) => onRadioKeys(event, PALETTE_ORDER, palette, (id) => onPalette(id as PaletteId))}
          >
            {PALETTE_ORDER.map((id) => {
              const spec = paletteTheme(id, theme)
              const on = palette === id
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  data-id={id}
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  className={on ? 'palette on' : 'palette'}
                  onClick={() => onPalette(id)}
                >
                  <span className="swatch" style={{ background: `linear-gradient(90deg, ${spec.stops.join(',')})` }} />
                  {paletteName(id)}
                  <span className="check" aria-hidden="true">
                    {on ? '✓' : ''}
                  </span>
                </button>
              )
            })}
          </div>

          <label className="invert">
            <input type="checkbox" checked={invert} onChange={(event) => onInvert(event.target.checked)} />
            <span>
              Invert
              <small>Color cells that do not match</small>
            </span>
          </label>

          <p className="settings-label" id="settings-theme-label">
            Theme
          </p>
          <div
            className="theme-choice"
            role="radiogroup"
            aria-labelledby="settings-theme-label"
            onKeyDown={(event) => onRadioKeys(event, ['dark', 'light'], theme, (id) => chooseTheme(id as ThemeName))}
          >
            {(['dark', 'light'] as ThemeName[]).map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                data-id={id}
                aria-checked={theme === id}
                tabIndex={theme === id ? 0 : -1}
                className={theme === id ? 'on' : ''}
                onClick={() => chooseTheme(id)}
              >
                {id === 'dark' ? 'Dark' : 'Light'}
              </button>
            ))}
          </div>

          <p className="settings-label" id="settings-numbering-label">
            Numbering
          </p>
          <div className={shape === 'square' ? 'numbering-row' : 'numbering-row is-off'}>
            <div className="quad" aria-hidden="true">
              <span>{SQUARE_SCHEMES[scheme].TL}</span>
              <span>{SQUARE_SCHEMES[scheme].TR}</span>
              <span>{SQUARE_SCHEMES[scheme].BL}</span>
              <span>{SQUARE_SCHEMES[scheme].BR}</span>
            </div>
            <div
              className="seg"
              role="radiogroup"
              aria-labelledby="settings-numbering-label"
              aria-disabled={shape === 'square' ? undefined : true}
              onKeyDown={(event) => {
                if (shape !== 'square') return
                onRadioKeys(event, Object.keys(SQUARE_SCHEMES), scheme, (id) => onScheme(id as SquareScheme))
              }}
            >
              {(Object.keys(SQUARE_SCHEMES) as SquareScheme[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  data-id={id}
                  aria-checked={scheme === id}
                  tabIndex={shape === 'square' && scheme === id ? 0 : -1}
                  className={scheme === id ? 'on' : ''}
                  disabled={shape !== 'square'}
                  onClick={() => onScheme(id)}
                >
                  <span>{SQUARE_SCHEMES[id].label}</span>
                  <small>{SQUARE_SCHEMES[id].hint}</small>
                </button>
              ))}
            </div>
          </div>
          <p className="meta">
            {shape === 'square'
              ? 'Active presets follow the numbering. A custom pattern keeps its text.'
              : 'Square quadrants only. Choose Squares to change it.'}
          </p>
        </div>
      )}
    </div>
  )
}

const MODE_TIP = 'rf-mode-tip'

function ModeButton({
  item,
  on,
  onPick,
}: {
  item: (typeof MODES)[number]
  on: boolean
  onPick: () => void
}) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const hideTimer = useRef(0)
  const tipId = `rf-mode-tip-${item.id}`

  function show() {
    window.clearTimeout(hideTimer.current)
    window.dispatchEvent(new CustomEvent(MODE_TIP, { detail: item.id }))
    setOpen(true)
  }

  useEffect(() => {
    const onOther = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== item.id) setOpen(false)
    }
    window.addEventListener(MODE_TIP, onOther)
    return () => window.removeEventListener(MODE_TIP, onOther)
  }, [item.id])

  function hide() {
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setOpen(false), 140)
  }

  useEffect(() => () => window.clearTimeout(hideTimer.current), [])

  useLayoutEffect(() => {
    if (!open) return
    const buttonEl = buttonRef.current
    const tip = tipRef.current
    if (!buttonEl || !tip) return
    const place = () => {
      const button = buttonEl.getBoundingClientRect()
      const margin = 8
      const width = tip.offsetWidth
      const height = tip.offsetHeight
      const clamp = (left: number, top: number) => ({
        left: Math.max(margin, Math.min(left, window.innerWidth - width - margin)),
        top: Math.max(margin, Math.min(top, window.innerHeight - height - margin)),
      })
      const fits = (left: number, top: number) =>
        left >= margin && top >= margin && left + width <= window.innerWidth - margin && top + height <= window.innerHeight - margin
      const coversButton = (left: number, top: number) => {
        const overlapW = Math.max(0, Math.min(left + width, button.right) - Math.max(left, button.left))
        const overlapH = Math.max(0, Math.min(top + height, button.bottom) - Math.max(top, button.top))
        return overlapW * overlapH > 24
      }
      const ok = (left: number, top: number) => fits(left, top) && !coversButton(left, top)
      const sideRight = buttonEl.closest('.side')?.getBoundingClientRect().right ?? button.right
      const centeredTop = button.top + (button.height - height) / 2

      const candidates = [
        { left: sideRight + 8, top: centeredTop },
        { left: button.left - width - 8, top: centeredTop },
        { left: Math.min(Math.max(margin, button.left), window.innerWidth - width - margin), top: button.bottom + 6 },
        { left: Math.min(Math.max(margin, button.left), window.innerWidth - width - margin), top: button.top - height - 6 },
      ]

      let chosen = clamp(candidates[0].left, candidates[0].top)
      for (const candidate of candidates) {
        const next = clamp(candidate.left, candidate.top)
        if (ok(next.left, next.top)) {
          chosen = next
          break
        }
      }
      tip.style.left = `${chosen.left}px`
      tip.style.top = `${chosen.top}px`
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  return (
    <button
      ref={buttonRef}
      type="button"
      role="radio"
      aria-checked={on}
      aria-describedby={open ? tipId : undefined}
      className={on ? 'on' : ''}
      onClick={onPick}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      <span className="mode-label">{item.label}</span>
      <span className="mode-info" aria-hidden="true">
        !
      </span>
      {open &&
        createPortal(
          <div
            ref={tipRef}
            id={tipId}
            className="mode-tip"
            role="tooltip"
            onMouseEnter={show}
            onMouseLeave={hide}
          >
            <p className="mode-tip-copy">{item.hint}</p>
            <p className="mode-tip-example">
              <span>Example</span>
              {item.example}
            </p>
          </div>,
          document.body,
        )}
    </button>
  )
}

function logoHex(): string {
  const pts: string[] = []
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3
    pts.push(`${(16 + 12 * Math.cos(a)).toFixed(2)},${(16 - 12 * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

function Inspector({
  address,
  locked,
  inspection,
  invalid,
  editDistance,
  editImpossible,
  onRelease,
}: {
  address: string | null
  locked: boolean
  inspection: Inspection | null
  invalid: boolean
  editDistance: number | null
  editImpossible: boolean
  onRelease: () => void
}) {
  if (!address) {
    return (
      <div className="inspector empty">
        <p>Hover a cell to read its address. Click to lock it.</p>
      </div>
    )
  }
  const start = inspection?.matched ? inspection.matchIndex : -1
  const end = inspection?.matched ? inspection.matchIndex + inspection.matchText.length : -1
  return (
    <div className="inspector">
      <div className="inspector-head">
        <span className="kicker">{locked ? 'Locked' : 'Hover'}</span>
        {locked && (
          <button type="button" className="texty" onClick={onRelease}>
            Release
          </button>
        )}
      </div>
      <div className="digits" aria-label={`Address ${address}`}>
        {address.split('').map((ch, index) => {
          let cls = ''
          if (start >= 0 && index >= start && index < end) cls = 'on'
          else if (start >= 0 && start === end && index === Math.min(start, address.length - 1)) cls = 'caret'
          return (
            <span key={index} className={cls}>
              {ch}
            </span>
          )
        })}
      </div>
      {editImpossible && <p className="meta">No address of this length can match.</p>}
      {editDistance !== null && <p className="meta">Edit distance {editDistance}</p>}
      {invalid && <p className="meta">The pattern does not compile, so this cell cannot be tested.</p>}
      {!invalid && inspection && !inspection.matched && <p className="meta">No match.</p>}
      {!invalid && inspection?.matched && (
        <p className="meta">
          Match{' '}
          <strong>{inspection.matchText === '' ? 'empty' : `“${inspection.matchText}”`}</strong>
          {' at index '}
          {inspection.matchIndex}
          {inspection.matchText !== '' && `, length ${inspection.matchText.length}`}
        </p>
      )}
      {inspection && inspection.groups.length > 0 && (
        <dl className="groups">
          {inspection.groups.map((group) => (
            <div key={group.label}>
              <dt>{group.label}</dt>
              <dd>{group.value === null ? <em>not captured</em> : group.value === '' ? <em>empty</em> : group.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
