export type PdfPageItem = {
  id: string
  sourceId: string
  sourceName: string
  sourcePageIndex: number
  sourceType: 'pdf' | 'image'
  sourceBytes: ArrayBuffer
  thumbnail: string
  width: number
  height: number
  rotation: number
}

export type PdfLoadedSource = {
  bytes: ArrayBuffer
  name: string
  pages: PdfPageItem[]
}

export type SignaturePlacement = {
  pageIndex: number
  x: number
  y: number
  width: number
  height: number
  image: string
}
