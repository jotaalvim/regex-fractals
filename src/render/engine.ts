import type { RGB } from '../color'
import { buildRamp, distanceRampIndex, rampIndex } from '../color'
import type { ColorMode, Drawable, PaletteId, ShapeId, SquareScheme, ThemeName } from '../types'
import {
  addressFromIndex,
  cellCount,
  drawableFor,
  gridAddress,
  gridCell,
  gridSize,
  locate,
  maxDigit,
  shapeAlphabet,
  shapeBounds,
} from '../shapes'
import { compileDistance, createDistanceQuery, type DistanceQuery } from '../editDistance'
import {
  childDigits,
  compileBinaryForShape,
  digitIndex,
  leafCount,
  parentPaintSafe,
  type BinaryQuery,
} from '../binaryMatch'
import { SQUARE_SCHEMES } from '../shapes/grid'
import { hyperbolicIndexAddress } from '../shapes/hyperbolic'
import { fitBounds, fitGrid, fromCanvas, screenBox, toCanvas, type View } from './view'

export type RenderStats = {
  cells: number
  processed: number
  matches: number
  done: boolean
  ms: number
}

export type Cancel = { cancelled: boolean; raf: number }

export type RenderParams = {
  shape: ShapeId
  depth: number
  scheme: SquareScheme
  re: RegExp
  mode: ColorMode
  palette: PaletteId
  invert: boolean
  theme: ThemeName
}

const FRAME_MS = 11

function dprOf(): number {
  return Math.min(3, window.devicePixelRatio || 1)
}

function prepare(canvas: HTMLCanvasElement, cssW: number, cssH: number): CanvasRenderingContext2D {
  const dpr = dprOf()
  const bw = Math.max(1, Math.round(cssW * dpr))
  const bh = Math.max(1, Math.round(cssH * dpr))
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw
    canvas.height = bh
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return ctx
}

function writeRGB(data: Uint8ClampedArray, index: number, rgb: RGB) {
  const o = index << 2
  data[o] = rgb[0]
  data[o + 1] = rgb[1]
  data[o + 2] = rgb[2]
  data[o + 3] = 255
}

function trace(ctx: CanvasRenderingContext2D, view: Extract<View, { kind: 'math' }>, drawable: Drawable) {
  if (drawable.kind === 'poly') {
    const pts = drawable.points
    ctx.beginPath()
    const [x0, y0] = toCanvas(view, pts[0].x, pts[0].y)
    ctx.moveTo(x0, y0)
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = toCanvas(view, pts[i].x, pts[i].y)
      ctx.lineTo(x, y)
    }
    ctx.closePath()
    return
  }
  const [cx, cy] = toCanvas(view, 0, 0)
  const r1 = drawable.r1 * view.scale
  ctx.beginPath()
  if (drawable.r0 <= 1e-8) {
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, Math.max(0, r1), -drawable.a0, -drawable.a1, true)
    ctx.closePath()
    return
  }
  const r0 = drawable.r0 * view.scale
  ctx.arc(cx, cy, Math.max(0, r1), -drawable.a0, -drawable.a1, true)
  ctx.arc(cx, cy, Math.max(0, r0), -drawable.a1, -drawable.a0, false)
  ctx.closePath()
}

export function pickAddress(
  view: View,
  cssX: number,
  cssY: number,
  shape: ShapeId,
  depth: number,
  scheme: SquareScheme,
): string | null {
  if (view.kind === 'grid') {
    if (view.cell <= 0) return null
    const maxX = view.ox + view.n * view.cell
    const maxY = view.oy + view.n * view.cell
    if (cssX < view.ox || cssY < view.oy || cssX >= maxX || cssY >= maxY) return null
    const col = Math.min(view.n - 1, Math.floor((cssX - view.ox) / view.cell))
    const row = Math.min(view.n - 1, Math.floor((cssY - view.oy) / view.cell))
    return gridAddress(shape, col, row, depth, scheme)
  }
  const [x, y] = fromCanvas(view, cssX, cssY)
  return locate(shape, x, y, depth, scheme)
}

