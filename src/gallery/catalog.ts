import type { ColorMode } from '../types'
import raw from './gallery.json'

export type GalleryRecord = {
  name: string
  regex_reading_order: string
  regex_original: string
  numbering_original: string
  colour_mode: string
  author: string
  source_url: string
  notes: string
}

export type GalleryEntry = {
  id: number
  name: string
  title: string
  /** Unaltered reading-order pattern from the source list. */
  regex: string
  regexOriginal: string
  numberingOriginal: string
  colourMode: string
  author: string
  sourceUrl: string
  notes: string
  compiles: boolean
  /** Set only when colour_mode clearly names one mode. */
  mappedMode: ColorMode | null
}

const BOILERPLATE =
  /^(saved-regex list|named regex|regex printed|preset list|example link|challenge refers|“some to try”|"some to try"|readme example|example on blog|seed listed|numbering assumed|credit in post|hard-coded|regex read|found with|comment:|same numbering|post says|post text example)/i

function titleFrom(row: GalleryRecord): string {
  const name = row.name.trim()
  if (name) return name
  const notes = row.notes.trim()
  for (const match of notes.matchAll(/\(([^)]+)\)/g)) {
    const inner = match[1].trim()
    if (inner.length < 12 || inner.length > 72) continue
    if (!/[a-z]/i.test(inner)) continue
    if (/page up|numbering|quadrant|cartesian|bottom right|bottom left|top right|top left/i.test(inner)) continue
    return inner.charAt(0).toUpperCase() + inner.slice(1)
  }
  const sentence = notes.split('. ')[0]?.replace(/\.$/, '').trim() ?? ''
  if (sentence && sentence.length <= 80 && !BOILERPLATE.test(sentence)) return sentence
  return row.author
}

function mappedMode(colourMode: string): ColorMode | null {
  const text = colourMode.toLowerCase()
  const distance = /edit distance|\bgradient\b/.test(text)
  const capture = /capture group|capture-group|\brgb\b|\bcmy\b/.test(text)
  const binary = /binary|black\/white|black and white/.test(text)
  const hits = Number(distance) + Number(capture) + Number(binary)
  if (hits !== 1) return null
  if (distance) return 'distance'
  if (capture) return 'capture'
  return 'binary'
}

function compiles(pattern: string): boolean {
  try {
    // The source text is used as-is. A failure here means the pattern is not valid JavaScript.
    RegExp(pattern)
    return true
  } catch {
    return false
  }
}

const records = raw as GalleryRecord[]

export const GALLERY: GalleryEntry[] = records.map((row, id) => ({
  id,
  name: row.name,
  title: titleFrom(row),
  regex: row.regex_reading_order,
  regexOriginal: row.regex_original,
  numberingOriginal: row.numbering_original,
  colourMode: row.colour_mode,
  author: row.author,
  sourceUrl: row.source_url,
  notes: row.notes,
  compiles: compiles(row.regex_reading_order),
  mappedMode: mappedMode(row.colour_mode),
}))

export const GALLERY_UNSUPPORTED = GALLERY.filter((entry) => !entry.compiles)
