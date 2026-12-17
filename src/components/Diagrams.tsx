import { cubeDiagram } from '../shapes/cube'
import { SQUARE_SCHEMES } from '../shapes/grid'
import { hyperbolicDiagram } from '../shapes/hyperbolic'
import { penroseDiagram } from '../shapes/penrose'
import { pinwheelDiagram } from '../shapes/pinwheel'
import { tri9Diagram } from '../shapes/tri9'
import type { Point, ShapeId, SquareScheme } from '../types'

function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = []
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy - r * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

function pentPoints(cx: number, cy: number, r: number, rot: number): string {
  const pts: string[] = []
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * 2 * Math.PI) / 5
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy - r * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

function Cell({
  points,
  label,
  x,
  y,
  hot = false,
}: {
  points: string
  label: string
  x: number
  y: number
  hot?: boolean
}) {
  return (
    <g>
      <polygon points={points} className={hot ? 'hot' : 'cell'} />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central">
        {label}
      </text>
    </g>
  )
}

function HexDiagram() {
  const r = 11
  const dist = 24
  const cells = [{ d: '0', x: 50, y: 50, hot: true }]
  for (let i = 1; i <= 6; i++) {
    const a = ((i - 1) * Math.PI) / 3
    cells.push({ d: String(i), x: 50 + dist * Math.cos(a), y: 50 - dist * Math.sin(a), hot: false })
  }
  return (
    <>
      {cells.map((c) => (
        <Cell key={c.d} points={hexPoints(c.x, c.y, r)} label={c.d} x={c.x} y={c.y} hot={c.hot} />
      ))}
    </>
  )
}

function SquareDiagram({ scheme }: { scheme: SquareScheme }) {
  const spec = SQUARE_SCHEMES[scheme]
  const cells = [
    { d: spec.TL, x: 18, y: 18 },
    { d: spec.TR, x: 52, y: 18 },
    { d: spec.BL, x: 18, y: 52 },
    { d: spec.BR, x: 52, y: 52, hot: false },
  ]
  return (
    <>
      {cells.map((c) => (
        <g key={`${c.d}-${c.x}`}>
          <rect x={c.x} y={c.y} width="30" height="30" rx="3" className="cell" />
          <text x={c.x + 15} y={c.y + 15} textAnchor="middle" dominantBaseline="central">
            {c.d}
          </text>
        </g>
      ))}
    </>
  )
}

function TriangleDiagram() {
  const A = [50, 10]
  const B = [10, 88]
  const C = [90, 88]
  const Mab = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]
  const Mac = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
  const Mbc = [(B[0] + C[0]) / 2, (B[1] + C[1]) / 2]
  const poly = (pts: number[][]) => pts.map((p) => p.join(',')).join(' ')
  const label = (pts: number[][], text: string, hot = false) => {
    const x = (pts[0][0] + pts[1][0] + pts[2][0]) / 3
    const y = (pts[0][1] + pts[1][1] + pts[2][1]) / 3
    return (
      <g>
        <polygon points={poly(pts)} className={hot ? 'hot' : 'cell'} />
        <text x={x} y={y} textAnchor="middle" dominantBaseline="central">
          {text}
        </text>
      </g>
    )
  }
  return (
    <>
      {label([A, Mab, Mac], '1')}
      {label([Mab, B, Mbc], '2')}
      {label([Mac, Mbc, C], '3')}
      {label([Mab, Mac, Mbc], '4', true)}
    </>
  )
}

function CarpetDiagram() {
  const origin = 14
  const size = 22
  const gap = 3
  const cells = []
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const d = row * 3 + col + 1
      cells.push({
        d: String(d),
        x: origin + col * (size + gap),
        y: origin + row * (size + gap),
        hot: d === 5,
      })
    }
  }
  return (
    <>
      {cells.map((c) => (
        <g key={c.d}>
          <rect x={c.x} y={c.y} width={size} height={size} rx="2" className={c.hot ? 'hot' : 'cell'} />
          <text x={c.x + size / 2} y={c.y + size / 2} textAnchor="middle" dominantBaseline="central">
            {c.d}
          </text>
        </g>
      ))}
    </>
  )
}

function PentagonDiagram() {
  const rot = Math.PI / 2
  const dist = 30
  const r = 12
  const cells = [{ d: '0', x: 50, y: 50, rot: rot + Math.PI, hot: true }]
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * 2 * Math.PI) / 5
    cells.push({
      d: String(i + 1),
      x: 50 + dist * Math.cos(a),
      y: 50 - dist * Math.sin(a),
      rot,
      hot: false,
    })
  }
  return (
    <>
      {cells.map((c) => (
        <Cell key={c.d} points={pentPoints(c.x, c.y, r, c.rot)} label={c.d} x={c.x} y={c.y} hot={c.hot} />
      ))}
    </>
  )
}

function PolarDiagram() {
  return (
    <>
      <circle cx="50" cy="50" r="40" className="cell" />
      <circle cx="50" cy="50" r="19" className="hot" />
      <line x1="50" y1="10" x2="50" y2="90" className="spoke" />
      <text x="39" y="50" textAnchor="middle" dominantBaseline="central">
        1
      </text>
      <text x="61" y="50" textAnchor="middle" dominantBaseline="central">
        2
      </text>
      <text x="27" y="50" textAnchor="middle" dominantBaseline="central">
        3
      </text>
      <text x="73" y="50" textAnchor="middle" dominantBaseline="central">
        4
      </text>
    </>
  )
}

function Fitted({ cells, font = 9 }: { cells: { label: string; points: Point[] }[]; font?: number }) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const cell of cells) {
    for (const p of cell.points) {
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
    }
  }
  const span = Math.max(maxX - minX, maxY - minY) || 1
  const scale = 84 / span
  const ox = 50 - ((minX + maxX) / 2) * scale
  const oy = 50 + ((minY + maxY) / 2) * scale
  const map = (p: Point) => `${(ox + p.x * scale).toFixed(2)},${(oy - p.y * scale).toFixed(2)}`
  return (
    <g fontSize={font}>
      {cells.map((cell) => {
        const cx = cell.points.reduce((sum, p) => sum + p.x, 0) / cell.points.length
        const cy = cell.points.reduce((sum, p) => sum + p.y, 0) / cell.points.length
        return (
          <g key={cell.label + cx.toFixed(3) + cy.toFixed(3)}>
            <polygon points={cell.points.map(map).join(' ')} className="cell" />
            <text x={ox + cx * scale} y={oy - cy * scale} textAnchor="middle" dominantBaseline="central">
              {cell.label}
            </text>
          </g>
        )
      })}
    </g>
  )
}

export function ShapeDiagram({ shape, scheme }: { shape: ShapeId; scheme: SquareScheme }) {
  return (
    <svg viewBox="0 0 100 100" className="diagram" aria-hidden="true">
      {shape === 'hex' && <HexDiagram />}
      {shape === 'square' && <SquareDiagram scheme={scheme} />}
      {shape === 'triangle' && <TriangleDiagram />}
      {shape === 'carpet' && <CarpetDiagram />}
      {shape === 'pentagon' && <PentagonDiagram />}
      {shape === 'polar' && <PolarDiagram />}
      {shape === 'penrose' && <Fitted cells={penroseDiagram()} font={7} />}
      {shape === 'pinwheel' && <Fitted cells={pinwheelDiagram()} />}
      {shape === 'cube' && <Fitted cells={cubeDiagram()} />}
      {shape === 'tri9' && <Fitted cells={tri9Diagram()} font={7} />}
      {shape === 'hyperbolic' && <Fitted cells={hyperbolicDiagram()} />}
    </svg>
  )
}