export function paintHighlight(
  canvas: HTMLCanvasElement,
  view: View,
  cssW: number,
  cssH: number,
  opts: {
    shape: ShapeId
    depth: number
    scheme: SquareScheme
    theme: ThemeName
    address: string | null
  },
) {
  const ctx = prepare(canvas, cssW, cssH)
  ctx.clearRect(0, 0, cssW, cssH)
  if (!opts.address || opts.address.length > opts.depth) return

  const mark = (draw: () => void) => {
    ctx.save()
    ctx.beginPath()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    draw()
    ctx.fillStyle = opts.theme === 'dark' ? 'rgba(235, 235, 235, 0.45)' : 'rgba(24, 24, 27, 0.3)'
    ctx.fill()
    ctx.lineWidth = 5
    ctx.strokeStyle = opts.theme === 'dark' ? 'rgba(0,0,0,0.82)' : 'rgba(255,255,255,0.96)'
    ctx.stroke()
    ctx.lineWidth = 2.25
    ctx.strokeStyle = opts.theme === 'dark' ? '#ffffff' : '#18181b'
    ctx.stroke()
    ctx.restore()
  }

  if (view.kind === 'grid') {
    const cell = gridCell(opts.shape, opts.address, opts.scheme)
    if (!cell) return
    const x = view.ox + cell.col * view.cell
    const y = view.oy + cell.row * view.cell
    mark(() => ctx.rect(x, y, view.cell, view.cell))
    if (view.cell < 8) {
      mark(() => ctx.arc(x + view.cell / 2, y + view.cell / 2, 8, 0, Math.PI * 2))
    }
    return
  }

  const drawable = drawableFor(opts.shape, opts.address, opts.scheme)
  if (!drawable) return
  mark(() => trace(ctx, view, drawable))

  let size = 0
  let cx = 0
  let cy = 0
  if (drawable.kind === 'poly') {
    const box = screenBox(view, drawable.points)
    size = box.size
    cx = box.cx
    cy = box.cy
  } else {
    const rm = (drawable.r0 + drawable.r1) / 2
    const a = (drawable.a0 + drawable.a1) / 2
    const [px, py] = toCanvas(view, rm * Math.cos(a), rm * Math.sin(a))
    cx = px
    cy = py
    size = Math.max(4, (drawable.r1 - drawable.r0) * view.scale)
  }
  if (size < 10) mark(() => ctx.arc(cx, cy, 9, 0, Math.PI * 2))
}

export function clearStage(canvas: HTMLCanvasElement, cssW: number, cssH: number, stage: string) {
  const ctx = prepare(canvas, cssW, cssH)
  ctx.fillStyle = stage
  ctx.fillRect(0, 0, cssW, cssH)
}

