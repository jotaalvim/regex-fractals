import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { ColorMode, PaletteId, ShapeId, SquareScheme, ThemeName } from '../types'
import {
  clearStage,
  paintHighlight,
  pickAddress,
  startRender,
  type Cancel,
  type RenderParams,
  type RenderStats,
} from '../render/engine'
import type { View } from '../render/view'

type Props = {
  shape: ShapeId
  depth: number
  scheme: SquareScheme
  re: RegExp | null
  mode: ColorMode
  palette: PaletteId
  invert: boolean
  theme: ThemeName
  stageColor: string
  locked: string | null
  onLock: (address: string | null) => void
  onHover: (address: string | null) => void
  hoverSuspended?: boolean
  onStats: (stats: RenderStats) => void
  rendering: boolean
  progress: number
  canvasRef: RefObject<HTMLCanvasElement | null>
}

export function Stage({
  shape,
  depth,
  scheme,
  re,
  mode,
  palette,
  invert,
  theme,
  stageColor,
  locked,
  onLock,
  onHover,
  hoverSuspended = false,
  onStats,
  rendering,
  progress,
  canvasRef,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<View | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [viewTick, setViewTick] = useState(0)
  const hoverRef = useRef<string | null>(null)
  const shapeKey = `${shape}:${depth}:${scheme}`
  const shapeKeyRef = useRef(shapeKey)
  if (shapeKeyRef.current !== shapeKey) {
    shapeKeyRef.current = shapeKey
    hoverRef.current = null
  }

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const apply = () => {
      const rect = el.getBoundingClientRect()
      const w = Math.max(0, Math.round(rect.width))
      const h = Math.max(0, Math.round(rect.height))
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    apply()
    const observer = new ResizeObserver(apply)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || size.w < 2 || size.h < 2) return
    if (!re) {
      clearStage(canvas, size.w, size.h, stageColor)
      viewRef.current = null
      return
    }
    const signal: Cancel = { cancelled: false, raf: 0 }
    const params: RenderParams = { shape, depth, scheme, re, mode, palette, invert, theme }
    startRender({
      canvas,
      cssWidth: size.w,
      cssHeight: size.h,
      params,
      signal,
      onStats,
      onView: (view) => {
        viewRef.current = view
        setViewTick((tick) => tick + 1)
      },
    })
    return () => {
      signal.cancelled = true
      cancelAnimationFrame(signal.raf)
    }
  }, [canvasRef, depth, invert, mode, onStats, palette, re, scheme, shape, size.h, size.w, theme, stageColor])

  useEffect(() => {
    const overlay = overlayRef.current
    const view = viewRef.current
    if (!overlay || size.w < 2 || size.h < 2) return
    const address = hoverSuspended ? null : (locked ?? hoverRef.current)
    if (!view) {
      const ctx = overlay.getContext('2d')
      if (ctx) ctx.clearRect(0, 0, overlay.width, overlay.height)
      return
    }
    paintHighlight(overlay, view, size.w, size.h, { shape, depth, scheme, theme, address })
  }, [depth, hoverSuspended, locked, scheme, shape, size.h, size.w, theme, viewTick])

  function pointOf(event: { clientX: number; clientY: number }) {
    const rect = wrapRef.current?.getBoundingClientRect()
    if (!rect) return null
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function addressAt(event: { clientX: number; clientY: number }): string | null {
    const view = viewRef.current
    const point = pointOf(event)
    if (!view || !point) return null
    return pickAddress(view, point.x, point.y, shape, depth, scheme)
  }

  useLayoutEffect(() => {
    if (!hoverSuspended) return
    hoverRef.current = null
    onHover(null)
    const overlay = overlayRef.current
    const view = viewRef.current
    if (!overlay || size.w < 2 || size.h < 2) return
    if (!view) {
      const ctx = overlay.getContext('2d')
      if (ctx) ctx.clearRect(0, 0, overlay.width, overlay.height)
      return
    }
    paintHighlight(overlay, view, size.w, size.h, { shape, depth, scheme, theme, address: null })
  }, [depth, hoverSuspended, onHover, scheme, shape, size.h, size.w, theme])

  function move(event: React.PointerEvent) {
    if (locked || hoverSuspended) return
    const next = addressAt(event)
    if (next === hoverRef.current) return
    hoverRef.current = next
    onHover(next)
    const overlay = overlayRef.current
    const view = viewRef.current
    if (overlay && view) {
      paintHighlight(overlay, view, size.w, size.h, { shape, depth, scheme, theme, address: next })
    }
  }

  function leave() {
    if (locked) return
    if (hoverRef.current === null) return
    hoverRef.current = null
    onHover(null)
    const overlay = overlayRef.current
    const view = viewRef.current
    if (overlay && view) {
      paintHighlight(overlay, view, size.w, size.h, { shape, depth, scheme, theme, address: null })
    }
  }

  function click(event: { clientX: number; clientY: number }) {
    const next = addressAt(event)
    if (!next) {
      onLock(null)
      return
    }
    if (locked === next) {
      hoverRef.current = next
      onHover(next)
      onLock(null)
      return
    }
    onLock(next)
  }

  return (
    <div
      className="canvas-wrap"
      ref={wrapRef}
      style={{ background: stageColor }}
      onPointerMove={move}
      onPointerLeave={leave}
      onClick={click}
    >
      <canvas ref={canvasRef} role="img" aria-label="Regex fractal" />
      <canvas ref={overlayRef} aria-hidden="true" />
      <div
        className={rendering ? 'progress' : 'progress done'}
        style={{ transform: `scaleX(${rendering ? progress : 1})` }}
      />
    </div>
  )
}
