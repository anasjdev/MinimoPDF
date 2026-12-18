import {
  PDFDocument,
  degrees,
  rgb,
  StandardFonts,
  type PDFPage,
} from 'pdf-lib'
import {
  GlobalWorkerOptions,
  getDocument,
  type PDFDocumentProxy,
} from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { PdfLoadedSource, PdfPageItem, SignaturePlacement } from './types'

GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const makeId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

const bytesToArrayBuffer = (bytes: Uint8Array): ArrayBuffer =>
  bytes.slice().buffer as ArrayBuffer

const canvasToDataUrl = (canvas: HTMLCanvasElement) =>
  canvas.toDataURL('image/png')

const fileToArrayBuffer = (file: File) => file.arrayBuffer()

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

const getImageDimensions = (dataUrl: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
    image.onerror = () => reject(new Error('Could not read this image.'))
    image.src = dataUrl
  })

const renderPdfPage = async (
  pdf: PDFDocumentProxy,
  pageNumber: number,
  scale = 1.6,
) => {
  const page = await pdf.getPage(pageNumber)
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas rendering is not supported.')
  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  await page.render({ canvasContext: context, viewport, canvas }).promise
  return {
    thumbnail: canvasToDataUrl(canvas),
    width: viewport.width,
    height: viewport.height,
  }
}

export const loadPdfBytes = async (
  bytes: ArrayBuffer,
  name: string,
): Promise<PdfLoadedSource> => {
  const data = new Uint8Array(bytes.slice(0))
  const pdfjs = await getDocument({ data }).promise
  const sourceId = makeId()
  const pages: PdfPageItem[] = []

  for (let index = 1; index <= pdfjs.numPages; index += 1) {
    const rendered = await renderPdfPage(pdfjs, index)
    pages.push({
      id: makeId(),
      sourceId,
      sourceName: name,
      sourcePageIndex: index - 1,
      sourceType: 'pdf',
      sourceBytes: bytes,
      thumbnail: rendered.thumbnail,
      width: rendered.width,
      height: rendered.height,
      rotation: 0,
    })
  }

  return { bytes, name, pages }
}

export const loadPdfFile = async (file: File) =>
  loadPdfBytes(await fileToArrayBuffer(file), file.name)

export const loadImageFile = async (file: File): Promise<PdfPageItem> => {
  const bytes = await fileToArrayBuffer(file)
  const thumbnail = await fileToDataUrl(file)
  const dimensions = await getImageDimensions(thumbnail)
  return {
    id: makeId(),
    sourceId: makeId(),
    sourceName: file.name,
    sourcePageIndex: 0,
    sourceType: 'image',
    sourceBytes: bytes,
    thumbnail,
    width: dimensions.width,
    height: dimensions.height,
    rotation: 0,
  }
}

export const loadFiles = async (files: File[]) => {
  const results = await Promise.all(
    files.map(async (file) => {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        return loadPdfFile(file)
      }
      if (file.type.startsWith('image/')) {
        return loadImageFile(file)
      }
      throw new Error(`${file.name} is not a supported PDF or image.`)
    }),
  )

  const pages: PdfPageItem[] = []
  let pdfSource: PdfLoadedSource | undefined
  results.forEach((result) => {
    if ('pages' in result) {
      pages.push(...result.pages)
      pdfSource ??= result
    } else {
      pages.push(result)
    }
  })
  return { pages, pdfSource }
}

