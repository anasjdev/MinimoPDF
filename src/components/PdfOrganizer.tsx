import { useMemo, useRef, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Copy,
  Download,
  GripVertical,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  createSamplePdf,
  downloadBytes,
  formatBytes,
  loadFiles,
  loadPdfBytes,
  mergePdfPages,
} from '../pdfEngine'
import type { PdfLoadedSource, PdfPageItem } from '../types'

type OrganizerProps = {
  pages: PdfPageItem[]
  setPages: (pages: PdfPageItem[]) => void
  onPdfSource: (source: PdfLoadedSource) => void
}

function SortablePage({
  item,
  index,
  onRotate,
  onDuplicate,
  onDelete,
}: {
  item: PdfPageItem
  index: number
  onRotate: (id: string, direction: number) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id })
  return (
    <article
      ref={setNodeRef}
      className={`page-card ${isDragging ? 'dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div className="page-index">{String(index + 1).padStart(2, '0')}</div>
      <div className="thumbnail-wrap">
        <img src={item.thumbnail} alt={`Page ${index + 1} from ${item.sourceName}`} />
      </div>
      <div className="page-meta">
        <strong>{item.sourceName}</strong>
        <span>Page {item.sourcePageIndex + 1}</span>
      </div>
      <div className="page-actions">
        <button
          {...attributes}
          {...listeners}
          className="drag-handle"
          aria-label={`Reorder page ${index + 1}`}
        >
          <GripVertical size={16} />
        </button>
        <button onClick={() => onRotate(item.id, -90)} aria-label="Rotate left">
          <RotateCcw size={15} />
        </button>
        <button onClick={() => onRotate(item.id, 90)} aria-label="Rotate right">
          <RotateCw size={15} />
        </button>
        <button onClick={() => onDuplicate(item.id)} aria-label="Duplicate page">
          <Copy size={15} />
        </button>
        <button onClick={() => onDelete(item.id)} aria-label="Delete page">
          <Trash2 size={15} />
        </button>
      </div>
    </article>
  )
}

export function PdfOrganizer({ pages, setPages, onPdfSource }: OrganizerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [outputSize, setOutputSize] = useState<number | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
  )

  const pageIds = useMemo(() => pages.map((page) => page.id), [pages])

  const addFiles = async (files: File[]) => {
    if (!files.length) return
    setBusy(true)
    setError('')
    try {
      const result = await loadFiles(files)
      setPages([...pages, ...result.pages])
      if (result.pdfSource) onPdfSource(result.pdfSource)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load those files.')
    } finally {
      setBusy(false)
    }
  }

  const loadSample = async () => {
    setBusy(true)
    setError('')
    try {
      const bytes = await createSamplePdf()
      const source = await loadPdfBytes(bytes, 'MinimoPDF-Sample.pdf')
      setPages([...pages, ...source.pages])
      onPdfSource(source)
    } catch {
      setError('The sample could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const oldIndex = pages.findIndex((page) => page.id === active.id)
    const newIndex = pages.findIndex((page) => page.id === over.id)
    setPages(arrayMove(pages, oldIndex, newIndex))
  }

  const rotate = (id: string, direction: number) =>
    setPages(pages.map((page) =>
      page.id === id ? { ...page, rotation: (page.rotation + direction + 360) % 360 } : page,
    ))

  const duplicate = (id: string) => {
    const index = pages.findIndex((page) => page.id === id)
    if (index < 0) return
    const copy = { ...pages[index], id: `${pages[index].id}-${Date.now()}` }
    setPages([...pages.slice(0, index + 1), copy, ...pages.slice(index + 1)])
  }

  const remove = (id: string) => setPages(pages.filter((page) => page.id !== id))

  const exportPdf = async () => {
    if (!pages.length) return
    setBusy(true)
    setError('')
    try {
      const bytes = await mergePdfPages(pages)
      setOutputSize(bytes.byteLength)
      downloadBytes(bytes, 'MinimoPDF-Merged.pdf')
    } catch {
      setError('This PDF could not be exported.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="workbench organizer">
      <div className="workbench-heading">
        <div>
          <h1>PDF Organizer</h1>
          <p>Local document workbench</p>
        </div>
        <div className="document-status">
          <span className="status-dot" />
          0 bytes uploaded
        </div>
      </div>

      <div className="organizer-layout">
        <aside className="organizer-tools">
          <span className="panel-label">Document</span>
          <button onClick={() => inputRef.current?.click()}>
            <Upload size={16} />
            Open PDF
          </button>
          <button onClick={loadSample} disabled={busy}>
            <Copy size={16} />
            Try sample
          </button>
          <button onClick={() => setPages([])} disabled={!pages.length}>
            <Trash2 size={16} />
            Clear pages
          </button>
          <div className="tool-summary">
            <span>Pages</span>
            <strong>{pages.length}</strong>
          </div>
        </aside>

        <div className="organizer-canvas">
          <div
            className={`drop-zone ${dragActive ? 'active' : ''}`}
            onDragEnter={(event) => {
              event.preventDefault()
              setDragActive(true)
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragActive(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragActive(false)
              void addFiles(Array.from(event.dataTransfer.files))
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,image/png,image/jpeg,application/pdf"
              multiple
              hidden
              onChange={(event) => void addFiles(Array.from(event.target.files ?? []))}
            />
            <Upload size={18} />
            <div>
              <strong>Drop PDFs or images to add pages</strong>
              <span>PDF, JPG, PNG · processed locally</span>
            </div>
            <button className="secondary-button" onClick={() => inputRef.current?.click()}>
              Browse
            </button>
          </div>

          {error && <div className="error-banner" role="alert">{error}</div>}

          {pages.length > 0 && (
            <div className="page-grid-shell">
              <div className="grid-toolbar">
                <div>
                  <strong>{pages.length} pages</strong>
                  <span>Drag the handle to reorder</span>
                </div>
              </div>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={pageIds} strategy={rectSortingStrategy}>
                  <div className="page-grid">
                    {pages.map((item, index) => (
                      <SortablePage
                        key={item.id}
                        item={item}
                        index={index}
                        onRotate={rotate}
                        onDuplicate={duplicate}
                        onDelete={remove}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
          )}
        </div>

        <aside className="organizer-inspector">
          <span className="panel-label">Export</span>
          <div className="inspector-section">
            <span>Output</span>
            <strong>{outputSize ? formatBytes(outputSize) : 'Ready'}</strong>
          </div>
          <div className="inspector-section">
            <span>Format</span>
            <strong>PDF Document</strong>
          </div>
          <div className="inspector-section">
            <span>Processing</span>
            <strong>On-device</strong>
          </div>
          <button
            className="primary-button"
            onClick={() => void exportPdf()}
            disabled={!pages.length || busy}
          >
            <Download size={16} />
            {busy ? 'Working…' : 'Merge & download'}
          </button>
          <p>Files stay in browser memory and are never uploaded.</p>
        </aside>
      </div>
    </section>
  )
}
