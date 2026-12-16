/**
 * Checking what people upload (2026-12-16). Photos, PDFs, Word and Excel
 * files go straight from the phone to storage, so this looks at the file
 * itself afterwards, from its own first bytes and structure, never from the
 * name or the type the phone claimed:
 *
 *   - it must really be what it says (a picture, PDF, Word, Excel or CSV);
 *   - not an program, a script or a web page dressed up as one of those;
 *   - not damaged or cut short;
 *   - pictures with nothing hidden after the picture ends;
 *   - PDFs with no scripts, launch actions or hidden attachments;
 *   - Word and Excel files with no macros, programs or zip bombs inside.
 *
 * This is not an antivirus: it refuses the usual ways a file does harm, and
 * a real scanner (ClamAV) can be added in front of the same job. Pure, so
 * scripts/check-upload-scan.ts can test it.
 */

export type Kind = 'jpeg' | 'png' | 'webp' | 'heic' | 'pdf' | 'ooxml' | 'ole' | 'csv'

export interface Verdict {
  ok: boolean
  /** What it really is, when it could be told. */
  kind: Kind | null
  /** Plain words for the office when it is refused. */
  reason: string | null
}

const MB = 1024 * 1024
/** The most each folder may hold in one file. */
export const BUCKET_LIMITS: Record<string, number> = {
  selfies: 3 * MB,
  avatars: 3 * MB,
  reports: 10 * MB,
  'report-files': 10 * MB,
  'message-files': 10 * MB,
}
/** Folders the job looks at. */
export const SCANNED_BUCKETS = Object.keys(BUCKET_LIMITS)

/** What each folder may hold. */
const ALLOWED: Record<string, Kind[]> = {
  selfies: ['jpeg', 'png', 'webp'],
  avatars: ['jpeg', 'png', 'webp'],
  reports: ['jpeg', 'png', 'webp', 'heic', 'pdf', 'ooxml', 'ole', 'csv'],
  'report-files': ['jpeg', 'png', 'webp', 'heic', 'pdf', 'ooxml', 'ole', 'csv'],
  'message-files': ['jpeg', 'png', 'webp', 'heic', 'pdf'],
}

const text = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to))
const at = (b: Uint8Array, i: number, s: string) => text(b, i, i + s.length) === s
const latin = (b: Uint8Array) => {
  let out = ''
  for (let i = 0; i < b.length; i += 32768) out += String.fromCharCode(...b.subarray(i, Math.min(b.length, i + 32768)))
  return out
}

/** Programs and scripts, by how they begin. */
function programKind(b: Uint8Array): string | null {
  if (at(b, 0, 'MZ')) return 'a Windows program'
  if (b[0] === 0x7f && at(b, 1, 'ELF')) return 'a Linux program'
  if ((b[0] === 0xcf || b[0] === 0xce) && b[1] === 0xfa && b[2] === 0xed && b[3] === 0xfe) return 'a Mac program'
  if (at(b, 0, '#!')) return 'a script'
  if (at(b, 0, 'PK') === false && /^\s*<(\?php|script|html|!doctype html|svg|\?xml)/i.test(text(b, 0, 64))) return 'a web page or script'
  if (at(b, 0, '\xca\xfe\xba\xbe')) return 'a program'
  return null
}

export function realKind(b: Uint8Array): Kind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
  if (b.length >= 8 && b[0] === 0x89 && at(b, 1, 'PNG\r\n') && b[6] === 0x1a && b[7] === 0x0a) return 'png'
  if (b.length >= 12 && at(b, 0, 'RIFF') && at(b, 8, 'WEBP')) return 'webp'
  if (b.length >= 12 && at(b, 4, 'ftyp') && /heic|heix|mif1|msf1|heif|hevc/.test(text(b, 8, 12))) return 'heic'
  if (at(b, 0, '%PDF-') || latin(b.subarray(0, 1024)).includes('%PDF-')) return 'pdf'
  if (b.length >= 4 && at(b, 0, 'PK\x03\x04')) return 'ooxml'
  if (b.length >= 8 && b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0) return 'ole'
  return null
}

