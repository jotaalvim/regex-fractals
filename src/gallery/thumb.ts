import { buildRamp, distanceRampIndex, rampIndex, type RGB } from '../color'
import { compileDistance, createDistanceQuery } from '../editDistance'
import { squareAddress, squareCell } from '../shapes/grid'
import type { ColorMode, PaletteId, ThemeName } from '../types'

const DEPTH = 6
const ALPHABET = '1234'

function write(data: Uint8ClampedArray, index: number, rgb: RGB) {
  const offset = index * 4
  data[offset] = rgb[0]
  data[offset + 1] = rgb[1]
  data[offset + 2] = rgb[2]
  data[offset + 3] = 255
}

/** Small square thumbnail in reading order. Modest depth so a grid of them stays quick. */
export function renderSquareThumb(
  canvas: HTMLCanvasElement,
  pattern: string,
  mode: ColorMode,
  palette: PaletteId,
  theme: ThemeName,
) {
  const n = 1 << DEPTH
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  if (canvas.width !== n || canvas.height !== n) {
    canvas.width = n
    canvas.height = n
  }
  let re: RegExp
  try {
    re = new RegExp(pattern)
  } catch {
    return
  }
  const ramp = buildRamp(palette, theme)
  const image = ctx.createImageData(n, n)
  const data = image.data
  for (let i = 0; i < n * n; i++) write(data, i, ramp.off)

  const paint = (index: number, ri: number | null) => {
    if (ri !== null) write(data, index, ramp.rgb[ri])
  }

  if (mode === 'distance') {
    const compiled = compileDistance(pattern, '', ALPHABET, DEPTH)
    if (compiled.ok && !compiled.impossible) {
      const query = createDistanceQuery(compiled.machine, DEPTH)
      const digits = new Int16Array(DEPTH)
      const total = n * n
      for (let i = 0; i < total; i++) {
        let value = i
        for (let k = DEPTH - 1; k >= 0; k--) {
          digits[k] = value % 4
          value = Math.floor(value / 4)
        }
        let address = ''
        for (let k = 0; k < DEPTH; k++) address += ALPHABET[digits[k]]
        const dist = query.distance(digits)
        const cell = squareCell(address, 'reading')
        if (cell && dist !== null) paint(cell.row * n + cell.col, distanceRampIndex(dist, DEPTH, false))
      }
      ctx.putImageData(image, 0, 0)
      return
    }
  }

  const drawMode = mode === 'distance' ? 'binary' : mode
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const address = squareAddress(col, row, DEPTH, 'reading')
      re.lastIndex = 0
      const match = re.exec(address)
      paint(row * n + col, rampIndex(address, match, drawMode, false, 4))
    }
  }
  ctx.putImageData(image, 0, 0)
}