function renderDistance(
  canvas: HTMLCanvasElement,
  cssW: number,
  cssH: number,
  params: RenderParams,
  signal: Cancel,
  onStats: (stats: RenderStats) => void,
  onView: (view: View) => void,
  ramp: ReturnType<typeof buildRamp>,
): boolean {
  const { re, shape, depth, scheme, invert } = params
  const alphabet = shapeAlphabet(shape, scheme)
  const compiled = compileDistance(re.source, re.flags, alphabet, depth)
  if (!compiled.ok) return false

  const nGrid = gridSize(shape, depth)
  const total = cellCount(shape, depth)
  const t0 = performance.now()
  const width = alphabet.length
  const uniform = width ** depth === total
  const queries: DistanceQuery[] = []
  const buffers: Int16Array[] = []
  const score = (address: string): number | null => {
    const n = address.length
    let query = queries[n]
    if (!query) query = queries[n] = createDistanceQuery(compiled.machine, n)
    let buf = buffers[n]
    if (!buf) buf = buffers[n] = new Int16Array(n)
    for (let i = 0; i < n; i++) {
      const digit = alphabet.indexOf(address[i])
      if (digit < 0) return null
      buf[i] = digit
    }
    return query.distance(buf)
  }
  const digits = new Int16Array(depth)
  if (uniform && !compiled.impossible) queries[depth] = createDistanceQuery(compiled.machine, depth)

  let image: ImageData | null = null
  let data: Uint8ClampedArray | null = null
  let off: HTMLCanvasElement | null = null
  let octx: CanvasRenderingContext2D | null = null
  let view: View

  if (nGrid !== null && width ** depth === total) {
    off = document.createElement('canvas')
    off.width = nGrid
    off.height = nGrid
    octx = off.getContext('2d')
    if (!octx) return false
    image = octx.createImageData(nGrid, nGrid)
    data = image.data
    for (let i = 0; i < total; i++) writeRGB(data, i, ramp.off)
    view = fitGrid(nGrid, cssW, cssH)
    onView(view)
  } else if (nGrid !== null) {
    return false
  } else {
    view = fitBounds(shapeBounds(shape, depth), cssW, cssH)
    onView(view)
    const ctx = prepare(canvas, cssW, cssH)
    ctx.fillStyle = ramp.stage
    ctx.fillRect(0, 0, cssW, cssH)
    ctx.lineJoin = 'round'
    ctx.lineWidth = 1
  }

  const paintGrid = () => {
    if (!off || !octx || !image || !data || view.kind !== 'grid') return
    octx.putImageData(image, 0, 0)
    const ctx = prepare(canvas, cssW, cssH)
    ctx.fillStyle = ramp.stage
    ctx.fillRect(0, 0, cssW, cssH)
    ctx.imageSmoothingEnabled = false
    const dest = view.n * view.cell
    if (dest > 0) ctx.drawImage(off, 0, 0, view.n, view.n, view.ox, view.oy, dest, dest)
  }

  let processed = 0
  let matches = 0
  let lastColor = ''

  const addressOf = () => {
    let text = ''
    for (let i = 0; i < depth; i++) text += alphabet[digits[i]]
    return text
  }

  const bump = () => {
    for (let i = depth - 1; i >= 0; i--) {
      digits[i]++
      if (digits[i] < width) return
      digits[i] = 0
    }
  }

  onStats({ cells: total, processed: 0, matches: 0, done: false, ms: 0 })

  const step = () => {
    const frameStart = performance.now()
    const drawCtx = view.kind === 'math' ? prepare(canvas, cssW, cssH) : null
    if (drawCtx) {
      drawCtx.lineJoin = 'round'
      drawCtx.lineWidth = 1
    }
    let steps = 0
    const stride = view.kind === 'grid' ? 63 : 31
    while (processed < total) {
      const address = uniform ? addressOf() : addressFromIndex(shape, processed, depth)
      const dist =
        uniform && compiled.impossible
          ? null
          : uniform
            ? (queries[depth]?.distance(digits) ?? null)
            : score(address)
      if (dist === 0) matches++
      const ri = dist === null ? null : distanceRampIndex(dist, uniform ? depth : Math.max(1, address.length), invert)
      if (view.kind === 'grid' && data) {
        const cell = gridCell(shape, address, scheme)
        if (cell && ri !== null) writeRGB(data, cell.row * view.n + cell.col, ramp.rgb[ri])
      } else if (drawCtx && view.kind === 'math') {
        const color = ri === null ? ramp.offCss : ramp.css[ri]
        if (color !== lastColor) {
          drawCtx.fillStyle = color
          drawCtx.strokeStyle = color
          lastColor = color
        }
        const drawable = drawableFor(shape, address, scheme)
        if (drawable) {
          trace(drawCtx, view, drawable)
          drawCtx.fill()
          drawCtx.stroke()
        }
      }
      processed++
      if (uniform && processed < total) bump()
      steps++
      if ((steps & stride) === 0 && performance.now() - frameStart > FRAME_MS) break
    }
    if (view.kind === 'grid') paintGrid()
    const done = processed >= total
    if (!signal.cancelled) {
      onStats({ cells: total, processed, matches, done, ms: performance.now() - t0 })
    }
    return done
  }

  if (!step() && !signal.cancelled) {
    const loop = () => {
      if (signal.cancelled) return
      if (!step() && !signal.cancelled) signal.raf = requestAnimationFrame(loop)
    }
    signal.raf = requestAnimationFrame(loop)
  }
  return true
}

