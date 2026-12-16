/**
 * What people upload is checked from the file itself.
 * Run: npx tsx --tsconfig tsconfig.scripts.json scripts/check-upload-scan.ts
 */
import { inspectUpload, zipEntries } from '@/lib/upload-scan'

let failed = 0
function check(ok: boolean, what: string, detail?: unknown) {
  if (ok) console.log(`ok  : ${what}`)
  else {
    failed++
    console.log(`FAIL: ${what}`, detail ?? '')
  }
}
const bytes = (...parts: (number[] | string)[]) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)))
const pad = (n: number) => new Array(n).fill(0x41)

const jpeg = bytes([0xff, 0xd8, 0xff, 0xe0], pad(400), [0xff, 0xd9])
const png = bytes([0x89], 'PNG\r\n', [0x1a, 0x0a], [0, 0, 0, 0], 'IHDR', [0, 0, 0, 0], [0, 0, 0, 0], 'IEND', [0, 0, 0, 0])
const webp = (() => {
  const body = pad(100)
  const size = 4 + body.length
  return bytes('RIFF', [size & 255, (size >> 8) & 255, 0, 0], 'WEBP', body)
})()
const v = (bucket: string, name: string, b: Uint8Array, claimedType?: string) => inspectUpload({ bucket, name, claimedType, bytes: b })

check(v('selfies', 'u/a.jpg', jpeg, 'image/jpeg').ok, 'a real JPEG is fine')
check(v('selfies', 'u/a.png', png, 'image/png').ok, 'a real PNG is fine')
check(v('avatars', 'u/a.webp', webp, 'image/webp').ok, 'a real WebP is fine')
check(!v('selfies', 'u/a.jpg', jpeg.subarray(0, 300)).ok, 'a JPEG cut short is refused', v('selfies', 'u/a.jpg', jpeg.subarray(0, 300)))
check(!v('selfies', 'u/a.jpg', bytes('MZ', pad(300)), 'image/jpeg').ok, 'a Windows program called .jpg is refused', v('selfies', 'u/a.jpg', bytes('MZ', pad(300)), 'image/jpeg'))
check(!v('reports', 'u/a.pdf', bytes('#!/bin/sh\nrm -rf /'), 'application/pdf').ok, 'a script called .pdf is refused')
check(!v('selfies', 'u/a.jpg', bytes('<script>alert(1)</script>'), 'image/jpeg').ok, 'a web page called .jpg is refused')
check(!v('selfies', 'u/a.jpg', bytes('GIF89a', pad(100)), 'image/jpeg').ok, 'something that is not a picture is refused')
check(!v('selfies', 'u/a.png', jpeg, 'image/png').ok, 'a JPEG that says it is a PNG is refused')
check(!v('selfies', 'u/a.jpg', bytes(Array.from(jpeg), pad(1000), '<?php system($_GET[1]); ?>'), 'image/jpeg').ok, 'a picture with hidden code after it is refused')
check(!v('selfies', 'u/a.jpg', new Uint8Array(0)).ok, 'an empty file is refused')
check(!v('selfies', 'u/a.jpg', new Uint8Array(4 * 1024 * 1024).fill(0xff)).ok, 'a file over the folder limit is refused')
check(!v('selfies', 'u/a.pdf', bytes('%PDF-1.4\n%%EOF'), 'application/pdf').ok, 'a PDF is not allowed in the selfies folder')

const pdf = (extra: string) => bytes('%PDF-1.4\n1 0 obj<<' + extra + '>>endobj\ntrailer\n%%EOF\n')
check(v('reports', 'u/a.pdf', pdf('/Type/Catalog'), 'application/pdf').ok, 'a plain PDF is fine')
check(!v('reports', 'u/a.pdf', pdf('/OpenAction<</S/JavaScript/JS(app.alert(1))>>'), 'application/pdf').ok, 'a PDF with a script is refused')
check(!v('reports', 'u/a.pdf', pdf('/Launch<</F(cmd.exe)>>'), 'application/pdf').ok, 'a PDF that launches a program is refused')
check(!v('reports', 'u/a.pdf', bytes('%PDF-1.4\n1 0 obj'), 'application/pdf').ok, 'a PDF cut short is refused')

/** A minimal zip: local headers are not read, only the end-of-file list. */
function zip(names: string[], size = 100) {
  const parts: number[] = []
  const central: number[] = []
  for (const n of names) {
    const off = parts.length
    parts.push(0x50, 0x4b, 3, 4, ...new Array(26).fill(0), ...[...n].map((c) => c.charCodeAt(0)))
    central.push(0x50, 0x4b, 1, 2, ...new Array(20).fill(0), size & 255, (size >> 8) & 255, (size >> 16) & 255, (size >> 24) & 255,
      n.length, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, off & 255, (off >> 8) & 255, 0, 0, ...[...n].map((c) => c.charCodeAt(0)))
  }
  const cd = parts.length
  const end = [0x50, 0x4b, 5, 6, 0, 0, 0, 0, names.length & 255, 0, names.length & 255, 0, central.length & 255, (central.length >> 8) & 255, 0, 0, cd & 255, (cd >> 8) & 255, 0, 0, 0, 0]
  return Uint8Array.from([...parts, ...central, ...end])
}
const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
check(zipEntries(zip(['a', 'b']))?.names.length === 2, 'the zip list is read')
check(v('report-files', 'u/a.xlsx', zip(['[Content_Types].xml', 'xl/workbook.xml']), xlsxType).ok, 'a real Excel file is fine')
check(!v('report-files', 'u/a.xlsx', zip(['[Content_Types].xml', 'xl/workbook.xml', 'xl/vbaProject.bin']), xlsxType).ok, 'an Excel file with macros is refused')
check(!v('report-files', 'u/a.docx', zip(['[Content_Types].xml', 'word/document.xml', 'word/evil.exe']), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document').ok, 'a Word file with a program inside is refused')
check(!v('report-files', 'u/a.xlsx', zip(['readme.txt', 'virus.exe']), xlsxType).ok, 'a plain zip called .xlsx is refused')
check(!v('report-files', 'u/a.xlsx', zip(Array.from({ length: 3 }, (_, i) => (i === 0 ? '[Content_Types].xml' : `xl/${i}.xml`)), 0x40000000), xlsxType).ok, 'a zip that unpacks to gigabytes is refused')
const ole = (extra: string) => bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], pad(200), extra)
check(v('report-files', 'u/a.xls', ole('Workbook'), 'application/vnd.ms-excel').ok, 'an old Excel file is fine')
check(!v('report-files', 'u/a.xls', ole('_VBA_PROJECT'), 'application/vnd.ms-excel').ok, 'an old Excel file with macros is refused')
check(v('report-files', 'u/a.csv', bytes('name,qty\nSoap,4\n'), 'text/csv').ok, 'a CSV is fine')
check(!v('report-files', 'u/a.csv', bytes('MZ\u0000\u0000,evil'), 'text/csv').ok, 'a program called .csv is refused')
check(!v('report-files', 'u/a.csv', bytes('a,b\n<script>x</script>'), 'text/csv').ok, 'a CSV with a script is refused')
check(!v('message-files', 'u/a.xlsx', zip(['[Content_Types].xml', 'xl/a.xml']), xlsxType).ok, 'Excel is not allowed in messages')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL UPLOAD SCAN CHECKS PASSED')
