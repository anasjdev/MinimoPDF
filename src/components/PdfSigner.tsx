import { useRef, useState } from 'react'
import { Download, PenLine, Upload } from 'lucide-react'
import { downloadBytes, formatBytes, loadPdfFile, signPdf } from '../pdfEngine'
import type { PdfLoadedSource, SignaturePlacement } from '../types'
import { SignatureModal } from './SignatureModal'

type PdfSignerProps = {
  initialSource: PdfLoadedSource | null
  onPdfSource: (source: PdfLoadedSource) => void
}

export function PdfSigner({ initialSource, onPdfSource }: PdfSignerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [source, setSource] = useState<PdfLoadedSource | null>(initialSource)
  const [pageIndex, setPageIndex] = useState(0)
  const [signature, setSignature] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [placements, setPlacements] = useState<SignaturePlacement[]>([])
  const [activePlacement, setActivePlacement] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [outputSize, setOutputSize] = useState<number | null>(null)
  const interaction = useRef<{
    mode: 'drag' | 'resize'
    startX: number
    startY: number
    origin: SignaturePlacement
  } | null>(null)

  const loadFile = async (file: File) => {
    setBusy(true)
    setError('')
    try {
      const loaded = await loadPdfFile(file)
      setSource(loaded)
      setPageIndex(0)
      setPlacements([])
      onPdfSource(loaded)
    } catch {
      setError('This PDF could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  const placeSignature = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!signature || (event.target as HTMLElement).closest('.signature-placement')) return
    const rect = event.currentTarget.getBoundingClientRect()
    const width = 0.28
    const height = 0.085
    setPlacements((current) => [
      ...current,
      {
        pageIndex,
        x: Math.min(Math.max((event.clientX - rect.left) / rect.width - width / 2, 0), 1 - width),
        y: Math.min(Math.max((event.clientY - rect.top) / rect.height - height / 2, 0), 1 - height),
        width,
        height,
        image: signature,
      },
    ])
  }

  const startInteraction = (
    event: React.PointerEvent<HTMLElement>,
    index: number,
    mode: 'drag' | 'resize',
  ) => {
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    interaction.current = {
      mode,
      startX: event.clientX,
      startY: event.clientY,
      origin: { ...placements[index] },
    }
    setActivePlacement(index)
  }

  const moveInteraction = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!interaction.current || activePlacement === null) return
    const page = event.currentTarget.parentElement
    if (!page) return
    const rect = page.getBoundingClientRect()
    const deltaX = (event.clientX - interaction.current.startX) / rect.width
    const deltaY = (event.clientY - interaction.current.startY) / rect.height
    const origin = interaction.current.origin
    setPlacements((current) =>
      current.map((placement, index) => {
        if (index !== activePlacement) return placement
        if (interaction.current?.mode === 'resize') {
          return {
            ...placement,
            width: Math.min(Math.max(origin.width + deltaX, 0.08), 1 - origin.x),
            height: Math.min(Math.max(origin.height + deltaY, 0.04), 1 - origin.y),
          }
        }
        return {
          ...placement,
          x: Math.min(Math.max(origin.x + deltaX, 0), 1 - origin.width),
          y: Math.min(Math.max(origin.y + deltaY, 0), 1 - origin.height),
        }
      }),
    )
  }

  const finishInteraction = () => {
    interaction.current = null
  }

  const exportSigned = async () => {
    if (!source || !placements.length) return
    setBusy(true)
    setError('')
    try {
      const bytes = await signPdf(source.bytes, placements)
      setOutputSize(bytes.byteLength)
      downloadBytes(bytes, 'MinimoPDF-Signed.pdf')
    } catch {
      setError('The signed PDF could not be exported.')
    } finally {
      setBusy(false)
    }
  }

  const currentPage = source?.pages[pageIndex]
  const pagePlacements = placements
    .map((placement, index) => ({ placement, index }))
    .filter(({ placement }) => placement.pageIndex === pageIndex)

  return (
    <section className="workbench signer">
      <div className="workbench-heading">
        <div>
          <h1>PDF Signer</h1>
          <p>Local document workbench</p>
        </div>
        <div className="document-status">
          <span className="status-dot" />
          0 bytes uploaded
        </div>
      </div>

      {!source ? (
        <div className="signer-empty">
          <div className="empty-icon"><PenLine size={26} /></div>
          <h2>Choose a PDF to sign</h2>
          <p>Your document stays on this device while you work.</p>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void loadFile(file)
            }}
          />
          <button className="primary-button" onClick={() => inputRef.current?.click()}>
            <Upload size={17} /> Choose PDF
          </button>
        </div>
      ) : (
        <div className="signer-layout">
          <aside className="page-strip">
            <strong>Pages</strong>
            {source.pages.map((page, index) => (
              <button
                key={page.id}
                className={pageIndex === index ? 'active' : ''}
                onClick={() => setPageIndex(index)}
              >
                <img src={page.thumbnail} alt="" />
                <span>{index + 1}</span>
              </button>
            ))}
          </aside>

          <div className="document-stage">
            <div className="stage-toolbar">
              <span>Page {pageIndex + 1} of {source.pages.length}</span>
              <button onClick={() => inputRef.current?.click()}>Replace PDF</button>
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void loadFile(file)
                }}
              />
            </div>
            {currentPage && (
              <div className="document-page" onPointerDown={placeSignature}>
                <img src={currentPage.thumbnail} alt={`PDF page ${pageIndex + 1}`} />
                {pagePlacements.map(({ placement, index }) => (
                  <div
                    key={`${index}-${placement.pageIndex}`}
                    className={`signature-placement ${activePlacement === index ? 'active' : ''}`}
                    style={{
                      left: `${placement.x * 100}%`,
                      top: `${placement.y * 100}%`,
                      width: `${placement.width * 100}%`,
                      height: `${placement.height * 100}%`,
                    }}
                    onPointerDown={(event) => startInteraction(event, index, 'drag')}
                    onPointerMove={moveInteraction}
                    onPointerUp={finishInteraction}
                    onPointerCancel={finishInteraction}
                  >
                    <img src={placement.image} alt="Signature placement" />
                    <button
                      className="resize-handle"
                      aria-label="Resize signature"
                      onPointerDown={(event) => startInteraction(event, index, 'resize')}
                    />
                  </div>
                ))}
              </div>
            )}
            <p className="stage-help">
              {signature ? 'Click the page to place your signature, then drag to fine-tune.' : 'Create a signature, then click anywhere on the page to place it.'}
            </p>
          </div>

          <aside className="signer-options">
            <span className="eyebrow">Signature</span>
            {signature ? (
              <div className="signature-preview"><img src={signature} alt="Current signature" /></div>
            ) : (
              <div className="signature-preview empty">No signature yet</div>
            )}
            <button className="secondary-button" onClick={() => setModalOpen(true)}>
              {signature ? 'Change signature' : 'Create signature'}
            </button>
            <div className="placement-count">
              <span>Placements</span>
              <strong>{placements.length}</strong>
            </div>
            <button
              className="primary-button"
              disabled={!placements.length || busy}
              onClick={() => void exportSigned()}
            >
              <Download size={17} /> Export signed PDF
            </button>
            <small>{outputSize ? `Last export: ${formatBytes(outputSize)}` : 'Signature is flattened into the PDF.'}</small>
          </aside>
        </div>
      )}

      {error && <div className="error-banner" role="alert">{error}</div>}
      <SignatureModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={(image) => {
          setSignature(image)
          setModalOpen(false)
        }}
      />
    </section>
  )
}