export function startRender(opts: {
  canvas: HTMLCanvasElement
  cssWidth: number
  cssHeight: number
  params: RenderParams
  signal: Cancel
  onStats: (stats: RenderStats) => void
  onView: (view: View) => void
}) {
  const { canvas, cssWidth, cssHeight, params, signal, onStats, onView } = opts
  const ramp = buildRamp(params.palette, params.theme)
  const digitCap = maxDigit(params.shape, params.scheme)
  const nGrid = gridSize(params.shape, params.depth)
  let drawing = params
  if (params.mode === 'distance') {
    const handled = renderDistance(canvas, cssWidth, cssHeight, params, signal, onStats, onView, ramp)
    if (handled) return
    drawing = { ...params, mode: 'binary' }
  }

  if (drawing.mode === 'binary') {
    const handled = renderBinary(canvas, cssWidth, cssHeight, drawing, signal, onStats, onView, ramp)
    if (handled) return
  }

  if (nGrid !== null) {
    renderGrid(canvas, cssWidth, cssHeight, drawing, signal, onStats, onView, ramp, digitCap, nGrid)
  } else {
    renderVector(canvas, cssWidth, cssHeight, drawing, signal, onStats, onView, ramp, digitCap)
  }
}

const BINARY_ACCENT = 200

function binaryLit(matched: boolean, invert: boolean): boolean {
  return invert ? !matched : matched
}

function fillGridBlock(
  data: Uint8ClampedArray,
  n: number,
  col: number,
  row: number,
  size: number,
  rgb: RGB,
) {
  for (let y = row; y < row + size; y++) {
    const base = y * n
    for (let x = col; x < col + size; x++) writeRGB(data, base + x, rgb)
  }
}

function renderBinary(
  canvas: HTMLCanvasElement,
  cssW: number,
  cssH: number,
  params: RenderParams,
  signal: Cancel,
  onStats: (stats: RenderStats) => void,
  onView: (view: View) => void,
  ramp: ReturnType<typeof buildRamp>,
): boolean {
  const compiled = compileBinaryForShape(params.re.source, params.re.flags, params.shape, params.scheme, params.depth)
  if (!compiled.ok) return false
  const nGrid = gridSize(params.shape, params.depth)
  if (nGrid !== null) {
    renderBinaryGrid(canvas, cssW, cssH, params, signal, onStats, onView, ramp, nGrid, compiled.query)
  } else {
    renderBinaryVector(canvas, cssW, cssH, params, signal, onStats, onView, ramp, compiled.query)
  }
  return true
}

function renderBinaryGrid(
  canvas: HTMLCanvasElement,
  cssW: number,
  cssH: number,
  params: RenderParams,
  signal: Cancel,
  onStats: (stats: RenderStats) => void,
  onView: (view: View) => void,
  ramp: ReturnType<typeof buildRamp>,
  n: number,
  query: BinaryQuery,
) {
  const off = document.createElement('canvas')
  off.width = n
  off.height = n
  const octx = off.getContext('2d')
  if (!octx) return
  const image = octx.createImageData(n, n)
  const data = image.data
  const total = n * n
  for (let i = 0; i < total; i++) writeRGB(data, i, ramp.off)

  const view = fitGrid(n, cssW, cssH)
  onView(view)
  onStats({ cells: total, processed: 0, matches: 0, done: false, ms: 0 })

  const paint = () => {
    if (signal.cancelled) return
    octx.putImageData(image, 0, 0)
    const ctx = prepare(canvas, cssW, cssH)
    ctx.fillStyle = ramp.stage
    ctx.fillRect(0, 0, cssW, cssH)
    ctx.imageSmoothingEnabled = false
    const dest = n * view.cell
    if (dest > 0) ctx.drawImage(off, 0, 0, n, n, view.ox, view.oy, dest, dest)
  }

  const { shape, depth, scheme, invert } = params
  const alphabet = query.machine.alphabet
  const split = shape === 'carpet' ? 3 : 2
  const t0 = performance.now()
  let processed = 0
  let matches = 0

  type Node = {
    level: number
    col: number
    row: number
    q: number
    seen: boolean
    next: number
    digits: string
  }

  const rootSeen = query.alreadyMatched(query.machine.start)
  const stack: Node[] = [
    { level: 0, col: 0, row: 0, q: query.machine.start, seen: rootSeen, next: 0, digits: childDigits(shape, '', scheme) },
  ]

  const paintNode = (node: Node, matched: boolean, size: number, leaves: number) => {
    if (matched) matches += leaves
    processed += leaves
    if (binaryLit(matched, invert)) fillGridBlock(data, n, node.col, node.row, size, ramp.rgb[BINARY_ACCENT])
  }

  const childOrigin = (node: Node, digit: string, size: number): { col: number; row: number } => {
    if (shape === 'carpet') {
      const d = digit.charCodeAt(0) - 49
      return { col: node.col + (d % 3) * size, row: node.row + Math.floor(d / 3) * size }
    }
    const spec = SQUARE_SCHEMES[scheme]
    if (digit === spec.TR) return { col: node.col + size, row: node.row }
    if (digit === spec.BL) return { col: node.col, row: node.row + size }
    if (digit === spec.BR) return { col: node.col + size, row: node.row + size }
    return { col: node.col, row: node.row }
  }

  const step = () => {
    const frameStart = performance.now()
    let steps = 0
    while (stack.length > 0) {
      const node = stack[stack.length - 1]
      const remaining = depth - node.level
      const size = split ** remaining
      if (node.next === 0) {
        const prune = query.prune(node.q, remaining, node.seen)
        if (remaining === 0 || prune !== 'mixed') {
          paintNode(node, prune === 'all' || (remaining === 0 && query.leafMatched(node.q, node.seen)), size, size * size)
          stack.pop()
          steps++
          if ((steps & 63) === 0 && performance.now() - frameStart > FRAME_MS) break
          continue
        }
      }
      if (node.next >= node.digits.length) {
        stack.pop()
        continue
      }
      const digit = node.digits[node.next++]
      const index = digitIndex(alphabet, digit)
      const q = query.step(node.q, index)
      const seen = node.seen || query.alreadyMatched(q)
      const childSize = size / split
      const origin = childOrigin(node, digit, childSize)
      stack.push({
        level: node.level + 1,
        col: origin.col,
        row: origin.row,
        q,
        seen,
        next: 0,
        digits: childDigits(shape, '', scheme),
      })
    }
    paint()
    const done = stack.length === 0
    if (!signal.cancelled) {
      onStats({ cells: total, processed, matches, done, ms: performance.now() - t0 })
    }
    return done
  }

  if (!step() && !signal.cancelled) {
    const loop = () => {
      if (signal.cancelled) return
      if (!step() && !signal.cancelled) signal.raf = requestAnimationFrame(loop)
    }
    signal.raf = requestAnimationFrame(loop)
  }
}