export const createSamplePdf = async (): Promise<ArrayBuffer> => {
  const document = await PDFDocument.create()
  const font = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)
  const titles = ['A calmer way to work with PDFs', 'Private by design', 'Ready when you are']
  const copy = [
    'Everything happens inside your browser.',
    'No account, no upload, no hidden limit.',
    'Reorder, remove, rotate, sign, and download.',
  ]

  titles.forEach((title, index) => {
    const page = document.addPage([595.28, 841.89])
    page.drawRectangle({
      x: 0,
      y: 0,
      width: page.getWidth(),
      height: page.getHeight(),
      color: rgb(0.972, 0.976, 0.98),
    })
    page.drawRectangle({
      x: 48,
      y: 48,
      width: page.getWidth() - 96,
      height: page.getHeight() - 96,
      color: rgb(1, 1, 1),
      borderColor: rgb(0.89, 0.91, 0.94),
      borderWidth: 1,
    })
    page.drawText(`MINIMOPDF / 0${index + 1}`, {
      x: 72,
      y: 740,
      size: 10,
      font,
      color: rgb(0.02, 0.59, 0.41),
    })
    page.drawText(title, {
      x: 72,
      y: 680,
      size: 27,
      font: bold,
      color: rgb(0.06, 0.09, 0.16),
      maxWidth: 450,
    })
    page.drawText(copy[index], {
      x: 72,
      y: 620,
      size: 13,
      font,
      color: rgb(0.25, 0.29, 0.35),
    })
    page.drawLine({
      start: { x: 72, y: 180 },
      end: { x: 523, y: 180 },
      thickness: 1,
      color: rgb(0.89, 0.91, 0.94),
    })
    page.drawText('Signed locally. Never uploaded.', {
      x: 72,
      y: 145,
      size: 10,
      font,
      color: rgb(0.42, 0.45, 0.49),
    })
  })

  return bytesToArrayBuffer(await document.save())
}

const drawImagePage = async (
  document: PDFDocument,
  item: PdfPageItem,
): Promise<PDFPage> => {
  const imageBytes = new Uint8Array(item.sourceBytes)
  const image =
    item.sourceName.toLowerCase().endsWith('.png')
      ? await document.embedPng(imageBytes)
      : await document.embedJpg(imageBytes)
  const page = document.addPage([595.28, 841.89])
  const scale = Math.min(
    (page.getWidth() - 72) / image.width,
    (page.getHeight() - 72) / image.height,
  )
  const width = image.width * scale
  const height = image.height * scale
  page.drawImage(image, {
    x: (page.getWidth() - width) / 2,
    y: (page.getHeight() - height) / 2,
    width,
    height,
  })
  return page
}

export const mergePdfPages = async (pages: PdfPageItem[]) => {
  const output = await PDFDocument.create()
  const sourceCache = new Map<string, PDFDocument>()

  for (const item of pages) {
    let page: PDFPage
    if (item.sourceType === 'image') {
      page = await drawImagePage(output, item)
    } else {
      let source = sourceCache.get(item.sourceId)
      if (!source) {
        source = await PDFDocument.load(item.sourceBytes.slice(0))
        sourceCache.set(item.sourceId, source)
      }
      const [copied] = await output.copyPages(source, [item.sourcePageIndex])
      page = copied
    }
    const normalizedRotation = ((item.rotation % 360) + 360) % 360
    if (normalizedRotation) page.setRotation(degrees(normalizedRotation))
    output.addPage(page)
  }

  return bytesToArrayBuffer(await output.save())
}

export const signPdf = async (
  bytes: ArrayBuffer,
  placements: SignaturePlacement[],
) => {
  const document = await PDFDocument.load(bytes.slice(0))
  const embedded = new Map<
    string,
    Awaited<ReturnType<typeof document.embedPng>>
  >()

  for (const placement of placements) {
    let image = embedded.get(placement.image)
    if (!image) {
      const base64 = placement.image.split(',')[1]
      const imageBytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
      image = placement.image.startsWith('data:image/jpeg')
        ? await document.embedJpg(imageBytes)
        : await document.embedPng(imageBytes)
      embedded.set(placement.image, image)
    }
    const page = document.getPage(placement.pageIndex)
    const width = page.getWidth() * placement.width
    const height = page.getHeight() * placement.height
    const x = page.getWidth() * placement.x
    const y = page.getHeight() - page.getHeight() * placement.y - height
    page.drawImage(image, { x, y, width, height })
  }

  return bytesToArrayBuffer(await document.save())
}

export const downloadBytes = (bytes: ArrayBuffer, filename: string) => {
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
