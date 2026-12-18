import { useEffect, useRef, useState } from 'react'
import { Upload, X } from 'lucide-react'

type SignatureModalProps = {
  open: boolean
  onClose: () => void
  onSave: (image: string) => void
}

const fonts = [
  { label: 'Flow', family: 'cursive' },
  { label: 'Classic', family: 'Georgia, serif' },
  { label: 'Clean', family: 'Arial, sans-serif' },
]

export function SignatureModal({ open, onClose, onSave }: SignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw')
  const [name, setName] = useState('')
  const [fontIndex, setFontIndex] = useState(0)
  const [uploaded, setUploaded] = useState('')
  const [drawing, setDrawing] = useState(false)
  const lastPoint = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.strokeStyle = '#0f172a'
    context.lineCap = 'round'
    context.lineJoin = 'round'
  }, [open, tab])

  if (!open) return null

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: (event.clientX - rect.left) * (event.currentTarget.width / rect.width),
      y: (event.clientY - rect.top) * (event.currentTarget.height / rect.height),
      pressure: event.pressure || 0.5,
    }
  }

  const startDraw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrawing(true)
    lastPoint.current = pointFromEvent(event)
  }

  const draw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing || !lastPoint.current) return
    const context = event.currentTarget.getContext('2d')
    if (!context) return
    const point = pointFromEvent(event)
    context.beginPath()
    context.moveTo(lastPoint.current.x, lastPoint.current.y)
    context.lineTo(point.x, point.y)
    context.lineWidth = 2 + point.pressure * 3
    context.stroke()
    lastPoint.current = point
  }

  const finishDraw = () => {
    setDrawing(false)
    lastPoint.current = null
  }

  const createTypedSignature = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 220
    const context = canvas.getContext('2d')
    if (!context) return ''
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#0f172a'
    context.font = `italic 94px ${fonts[fontIndex].family}`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(name, canvas.width / 2, canvas.height / 2)
    return canvas.toDataURL('image/png')
  }

  const save = () => {
    let image = ''
    if (tab === 'draw') image = canvasRef.current?.toDataURL('image/png') ?? ''
    if (tab === 'type') image = createTypedSignature()
    if (tab === 'upload') image = uploaded
    if (image) onSave(image)
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="modal signature-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <span className="eyebrow">Signature creator</span>
            <h2>Create your signature</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-tabs">
          {(['draw', 'type', 'upload'] as const).map((value) => (
            <button key={value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)}>
              {value === 'draw' ? 'Draw' : value === 'type' ? 'Type' : 'Upload'}
            </button>
          ))}
        </div>

        {tab === 'draw' && (
          <div className="signature-pad">
            <canvas
              ref={canvasRef}
              width={720}
              height={220}
              onPointerDown={startDraw}
              onPointerMove={draw}
              onPointerUp={finishDraw}
              onPointerCancel={finishDraw}
            />
            <span>Draw with your mouse, pen, or finger</span>
          </div>
        )}

        {tab === 'type' && (
          <div className="typed-signature">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
              autoFocus
            />
            <div className="font-options">
              {fonts.map((font, index) => (
                <button
                  key={font.label}
                  className={fontIndex === index ? 'active' : ''}
                  onClick={() => setFontIndex(index)}
                  style={{ fontFamily: font.family }}
                >
                  {font.label}
                </button>
              ))}
            </div>
            <div className="typed-preview" style={{ fontFamily: fonts[fontIndex].family }}>
              {name || 'Your signature'}
            </div>
          </div>
        )}

        {tab === 'upload' && (
          <label className="upload-signature">
            <Upload size={22} />
            <strong>{uploaded ? 'Signature ready' : 'Choose a transparent signature image'}</strong>
            <span>PNG or JPG · stays in memory</span>
            <input
              type="file"
              accept="image/png,image/jpeg"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => setUploaded(String(reader.result))
                reader.readAsDataURL(file)
              }}
            />
            {uploaded && <img src={uploaded} alt="Uploaded signature preview" />}
          </label>
        )}

        <div className="modal-actions">
          <button className="secondary-button" onClick={onClose}>Cancel</button>
          <button
            className="primary-button"
            onClick={save}
            disabled={(tab === 'type' && !name.trim()) || (tab === 'upload' && !uploaded)}
          >
            Use signature
          </button>
        </div>
      </div>
    </div>
  )
}