function renderBinaryVector(
  canvas: HTMLCanvasElement,
  cssW: number,
  cssH: number,
  params: RenderParams,
  signal: Cancel,
  onStats: (stats: RenderStats) => void,
  onView: (view: View) => void,
  ramp: ReturnType<typeof buildRamp>,
  query: BinaryQuery,
) {
  const { shape, depth, scheme, invert } = params
  const total = cellCount(shape, depth)
  const view = fitBounds(shapeBounds(shape, depth), cssW, cssH)
  onView(view)

  const ctx = prepare(canvas, cssW, cssH)
  ctx.fillStyle = ramp.stage
  ctx.fillRect(0, 0, cssW, cssH)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1

  let processed = 0
  let matches = 0
  let lastColor = ''
  const t0 = performance.now()
  onStats({ cells: total, processed: 0, matches: 0, done: false, ms: 0 })

  const alphabet = query.machine.alphabet
  const paintSafe = parentPaintSafe(shape)
  const tiles =
    shape === 'hyperbolic'
      ? new Set(Array.from({ length: total }, (_, i) => hyperbolicIndexAddress(i, depth)))
      : null

  type Node = {
    prefix: string
    q: number
    seen: boolean
    next: number
    digits: string
    drawn: boolean
    force: boolean | null
  }

  const drawAddress = (drawCtx: CanvasRenderingContext2D, address: string, matched: boolean) => {
    if (matched) matches++
    processed++
    const color = binaryLit(matched, invert) ? ramp.css[BINARY_ACCENT] : ramp.offCss
    if (color !== lastColor) {
      drawCtx.fillStyle = color
      drawCtx.strokeStyle = color
      lastColor = color
    }
    const drawable = drawableFor(shape, address, scheme)
    if (drawable && view.kind === 'math') {
      trace(drawCtx, view, drawable)
      drawCtx.fill()
      drawCtx.stroke()
    }
  }

  const rootSeen = query.alreadyMatched(query.machine.start)
  const stack: Node[] = [
    {
      prefix: '',
      q: query.machine.start,
      seen: rootSeen,
      next: 0,
      digits: childDigits(shape, '', scheme),
      drawn: false,
      force: rootSeen ? true : null,
    },
  ]

  const step = () => {
    const frameStart = performance.now()
    const drawCtx = prepare(canvas, cssW, cssH)
    drawCtx.lineJoin = 'round'
    drawCtx.lineWidth = 1
    let steps = 0
    while (stack.length > 0) {
      const node = stack[stack.length - 1]

      if (shape === 'hyperbolic') {
        if (!node.drawn && node.prefix.length > 0) {
          const matched = query.leafMatched(node.q, node.seen)
          drawAddress(drawCtx, node.prefix, matched)
          node.drawn = true
          steps++
          if ((steps & 31) === 0 && performance.now() - frameStart > FRAME_MS) break
        }
        if (node.prefix.length >= depth || node.next >= node.digits.length) {
          stack.pop()
          continue
        }
        const digit = node.digits[node.next++]
        const child = node.prefix + digit
        if (tiles && !tiles.has(child)) continue
        const q = query.step(node.q, digitIndex(alphabet, digit))
        stack.push({
          prefix: child,
          q,
          seen: node.seen || query.alreadyMatched(q),
          next: 0,
          digits: childDigits(shape, child, scheme),
          drawn: false,
          force: null,
        })
        continue
      }

      const remaining = depth - node.prefix.length
      if (node.next === 0 && node.force === null) {
        const prune = query.prune(node.q, remaining, node.seen)
        if (remaining === 0) {
          drawAddress(drawCtx, node.prefix, query.leafMatched(node.q, node.seen))
          stack.pop()
          steps++
          if ((steps & 31) === 0 && performance.now() - frameStart > FRAME_MS) break
          continue
        }
        if (prune !== 'mixed') {
          const matched = prune === 'all'
          if (paintSafe && node.prefix.length > 0) {
            const leaves = leafCount(shape, node.prefix, depth, scheme)
            if (matched) matches += leaves
            processed += leaves
            const color = binaryLit(matched, invert) ? ramp.css[BINARY_ACCENT] : ramp.offCss
            if (color !== lastColor) {
              drawCtx.fillStyle = color
              drawCtx.strokeStyle = color
              lastColor = color
            }
            const drawable = drawableFor(shape, node.prefix, scheme)
            if (drawable && view.kind === 'math') {
              trace(drawCtx, view, drawable)
              drawCtx.fill()
              drawCtx.stroke()
            }
            stack.pop()
            steps++
            if ((steps & 31) === 0 && performance.now() - frameStart > FRAME_MS) break
            continue
          }
          node.force = matched
        }
      }
      if (remaining === 0) {
        drawAddress(drawCtx, node.prefix, node.force ?? query.leafMatched(node.q, node.seen))
        stack.pop()
        steps++
        if ((steps & 31) === 0 && performance.now() - frameStart > FRAME_MS) break
        continue
      }
      if (node.next >= node.digits.length) {
        stack.pop()
        continue
      }
      const digit = node.digits[node.next++]
      const prefix = node.prefix + digit
      const q = node.force === null ? query.step(node.q, digitIndex(alphabet, digit)) : node.q
      stack.push({
        prefix,
        q,
        seen: node.force === null ? node.seen || query.alreadyMatched(q) : node.seen,
        next: 0,
        digits: childDigits(shape, prefix, scheme),
        drawn: false,
        force: node.force,
      })
    }
    const done = stack.length === 0
    if (!signal.cancelled) {
      onStats({
        cells: total,
        processed,
        matches,
        done,
        ms: performance.now() - t0,
      })
    }
    return done
  }

  if (!step() && !signal.cancelled) {
    const loop = () => {
      if (signal.cancelled) return
      if (!step() && !signal.cancelled) signal.raf = requestAnimationFrame(loop)
    }
    signal.raf = requestAnimationFrame(loop)
  }
}

