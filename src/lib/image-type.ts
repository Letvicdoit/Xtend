/**
 * Which picture format a stored selfie is in (2026-12-06). Selfies are saved
 * as WebP where the phone can make one (about a third smaller than JPEG at
 * the same look) and as JPEG where it cannot (iPhones' web view makes no
 * WebP), so the file's name and type follow what it really is. Pure, so
 * scripts/check-webp.ts can test it.
 */
export type SelfieType = 'image/webp' | 'image/jpeg'

/** The file ending for a picture blob: "webp" or "jpg". */
export function imageExt(type: string | null | undefined): 'webp' | 'jpg' {
  return type === 'image/webp' ? 'webp' : 'jpg'
}

/** The type to store a picture under (anything not WebP is JPEG). */
export function imageType(type: string | null | undefined): SelfieType {
  return type === 'image/webp' ? 'image/webp' : 'image/jpeg'
}

/** The format of the bytes themselves, read from the file's first bytes. */
export function sniffImageType(bytes: Uint8Array): 'image/webp' | 'image/png' | 'image/jpeg' {
  const at = (i: number, text: string) => text.split('').every((c, k) => bytes[i + k] === c.charCodeAt(0))
  if (bytes.length >= 12 && at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp'
  if (bytes.length >= 4 && bytes[0] === 0x89 && at(1, 'PNG')) return 'image/png'
  return 'image/jpeg'
}
