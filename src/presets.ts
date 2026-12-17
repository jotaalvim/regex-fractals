import type { ShapeId, SquareScheme } from './types'

export type Preset = {
  id: string
  name: string
  blurb: string
  /** Square patterns are written in reading-order digits and translated. */
  source: string
}

export const PRESETS: Record<ShapeId, Preset[]> = {
  hex: [
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'A digit repeats immediately. In Capture mode, color follows the captured digit.',
      source: '(.)\\1',
    },
    {
      id: 'center',
      name: 'Center thread',
      blurb: 'Any path that steps through the center hex. Match index colors where the 0 sits.',
      source: '0',
    },
    {
      id: 'axes',
      name: 'Three axes',
      blurb: 'Only every other neighbor: digits 1, 3, and 5.',
      source: '^[135]+$',
    },
    {
      id: 'axis-dist',
      name: 'Axis distance',
      blurb: 'Edit distance counts every step that is not 1, 3, or 5.',
      source: '^[135]*$',
    },
    {
      id: 'open',
      name: 'No center',
      blurb: 'Paths that never enter the center hex.',
      source: '^[1-6]*$',
    },
    {
      id: 'axis',
      name: 'One axis',
      blurb: 'Only the right-hand neighbor and the one opposite it.',
      source: '^(1|4)+$',
    },
  ],
  square: [
    {
      id: 'sierpinski',
      name: 'Sierpinski',
      blurb: 'Drop the lower-right quadrant at every scale. In edit distance, each of those digits costs one.',
      source: '^[123]*$',
    },
    {
      id: 'checker',
      name: 'Checker',
      blurb: 'The finest split lands on an odd square of the checkerboard.',
      source: '[23]$',
    },
    {
      id: 'diagonal',
      name: 'Diagonal',
      blurb: 'Only the main-diagonal quadrants, top-left and bottom-right.',
      source: '^[14]+$',
    },
    {
      id: 'echo',
      name: 'Echo',
      blurb: 'A captured digit has to show up again two places later.',
      source: '(.)\\1..\\1',
    },
    {
      id: 'challenge',
      name: 'Challenge 178',
      blurb: 'The unanchored pattern from the r/dailyprogrammer regex-fractal challenge.',
      source: '[13][24][^1][^2][^3][^4]',
    },
    {
      id: 'top',
      name: 'Top half',
      blurb: 'The first split stays in the top half.',
      source: '^[12]',
    },
  ],
  triangle: [
    {
      id: 'sierpinski',
      name: 'Sierpinski',
      blurb: 'Drop the inverted center at every scale. The classic gasket.',
      source: '^[123]*$',
    },
    {
      id: 'centers',
      name: 'Through center',
      blurb: 'Any cell whose path stepped into the inverted middle.',
      source: '4',
    },
    {
      id: 'apex',
      name: 'Apex',
      blurb: 'The first split stays in the top triangle.',
      source: '^1',
    },
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'Two identical digits in a row. Color follows the captured digit.',
      source: '(.)\\1',
    },
    {
      id: 'left',
      name: 'Left branch',
      blurb: 'Only the apex and the bottom-left child, at every scale.',
      source: '^[12]*$',
    },
  ],
  carpet: [
    {
      id: 'sierpinski',
      name: 'Sierpinski carpet',
      blurb: 'Remove the center square at every scale. In edit distance, each center digit costs one.',
      source: '^[^5]*$',
    },
    {
      id: 'cross',
      name: 'Cross',
      blurb: 'The plus-sign cells — edges and center — recursively.',
      source: '^[24568]*$',
    },
    {
      id: 'corners',
      name: 'Corners',
      blurb: 'Only the four corner squares, at every scale.',
      source: '^[1379]*$',
    },
    {
      id: 'column',
      name: 'Middle column',
      blurb: 'The center column of the keypad, top to bottom.',
      source: '^[258]*$',
    },
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'A digit repeats immediately.',
      source: '(.)\\1',
    },
  ],
  pentagon: [
    {
      id: 'flake',
      name: 'Pentaflake',
      blurb: 'Corner pentagons only. The classic flake, with the inverted centers left dark.',
      source: '^[1-5]*$',
    },
    {
      id: 'petals',
      name: 'Symmetric petals',
      blurb: 'The first outer digit has to return as the last digit.',
      source: '^([1-5]).*\\1$',
    },
    {
      id: 'centers',
      name: 'Centers',
      blurb: 'Any path that steps into the inverted center.',
      source: '0',
    },
    {
      id: 'spiral',
      name: 'Asymmetric spiral',
      blurb: 'Only every other vertex: digits 1, 3, and 5.',
      source: '^[135]*$',
    },
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'A digit repeats immediately. Color follows the captured digit.',
      source: '(.)\\1',
    },
    {
      id: 'tips',
      name: 'Star tips',
      blurb: 'The same outer digit three times in a row.',
      source: '([1-5])\\1\\1',
    },
  ],
  polar: [
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'A digit repeats immediately. Color follows the captured digit.',
      source: '(.)\\1',
    },
    {
      id: 'outer',
      name: 'Outer ring',
      blurb: 'The first split stays in the outer annulus.',
      source: '^[34]',
    },
    {
      id: 'left',
      name: 'Left half',
      blurb: 'The first split stays on the left half of the disc.',
      source: '^[13]',
    },
    {
      id: 'core',
      name: 'Innermost',
      blurb: 'Every split chooses the inner ring. A disc at the origin.',
      source: '^[12]*$',
    },
    {
      id: 'blades',
      name: 'Blades',
      blurb: 'The finest angular half is the second one, in every ring.',
      source: '[24]$',
    },
  ],
  penrose: [
    {
      id: 'even',
      name: 'Even sun',
      blurb: 'The even slices of the decagon, and everything inside them.',
      source: '^[02468]',
    },
    {
      id: 'tips',
      name: 'Acute tips',
      blurb: 'After the first slice, every step takes the acute tip child.',
      source: '^[0-9]1*$',
    },
    {
      id: 'seams',
      name: 'Obtuse seams',
      blurb: 'Any cell whose path stepped into an obtuse child of an acute triangle.',
      source: '3',
    },
    {
      id: 'cross',
      name: 'Four rays',
      blurb: 'Four opposite slices of the sun: digits 0, 3, 6, and 9.',
      source: '^[0369]',
    },
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'A digit repeats immediately. Color follows the captured digit.',
      source: '(.)\\1',
    },
  ],
  pinwheel: [
    {
      id: 'corner',
      name: 'Right angle',
      blurb: 'The piece that keeps the right angle, at every scale.',
      source: '^1',
    },
    {
      id: 'wind',
      name: 'Two vanes',
      blurb: 'Only the right-angle piece and the middle hinge.',
      source: '^[15]*$',
    },
    {
      id: 'leg',
      name: 'Long leg',
      blurb: 'The first splits stay along the long leg.',
      source: '^[24]',
    },
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'A digit repeats immediately. Color follows the captured digit.',
      source: '(.)\\1',
    },
    {
      id: 'edge',
      name: 'Outer tips',
      blurb: 'The finest piece is the short-leg corner or the middle hinge.',
      source: '[35]$',
    },
  ],
  cube: [
    {
      id: 'top',
      name: 'Top face',
      blurb: 'Only the upper rhombus, and every subdivision inside it.',
      source: '^1',
    },
    {
      id: 'sides',
      name: 'Side faces',
      blurb: 'The left and right faces of the cube, leaving the top dark.',
      source: '^[23]',
    },
    {
      id: 'core',
      name: 'Inner corners',
      blurb: 'The finest rhombus sits on the corner nearest the center.',
      source: '1$',
    },
    {
      id: 'outer',
      name: 'Outer corners',
      blurb: 'Every split after the face picks the far corner.',
      source: '^[123]4*$',
    },
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'A digit repeats immediately. Color follows the captured digit.',
      source: '(.)\\1',
    },
  ],
  tri9: [
    {
      id: 'upright',
      name: 'Upright',
      blurb: 'Only the six triangles that keep the parent’s orientation.',
      source: '^[124579]*$',
    },
    {
      id: 'inverted',
      name: 'Inverted',
      blurb: 'Only the three flipped triangles in each block: 3, 6, and 8.',
      source: '^[368]*$',
    },
    {
      id: 'apex',
      name: 'Apex',
      blurb: 'The first split stays in the top triangle.',
      source: '^1',
    },
    {
      id: 'corners',
      name: 'Corners',
      blurb: 'The apex and the two base corners, at every scale.',
      source: '^[159]*$',
    },
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'A digit repeats immediately. Color follows the captured digit.',
      source: '(.)\\1',
    },
  ],
  hyperbolic: [
    {
      id: 'sides',
      name: 'Even sides',
      blurb: 'The last step crosses an even side, so every ring of the disc is marked.',
      source: '[02]$',
    },
    {
      id: 'ray',
      name: 'One ray',
      blurb: 'Leave the center across side 0, then stay on that branch.',
      source: '^00',
    },
    {
      id: 'ring',
      name: 'First ring',
      blurb: 'The center and the four squares that share a side with it.',
      source: '^0[0-3]?$',
    },
    {
      id: 'center',
      name: 'Center',
      blurb: 'Only the square at the origin.',
      source: '^0$',
    },
    {
      id: 'twins',
      name: 'Twins',
      blurb: 'A digit repeats immediately. Color follows the captured digit.',
      source: '(.)\\1',
    },
  ],
}

const READING_TO_CLASSIC: Record<string, string> = { '1': '2', '2': '1', '3': '3', '4': '4' }
const READING_TO_BASE0: Record<string, string> = { '1': '0', '2': '1', '3': '2', '4': '3' }

/** Translate a reading-order square pattern into another numbering. */
export function squarePattern(source: string, scheme: SquareScheme): string {
  if (scheme === 'reading') return source
  const map = scheme === 'classic' ? READING_TO_CLASSIC : READING_TO_BASE0
  return source.replace(/[1-4]/g, (digit) => map[digit] ?? digit)
}

export function resolvePattern(preset: Preset, shape: ShapeId, scheme: SquareScheme): string {
  return shape === 'square' ? squarePattern(preset.source, scheme) : preset.source
}
