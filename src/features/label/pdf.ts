// Одностраничный PDF с одной JPEG-картинкой на всю страницу (без зависимостей).

const enc = new TextEncoder()

/** мм → pt, два знака после запятой */
const mmToPt = (mm: number): number => Math.round(((mm * 72) / 25.4) * 100) / 100

export function jpegToPdf(
  jpeg: Uint8Array,
  imgW: number,
  imgH: number,
  pageWmm: number,
  pageHmm: number,
): Uint8Array {
  const w = mmToPt(pageWmm)
  const h = mmToPt(pageHmm)
  const content = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`

  const parts: Uint8Array[] = []
  let size = 0
  const push = (p: Uint8Array | string) => {
    const b = typeof p === 'string' ? enc.encode(p) : p
    parts.push(b)
    size += b.length
  }

  push('%PDF-1.4\n')
  const offsets: number[] = []
  const obj = (body: () => void) => {
    offsets.push(size)
    push(`${offsets.length} 0 obj\n`)
    body()
    push('endobj\n')
  }

  obj(() => push('<< /Type /Catalog /Pages 2 0 R >>\n'))
  obj(() => push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\n'))
  obj(() =>
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] ` +
        '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\n',
    ),
  )
  obj(() => {
    push(
      `<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} ` +
        '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode ' +
        `/Length ${jpeg.length} >>\nstream\n`,
    )
    push(jpeg)
    push('\nendstream\n')
  })
  obj(() => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream\n`))

  const xref = size
  push(`xref\n0 6\n0000000000 65535 f \n`)
  for (const o of offsets) push(`${String(o).padStart(10, '0')} 00000 n \n`)
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)

  const out = new Uint8Array(size)
  let pos = 0
  for (const p of parts) {
    out.set(p, pos)
    pos += p.length
  }
  return out
}