/** A comma-separated file is plain text: no zero bytes, and not a program in disguise. */
function looksLikeCsv(b: Uint8Array): boolean {
  const n = Math.min(b.length, 65536)
  for (let i = 0; i < n; i++) if (b[i] === 0) return false
  const head = latin(b.subarray(0, Math.min(b.length, 4096)))
  return !/<\s*(script|html|\?php)|^\s*#!/i.test(head)
}

const EXT_KIND: Record<string, Kind> = {
  jpg: 'jpeg', jpeg: 'jpeg', png: 'png', webp: 'webp', heic: 'heic', heif: 'heic', pdf: 'pdf',
  docx: 'ooxml', xlsx: 'ooxml', doc: 'ole', xls: 'ole', csv: 'csv',
}
const MIME_KIND: Record<string, Kind> = {
  'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heic',
  'application/pdf': 'pdf', 'text/csv': 'csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'ooxml',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'ooxml',
  'application/msword': 'ole', 'application/vnd.ms-excel': 'ole',
}

const no = (reason: string, kind: Kind | null = null): Verdict => ({ ok: false, kind, reason })

/** Does the end of a JPEG/PNG/WebP agree with the picture, or is something hidden after it? */
function pictureProblem(kind: Kind, b: Uint8Array): string | null {
  if (kind === 'jpeg') {
    let end = -1
    for (let i = b.length - 2; i >= 2; i--) if (b[i] === 0xff && b[i + 1] === 0xd9) { end = i + 2; break }
    if (end < 0) return 'the picture is cut short or damaged'
    if (b.length - end > 256) return 'there is extra hidden data after the end of the picture'
  } else if (kind === 'png') {
    // Walk the chunks to IEND.
    let i = 8
    let iend = -1
    while (i + 12 <= b.length) {
      const len = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0
      const type = text(b, i + 4, i + 8)
      if (len > b.length) return 'the picture is damaged'
      i += 12 + len
      if (type === 'IEND') { iend = i; break }
    }
    if (iend < 0) return 'the picture is cut short or damaged'
    if (b.length - iend > 256) return 'there is extra hidden data after the end of the picture'
  } else if (kind === 'webp') {
    const size = (b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24)) >>> 0
    if (size + 8 > b.length) return 'the picture is cut short or damaged'
    if (b.length - (size + 8) > 256) return 'there is extra hidden data after the end of the picture'
  }
  // Scripts tucked inside a picture's own data.
  const sample = latin(b.subarray(0, Math.min(b.length, 2 * MB)))
  if (/<\?php|<script\b|eval\(|powershell|cmd\.exe/i.test(sample)) return 'it contains program code'
  return null
}

function pdfProblem(b: Uint8Array): string | null {
  const s = latin(b)
  if (!s.slice(-2048).includes('%%EOF')) return 'the PDF is cut short or damaged'
  if (/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|SubmitForm|ImportData)\b/.test(s)) {
    return 'the PDF contains a script, a launch action or a hidden attachment'
  }
  return null
}