function renderGrid(
  canvas: HTMLCanvasElement,
  cssW: number,
  cssH: number,
  params: RenderParams,
  signal: Cancel,
  onStats: (stats: RenderStats) => void,
  onView: (view: View) => void,
  ramp: ReturnType<typeof buildRamp>,
  digitCap: number,
  n: number,
) {
  const off = document.createElement('canvas')
  off.width = n
  off.height = n
  const octx = off.getContext('2d')
  if (!octx) return
  const image = octx.createImageData(n, n)
  const data = image.data
  const total = n * n
  for (let i = 0; i < total; i++) writeRGB(data, i, ramp.off)

  const view = fitGrid(n, cssW, cssH)
  onView(view)
  onStats({ cells: total, processed: 0, matches: 0, done: false, ms: 0 })

  const paint = () => {
    if (signal.cancelled) return
    octx.putImageData(image, 0, 0)
    const ctx = prepare(canvas, cssW, cssH)
    ctx.fillStyle = ramp.stage
    ctx.fillRect(0, 0, cssW, cssH)
    ctx.imageSmoothingEnabled = false
    const dest = n * view.cell
    if (dest > 0) ctx.drawImage(off, 0, 0, n, n, view.ox, view.oy, dest, dest)
  }

  let index = 0
  let matches = 0
  const t0 = performance.now()
  const { re, shape, depth, scheme, mode, invert } = params

  const step = () => {
    const frameStart = performance.now()
    let steps = 0
    while (index < total) {
      const row = Math.floor(index / n)
      const col = index - row * n
      const address = gridAddress(shape, col, row, depth, scheme)
      re.lastIndex = 0
      const match = re.exec(address)
      if (match) matches++
      const ri = rampIndex(address, match, mode, invert, digitCap)
      if (ri !== null) writeRGB(data, index, ramp.rgb[ri])
      index++
      steps++
      if ((steps & 63) === 0 && performance.now() - frameStart > FRAME_MS) break
    }
    paint()
    const done = index >= total
    if (!signal.cancelled) {
      onStats({
        cells: total,
        processed: index,
        matches,
        done,
        ms: performance.now() - t0,
      })
    }
    return done
  }

  if (!step() && !signal.cancelled) {
    const loop = () => {
      if (signal.cancelled) return
      if (!step() && !signal.cancelled) signal.raf = requestAnimationFrame(loop)
    }
    signal.raf = requestAnimationFrame(loop)
  }
}

