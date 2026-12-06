/**
 * Selfies are saved as WebP where the phone can make one, JPEG where not
 * (2026-12-06): the file's name and type follow the real format.
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-webp.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { imageExt, imageType, sniffImageType } from '@/lib/image-type'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

check(imageExt('image/webp') === 'webp' && imageExt('image/jpeg') === 'jpg' && imageExt('') === 'jpg' && imageExt(null) === 'jpg', 'a WebP is named .webp, anything else .jpg')
check(imageType('image/webp') === 'image/webp' && imageType('image/png') === 'image/jpeg' && imageType(undefined) === 'image/jpeg', 'only a WebP is stored as WebP')

const bytes = (...n: number[]) => Uint8Array.from(n)
const webp = bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 0x56)
check(sniffImageType(webp) === 'image/webp', 'WebP bytes are recognised')
check(sniffImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d)) === 'image/png', 'PNG bytes are recognised')
check(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0)) === 'image/jpeg', 'JPEG bytes are recognised')
check(sniffImageType(bytes()) === 'image/jpeg', 'empty is treated as JPEG')

const image = read('src/lib/image.ts')
check(image.includes("'image/webp'") && image.includes('canMakeWebp'), 'the phone makes a WebP when it can')
check(/blob\.type === 'image\/webp'/.test(image), 'a browser that hands back a PNG instead is not trusted: JPEG is used')
check(image.includes('SELFIE_WEBP_MAX_BYTES') && image.includes('SELFIE_MAX_BYTES'), 'each format has its size ceiling')
check(/const thumb = await toBlob\(thumbCanvas, 0\.7, type\)/.test(image), 'the thumbnail is the same format')

for (const [file, what] of [
  ['src/lib/offline/sync.ts', 'clock-ins and clock-outs (and the outbox)'],
  ['src/components/field/store-visits.tsx', 'store check-ins and check-outs'],
  ['src/components/field/profile-photo.tsx', 'profile photos'],
] as const) {
  const src = read(file)
  check(src.includes('imageExt(') && src.includes('imageType('), `uploads name and type the file by its real format: ${what}`)
}
check(!/selfie_path = `\$\{userId\}\/\$\{id\}\.jpg`/.test(read('src/lib/offline/sync.ts')), 'no clock-in selfie is forced to .jpg')
check(read('src/lib/photo-check.ts').includes('sniffImageType('), 'the photo check tells the AI the real format')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL WEBP CHECKS PASSED')