/** Reads the zip's list of files from its end, without unpacking anything. */
export function zipEntries(b: Uint8Array): { names: string[]; uncompressed: number } | null {
  let eocd = -1
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 0x05 && b[i + 3] === 0x06) { eocd = i; break }
  }
  if (eocd < 0) return null
  const count = b[eocd + 10] | (b[eocd + 11] << 8)
  let at_ = (b[eocd + 16] | (b[eocd + 17] << 8) | (b[eocd + 18] << 16) | (b[eocd + 19] << 24)) >>> 0
  const names: string[] = []
  let total = 0
  for (let k = 0; k < count && at_ + 46 <= b.length; k++) {
    if (!(b[at_] === 0x50 && b[at_ + 1] === 0x4b && b[at_ + 2] === 0x01 && b[at_ + 3] === 0x02)) return null
    total += (b[at_ + 24] | (b[at_ + 25] << 8) | (b[at_ + 26] << 16) | (b[at_ + 27] << 24)) >>> 0
    const nl = b[at_ + 28] | (b[at_ + 29] << 8)
    const xl = b[at_ + 30] | (b[at_ + 31] << 8)
    const cl = b[at_ + 32] | (b[at_ + 33] << 8)
    names.push(text(b, at_ + 46, at_ + 46 + nl))
    at_ += 46 + nl + xl + cl
  }
  return names.length === count ? { names, uncompressed: total } : null
}

function ooxmlProblem(b: Uint8Array): string | null {
  const z = zipEntries(b)
  if (!z) return 'the file is cut short or damaged'
  if (!z.names.includes('[Content_Types].xml')) return 'it is a zip file, not a Word or Excel file'
  if (!z.names.some((n) => /^(word|xl)\//.test(n))) return 'it is a zip file, not a Word or Excel file'
  if (z.names.length > 2000 || z.uncompressed > 250 * MB) return 'it would unpack to far too much data (a zip bomb)'
  if (z.names.some((n) => /vbaProject\.bin$/i.test(n))) return 'it contains macros'
  if (z.names.some((n) => /\.(exe|dll|js|vbs|bat|cmd|scr|ps1|jar|com|msi|sh)$/i.test(n))) return 'it contains a program or script'
  return null
}

function oleProblem(b: Uint8Array): string | null {
  const s = latin(b)
  // Macros live in a stream named VBA / _VBA_PROJECT / Macros (stored as UTF-16).
  const wide = (w: string) => w.split('').join('\0')
  if (s.includes('_VBA_PROJECT') || s.includes(wide('_VBA_PROJECT')) || s.includes(wide('Macros')) || s.includes(wide('VBA'))) {
    return 'it contains macros'
  }
  return null
}

/**
 * Judges one stored file. `claimedType` is what the phone said (it is only
 * compared, never trusted); `name` is the stored path.
 */
export function inspectUpload(input: { bucket: string; name: string; claimedType?: string | null; bytes: Uint8Array }): Verdict {
  const { bucket, name, bytes } = input
  const limit = BUCKET_LIMITS[bucket]
  if (!limit) return no('an unknown storage folder')
  if (bytes.length === 0) return no('the file is empty')
  if (bytes.length > limit) return no(`the file is larger than the ${Math.round(limit / MB)} MB allowed here`)

  const program = programKind(bytes)
  if (program) return no(`it is ${program}, not a picture or document`)

  const ext = (name.split('.').pop() ?? '').toLowerCase()
  const claimed = MIME_KIND[(input.claimedType ?? '').toLowerCase()] ?? EXT_KIND[ext] ?? null
  let kind = realKind(bytes)
  if (!kind && (claimed === 'csv' || ext === 'csv') && looksLikeCsv(bytes)) kind = 'csv'
  if (!kind) return no('it is not a picture, PDF, Word, Excel or CSV file')

  if (!ALLOWED[bucket].includes(kind)) return no(`a ${kind.toUpperCase()} file is not allowed in this folder`, kind)
  if (claimed && claimed !== kind) return no(`it says it is ${claimed.toUpperCase()} but it is really ${kind.toUpperCase()}`, kind)

  const problem =
    kind === 'jpeg' || kind === 'png' || kind === 'webp'
      ? pictureProblem(kind, bytes)
      : kind === 'pdf'
        ? pdfProblem(bytes)
        : kind === 'ooxml'
          ? ooxmlProblem(bytes)
          : kind === 'ole'
            ? oleProblem(bytes)
            : null
  return problem ? no(problem, kind) : { ok: true, kind, reason: null }
}