function renderVector(
  canvas: HTMLCanvasElement,
  cssW: number,
  cssH: number,
  params: RenderParams,
  signal: Cancel,
  onStats: (stats: RenderStats) => void,
  onView: (view: View) => void,
  ramp: ReturnType<typeof buildRamp>,
  digitCap: number,
) {
  const { re, shape, depth, scheme, mode, invert } = params
  const total = cellCount(shape, depth)
  const view = fitBounds(shapeBounds(shape, depth), cssW, cssH)
  onView(view)

  const ctx = prepare(canvas, cssW, cssH)
  ctx.fillStyle = ramp.stage
  ctx.fillRect(0, 0, cssW, cssH)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1

  let index = 0
  let matches = 0
  let lastColor = ''
  const t0 = performance.now()
  onStats({ cells: total, processed: 0, matches: 0, done: false, ms: 0 })

  const step = () => {
    const frameStart = performance.now()
    const drawCtx = prepare(canvas, cssW, cssH)
    drawCtx.lineJoin = 'round'
    drawCtx.lineWidth = 1
    let steps = 0
    while (index < total) {
      const address = addressFromIndex(shape, index, depth)
      re.lastIndex = 0
      const match = re.exec(address)
      if (match) matches++
      const ri = rampIndex(address, match, mode, invert, digitCap)
      const color = ri === null ? ramp.offCss : ramp.css[ri]
      if (color !== lastColor) {
        drawCtx.fillStyle = color
        drawCtx.strokeStyle = color
        lastColor = color
      }
      const drawable = drawableFor(shape, address, scheme)
      if (drawable) {
        trace(drawCtx, view, drawable)
        drawCtx.fill()
        drawCtx.stroke()
      }
      index++
      steps++
      if ((steps & 31) === 0 && performance.now() - frameStart > FRAME_MS) break
    }
    const done = index >= total
    if (!signal.cancelled) {
      onStats({
        cells: total,
        processed: index,
        matches,
        done,
        ms: performance.now() - t0,
      })
    }
    return done
  }

  if (!step() && !signal.cancelled) {
    const loop = () => {
      if (signal.cancelled) return
      if (!step() && !signal.cancelled) signal.raf = requestAnimationFrame(loop)
    }
    signal.raf = requestAnimationFrame(loop)
  }
}
