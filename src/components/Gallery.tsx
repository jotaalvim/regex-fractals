import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { GALLERY, type GalleryEntry } from '../gallery/catalog'
import { renderSquareThumb } from '../gallery/thumb'
import type { ColorMode, PaletteId, ThemeName } from '../types'

type Props = {
  palette: PaletteId
  theme: ThemeName
  onLoad: (entry: GalleryEntry) => void
  onOpenChange?: (open: boolean) => void
}

export function Gallery({ palette, theme, onLoad, onOpenChange }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)

  function changeOpen(next: boolean) {
    setOpen(next)
    if (next !== open) onOpenChange?.(next)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      changeOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    searchRef.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const entries = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return GALLERY.filter((entry) => {
      if (!needle) return true
      return [entry.title, entry.name, entry.author, entry.regex, entry.regexOriginal, entry.notes]
        .join('\n')
        .toLowerCase()
        .includes(needle)
    }).sort((a, b) => a.author.localeCompare(b.author) || a.title.localeCompare(b.title) || a.id - b.id)
  }, [query])

  const unsupported = GALLERY.filter((entry) => !entry.compiles).length
  const live = GALLERY.length - unsupported

  function load(entry: GalleryEntry) {
    if (!entry.compiles) return
    onLoad(entry)
    changeOpen(false)
    buttonRef.current?.focus()
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="gallery-dialog"
        onClick={() => changeOpen(!open)}
      >
        Gallery
      </button>
      {open &&
        createPortal(
          <div
            className="gallery-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                changeOpen(false)
                buttonRef.current?.focus()
              }
            }}
          >
            <div
              className="gallery-panel"
              id="gallery-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="gallery-title"
            >
              <header className="gallery-bar">
                <div>
                  <h2 id="gallery-title">Gallery</h2>
                  <p>
                    {live} patterns from around the web
                    {unsupported > 0 ? `, ${unsupported} unsupported` : ''}. Squares, reading order.
                    {query ? ` Showing ${entries.length}.` : ''}
                  </p>
                </div>
                <button type="button" onClick={() => { changeOpen(false); buttonRef.current?.focus() }}>
                  Close
                </button>
              </header>
              <label className="gallery-search">
                <span className="sr-only">Search patterns</span>
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  placeholder="Search regex, author, or name"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <div className="gallery-scroll" ref={scrollerRef}>
                {entries.length === 0 ? (
                  <p className="gallery-empty">No patterns match that search.</p>
                ) : (
                  <ul className="gallery-grid">
                    {entries.map((entry) => (
                      <ThumbCard
                        key={entry.id}
                        entry={entry}
                        palette={palette}
                        theme={theme}
                        rootRef={scrollerRef}
                        onLoad={load}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

function ThumbCard({
  entry,
  palette,
  theme,
  rootRef,
  onLoad,
}: {
  entry: GalleryEntry
  palette: PaletteId
  theme: ThemeName
  rootRef: RefObject<HTMLDivElement | null>
  onLoad: (entry: GalleryEntry) => void
}) {
  const cardRef = useRef<HTMLLIElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(false)
  const mode: ColorMode = entry.mappedMode ?? 'binary'

  useEffect(() => {
    const node = cardRef.current
    const root = rootRef.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([hit]) => {
        if (hit?.isIntersecting) setVisible(true)
      },
      { root: root ?? null, rootMargin: '240px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [rootRef])

  useEffect(() => {
    if (!visible || !entry.compiles || !canvasRef.current) return
    renderSquareThumb(canvasRef.current, entry.regex, mode, palette, theme)
  }, [visible, entry.compiles, entry.regex, mode, palette, theme])

  return (
    <li className={entry.compiles ? 'gallery-card' : 'gallery-card is-unsupported'} ref={cardRef}>
      <button
        type="button"
        className="gallery-hit"
        disabled={!entry.compiles}
        onClick={() => onLoad(entry)}
        title={entry.compiles ? `Load ${entry.title}` : 'This pattern is not valid JavaScript'}
      >
        {entry.compiles ? (
          <canvas ref={canvasRef} width={64} height={64} aria-hidden="true" />
        ) : (
          <span className="gallery-missing">Unsupported</span>
        )}
        <span className="gallery-title">{entry.title}</span>
        <code>{entry.regex}</code>
        <span className="gallery-author">{entry.author}</span>
      </button>
      <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">
        Source
      </a>
    </li>
  )
}
