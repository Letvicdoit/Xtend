/**
 * The staff helper chat ("Ask me") above the menu: a screenshot goes to the
 * AI for one answer only, and what it cannot sort out goes to the office.
 * Run: npx tsx --tsconfig tsconfig.scripts.json scripts/check-helper-chat.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { helperImageSchema } from '@/lib/helper-image'

let failed = 0
function check(ok: boolean, what: string) {
  if (ok) console.log(`ok  : ${what}`)
  else {
    failed++
    console.log(`FAIL: ${what}`)
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

check(helperImageSchema.safeParse({ media_type: 'image/jpeg', data: 'QUJD' }).success, 'a small JPEG is accepted')
check(!helperImageSchema.safeParse({ media_type: 'image/gif', data: 'QUJD' }).success, 'a GIF is refused')
check(!helperImageSchema.safeParse({ media_type: 'image/png', data: 'not base64!' }).success, 'text that is not a picture is refused')
check(!helperImageSchema.safeParse({ media_type: 'image/png', data: 'A'.repeat(2_000_001) }).success, 'a huge picture is refused')

const first = read('src/app/api/support/route.ts')
const next = read('src/app/api/support/[id]/message/route.ts')
check(/helperImageSchema/.test(first) && /image: parsed\.data\.image/.test(first), 'a new chat passes the screenshot to the helper')
check(/helperImageSchema/.test(next) && /image: parsed\.data\.image/.test(next), 'a reply passes the screenshot to the helper')
const helper = read('src/lib/support-assistant.ts')
check(!/image[^\n]*insert|insert[^\n]*image_data/.test(helper) && /never stored/.test(helper), 'the screenshot is not saved')
check(/office and (to )?(the member's|your) supervisor/.test(helper) && /escalate/.test(helper), 'what it cannot sort out goes to the office and the supervisor')
const chat = read('src/components/field/helper-chat.tsx')
check(/Ask me/.test(chat) && /Attach a screenshot/.test(chat) && /Message my supervisor/.test(chat), 'the chat has Ask me, a screenshot button and a way to the supervisor')
check(/HelperChat/.test(read('src/app/field/layout.tsx')), 'it is on every field screen')
check(!/monitor|integrity|tracking/i.test(chat), 'the chat never tells staff how they are monitored')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL HELPER CHAT CHECKS PASSED')
