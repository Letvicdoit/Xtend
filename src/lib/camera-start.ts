/**
 * Opening a camera that may never answer (2026-12-02). Some entry-level
 * phones (an Infinix Hot 7 Pro, for one) wait for ever for the front camera.
 * The request is given up after `ms`; a stream that arrives after that is
 * switched off, so no camera is left running with nobody looking.
 * Pure, so scripts/check-camera.ts can test it.
 */
export const START_TIMEOUT_MS = 9000

export function startWithin(request: Promise<MediaStream>, ms: number): Promise<MediaStream> {
  return new Promise((resolve, reject) => {
    let late = false
    const timer = setTimeout(() => {
      late = true
      reject(new DOMException('The camera took too long to start', 'TimeoutError'))
    }, ms)
    request.then(
      (media) => {
        clearTimeout(timer)
        if (late) media.getTracks().forEach((track) => track.stop())
        else resolve(media)
      },
      (error) => {
        clearTimeout(timer)
        if (!late) reject(error)
      },
    )
  })
}
