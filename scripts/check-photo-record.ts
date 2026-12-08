/**
 * The clock-in photo pages and one person's downloadable record
 * (2026-12-10).
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-photo-record.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { RECORD_MAX_DAYS, REPORT_RANGES, rangeLabel, recordFileName, recordRange } from '@/lib/photo-range'
import { addDays, lagosDateString } from '@/lib/utils'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

const today = lagosDateString()
const d7 = recordRange(null, null)
check(d7.to === today && d7.from === addDays(today, -6), 'the default is the last 7 days', d7)
const d3 = recordRange(null, null, '3')
check(d3.from === addDays(today, -2), 'a number of days counts back from today', d3)
const long = recordRange('2020-01-01', today)
check(long.from === addDays(today, -(RECORD_MAX_DAYS - 1)), 'a long range is cut to 31 days', long)
check(recordRange(addDays(today, 5), addDays(today, 9)).to === today, 'the future is not asked for')
check(recordRange('x', 'y', 'nonsense').from === d7.from, 'rubbish falls back to 7 days')
check(REPORT_RANGES.join() === '1,7,14,21,28' && REPORT_RANGES.every((n) => n <= RECORD_MAX_DAYS), 'a report can be a week, two, three or four weeks')
check(rangeLabel(1) === 'Today' && rangeLabel(7) === '1 week' && rangeLabel(21) === '3 weeks' && rangeLabel(10) === '10 days', 'the lengths are worded as weeks')
const w3 = recordRange(null, null, '21')
check(w3.from === addDays(today, -20) && w3.to === today, 'three weeks counts back 21 days from today', w3)
const name = recordFileName({ date: '2026-12-01', at: '2026-12-01T07:12:00Z', event: 'clock_in', path: 'u/a.webp' }, 0)
check(name === '2026-12-01_0812_clock-in_1.webp', 'a photo is named by day, Lagos time, what it is and its number', name)
check(recordFileName({ date: 'd', at: '2026-12-01T07:12:00Z', event: 'check_out', path: 'u/a.jpg' }, 2).endsWith('_check-out_3.jpg'), 'a JPEG keeps .jpg')

const list = read('src/app/admin/photos/page.tsx')
check(list.includes("requireSession(['admin', 'supervisor', 'hr'])") && list.includes('createServerSupabase') && list.includes('loadTeamPhotos(supabase'), 'the list reads through the person’s own session (RLS)')
check(list.includes('/admin/photos/${id}'), 'a name opens that person’s record')
const person = read('src/app/admin/photos/[id]/page.tsx')
check(person.includes('/api/admin/export/photos/') && person.includes('PrintButton'), 'the record can be downloaded or printed')
check(person.includes('check_in') === false && person.includes('RECORD_EVENT_WORDS'), 'the record words come from one place')
const route = read('src/app/api/admin/export/photos/[id]/route.ts')
check(route.includes("requireApiSession(['admin', 'supervisor', 'hr'])") && route.includes("storage.from('selfies').download"), 'the download reads photos through the caller’s session')
check(route.includes('record.csv') && route.includes('export.photo_record'), 'the download holds record.csv and is audited')
check(route.includes('MAX_PHOTOS'), 'a runaway range is refused')
check(read('src/components/admin/admin-nav.tsx').includes("'/admin/photos'"), 'the menu links to it')
check(read('src/components/admin/admin-frame.tsx').match(/print:hidden/g)!.length >= 3, 'the menu and top bars stay off a printed record')
check(read('src/app/admin/guide/page.tsx').includes('<Ui>Photos</Ui>') && read('src/app/admin/supervisor-guide/page.tsx').includes('<Ui>Photos</Ui>'), 'both guides explain it')
check(!/photo record|clock-in photos|download report/i.test(read('src/components/staff-guide.tsx')), 'staff are not told')
check(list.includes('loadTeamPhotos') && read('src/lib/photo-record.ts').includes("from('store_visit_detail')"), 'the list shows store check-ins and check-outs too')
check(person.includes('loadRecordReports') && person.includes('Daily report'), 'the record holds the written daily reports')
check(route.includes("format') === 'pdf'") && route.includes('reports.csv') && route.includes('photoRecordPdf'), 'the download is a PDF report or a ZIP with record.csv and reports.csv')
const pdf = read('src/lib/export/photo-record-pdf.ts')
check(pdf.includes("import('sharp')") && pdf.includes('.jpeg('), 'WebP photos are turned into JPEG for the PDF')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL PHOTO RECORD CHECKS PASSED')
