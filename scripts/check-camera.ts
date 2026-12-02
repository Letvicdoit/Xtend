/**
 * The camera on slow phones (2026-12-02): never waits for ever, tells a
 * black picture from a dark room, and offers the other camera only when
 * this one gives nothing.
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-camera.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { startWithin } from '@/lib/camera-start'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

function fakeStream() {
  const state = { stopped: 0 }
  const media = { getTracks: () => [{ stop: () => state.stopped++ }, { stop: () => state.stopped++ }] } as unknown as MediaStream
  return { media, state }
}

async function main() {
  // A camera that answers in time.
  const quick = fakeStream()
  const got = await startWithin(Promise.resolve(quick.media), 200)
  check(got === quick.media && quick.state.stopped === 0, 'a camera that answers in time is used')

  // A camera that never answers: given up, and no hang.
  let timedOut = ''
  await startWithin(new Promise<MediaStream>(() => {}), 30).catch((e: DOMException) => (timedOut = e.name))
  check(timedOut === 'TimeoutError', 'a camera that never answers is given up on (TimeoutError)')

  // A camera that answers late: switched off, so it is not left running.
  const slow = fakeStream()
  let lateName = ''
  await startWithin(new Promise<MediaStream>((r) => setTimeout(() => r(slow.media), 60)), 20).catch((e: DOMException) => (lateName = e.name))
  await new Promise((r) => setTimeout(r, 120))
  check(lateName === 'TimeoutError' && slow.state.stopped === 2, 'a stream that arrives late is switched off', slow.state)

  // A refusal passes through (permission off must not look like a slow camera).
  let refused = ''
  await startWithin(Promise.reject(new DOMException('no', 'NotAllowedError')), 100).catch((e: DOMException) => (refused = e.name))
  check(refused === 'NotAllowedError', 'a refusal keeps its own name')

  const cam = read('src/components/field/camera-capture.tsx')
  check(/START_TIMEOUT_MS = 9000/.test(read('src/lib/camera-start.ts')) && /startWithin\(navigator\.mediaDevices\.getUserMedia/.test(cam),
    'every camera request has a time limit')
  check(/facingMode: \{ ideal: facing \}, \.\.\.size/.test(cam) && /ask\(\{ facingMode: \{ ideal: facing \} \}\)/.test(cam),
    'if the modest size is refused, the side alone is asked for')
  check(/if \(mine !== run\.current\)/.test(cam) && /run\.current\+\+/.test(cam), 'a start that is closed or repeated meanwhile is dropped, its stream switched off')

  // A black frame is not a dark room.
  const q = read('src/lib/photo-quality.ts')
  check(/const blank = brightness < 4 && contrast < 3/.test(q) && /The camera is not showing a picture/.test(q) && q.indexOf('blank\n    ?') < q.indexOf('brightness < 35'),
    'a black picture says so (other camera), before "too dark" (more light)')
  check(/blankChecks\.current >= 2/.test(cam) && /if \(quality\.blank\) setTrouble/.test(cam), 'a black picture is noticed live and when the shutter is pressed')

  // The other camera: only on trouble, never the normal flow.
  check(/\{trouble && !error && \(/.test(cam) && /Use the back camera/.test(cam) && /Use the front camera/.test(cam),
    'the other camera is offered when this one is slow or shows nothing')
  check(!/Use the back camera/.test(cam.slice(0, cam.indexOf('{trouble && !error'))), 'it is not offered otherwise')
  check(/setTrouble\(name === 'TimeoutError' \? 'slow' : 'failed'\)/.test(cam) && /name !== 'NotAllowedError'/.test(cam),
    'a refused permission does not offer the other camera (it would fail the same way)')
  check(/onCapture: \(photo: Blob, at: SampledFix \| null, camera: Facing\) => void/.test(cam) && /onCapture\(blob, at, facing\)/.test(cam),
    'the camera used is passed on')
  const panel = read('src/components/field/clock-panel.tsx')
  check(/selfie_camera: 'back'/.test(panel) && /cameraUsed\.current = camera/.test(panel), 'a clock-in selfie taken with the back camera says so in its details')

  if (failed) {
    console.log(`\n${failed} check(s) FAILED`)
    process.exit(1)
  }
  console.log('\nALL CAMERA CHECKS PASSED')
}
main()
