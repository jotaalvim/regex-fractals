# Regex Fractals

Each cell in a recursively subdivided shape gets a string address: the digits of the path from the root down to that cell. A JavaScript regular expression is evaluated against every address. Cells that match light up, and the way they matched chooses their color.

![Squares, Sierpinski ^[123]*$, depth 8, Viridis, Capture groups](docs/screenshots/hero-squares.png)

Squares · Sierpinski `^[123]*$` · depth 8 · Viridis · Capture groups

## Showcase

| | |
| --- | --- |
| ![Hexagons, Twins (.)\1, depth 5, Viridis, Capture groups](docs/screenshots/hex-twins.png)<br>Hexagons · Twins `(.)\1` · depth 5 · Capture groups | ![Triangles, Sierpinski ^[123]*$, depth 7, Viridis, Edit distance](docs/screenshots/triangle-distance.png)<br>Triangles · Sierpinski `^[123]*$` · depth 7 · Edit distance |
| ![Polar disc, Twins (.)\1, depth 7, Viridis, Capture groups](docs/screenshots/polar-twins.png)<br>Polar disc · Twins `(.)\1` · depth 7 · Capture groups | ![Gallery of published square patterns](docs/screenshots/gallery.png)<br>Gallery · published squares, reading order |

## Run it

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

`npm run build` type-checks with `tsc --noEmit` and then builds with Vite.

## How an address works

The first character is the coarsest split. Each later character refines the cell inside the one chosen before it. Patterns are not anchored unless you write `^` and `$`, so `0` matches any address that contains a zero. You can also paste a `/pattern/flags` literal.

| Shape | Cells | Digits |
| --- | --- | --- |
| Hexagons | 7^d | 0 center, 1–6 counterclockwise from the right |
| Squares | 2^d × 2^d | Quadrants, three numbering schemes |
| Triangles | 4^d | 1 top, 2 bottom-left, 3 bottom-right, 4 inverted center |
| 3×3 carpet | 3^d × 3^d | Keypad order, 5 in the center |
| Pentagons | 6^d | 0 inverted center, 1–5 from the top, counterclockwise |
| Polar disc | 4^d | 1–2 inner halves, 3–4 outer halves |

### Hexagons

The tile is the Gosper 7-hex. Centers live on the Eisenstein integers. The multiplier is λ = 2 + ω₆, where ω₆ = exp(iπ/3) is a 60° turn. In the usual cube-root presentation of the same ring, ω₃ = exp(2πi/3) and λ = 3 + ω₃, because ω₆ = 1 + ω₃. The norm of λ is 7, so the seven digits — the origin and its six neighbors — are a complete residue system. Every level is therefore a gap-free tiling. Past depth 1 the outline is a Gosper island rather than a larger regular hexagon.

### Squares

Three numberings of the same quadtree:

```
Math       Reading     Base 0
2 | 1      1 | 2       0 | 1
-----      -----       -----
3 | 4      3 | 4       2 | 3
```

Switching scheme retargets the active preset so the picture keeps its meaning. A pattern you typed yourself keeps its characters.

### Triangles

Connecting the midpoints yields four equilateral triangles. The middle one is inverted. Inside an inverted triangle, digit 1 is still the child that shares that triangle’s apex.

### Carpet

The square is cut into a 3×3 keypad, and the same cut repeats inside every cell. `^[^5]*$` is the Sierpinski carpet.

### Pentagons

Six pentagons, scaled by 1/(1+φ) = (3 − √5) / 2. Five keep the parent’s orientation and share a vertex with it. The sixth sits in the center, rotated 180°. The gaps between them are part of the pentaflake.

### Polar disc

Every sector is cut in half by radius and in half by angle. At the root, digits 1 and 3 are the left half (inner and outer), and digits 2 and 4 are the right half.

## Color

- **Capture groups** — the first participating group picks a color along the palette. A pattern with no groups uses one ink for every match.
- **Match length** — how much of the address the match consumes.
- **Match index** — where in the address the match begins.
- **Binary** — one ink for every match.

Invert colors the cells that fail the pattern. Palettes: Obsidian Gold, Neon Cyber, Viridis, Magma, Monochrome. The page follows the system theme until you switch it.

High depths are painted in chunks on `requestAnimationFrame`, so a 512×512 quadtree does not freeze the page. The stats bar reports the cell count, how many addresses matched, the match percentage, and the render time in milliseconds.

Hover a cell to read its address, see the matched span, and list `$1`, `$2`, … Click locks that cell; click it again, or Release, to unlock. Export PNG downloads the canvas.
