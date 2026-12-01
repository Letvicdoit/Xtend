'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, MapPin, RefreshCw, SwitchCamera, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { assessFrame } from '@/lib/photo-quality'
import { followPosition, type SampledFix } from '@/lib/geo'

/** After this long waiting for the location, say how to help it. */
export const HELD_LONG_MS = 10_000

type Facing = 'user' | 'environment'

/** How often the live view is checked for light and blur, to warn before the shot. */
const LIVE_CHECK_MS = 1500

/** The camera this phone used last time for each side, to open it straight away. */
const cameraKey = (facing: Facing) => `xt-camera-${facing}`
function rememberedCamera(facing: Facing): string | null {
  try {
    return localStorage.getItem(cameraKey(facing))
  } catch {
    return null
  }
}
function rememberCamera(facing: Facing, id: string | undefined) {
  try {
    if (id) localStorage.setItem(cameraKey(facing), id)
    else localStorage.removeItem(cameraKey(facing))
  } catch {
    // Private mode: nothing remembered.
  }
}

/**
 * In-app camera. The selfie is taken here, from a live stream, and never
 * chosen from the gallery: there is deliberately no file input anywhere in
 * this flow, so a saved photo cannot be submitted as a clock-in.
 */
export function CameraCapture({
  open,
  title,
  subtitle,
  onCapture,
  onClose,
  locate = false,
  shutterHeld = false,
  heldHelp = null,
  facing: startFacing = 'user',
}: {
  /** Why the location is slow and the first thing to do (2026-12-01), shown while the shutter waits. */
  heldHelp?: { headline: string; firstStep: string } | null
  /** Keep the shutter off while something else (the location) is still being found. */
  shutterHeld?: boolean
  open: boolean
  /** Which lens to start on: the selfie camera, or the back one for a shelf. */
  facing?: Facing
  title: string
  /** Where the location was read as, shown so it can be checked before the shot. */
  subtitle?: string | null
  /**
   * The second argument is where the photo was taken, read from the GPS at
   * the shutter when `locate` is set: null if no reading came in time.
   */
  onCapture: (photo: Blob, at: SampledFix | null) => void
  /** Follow the GPS while the camera is open, and stamp the photo with it. */
  locate?: boolean
  onClose: () => void
}) {
  const video = useRef<HTMLVideoElement | null>(null)
  const cancelButton = useRef<HTMLButtonElement | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const [facing, setFacing] = useState<Facing>(startFacing)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // A photo that failed the instant quality check: the camera stays open.
  const [hint, setHint] = useState<string | null>(null)
  // How long the shutter has been held for the location, to say what to do.
  const [heldLong, setHeldLong] = useState(false)
  useEffect(() => {
    setHeldLong(false)
    if (!open || !shutterHeld) return
    const t = setTimeout(() => setHeldLong(true), HELD_LONG_MS)
    return () => clearTimeout(t)
  }, [open, shutterHeld])

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    setReady(false)
  }, [])

  const start = useCallback(async () => {
    setError(null)
    setHint(null)
    setReady(false)

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('This browser cannot open the camera. Use Chrome on your phone.')
      return
    }

    // Modest size: starts faster on entry-level phones, and the photo is
    // compressed before sending anyway.
    const size = { width: { ideal: 720 }, height: { ideal: 540 }, frameRate: { ideal: 24, max: 30 } }
    try {
      // The camera this phone used last time for this side opens straight
      // away; asking by side alone makes some phones try each camera first.
      const known = rememberedCamera(facing)
      let media: MediaStream | null = null
      if (known) {
        media = await navigator.mediaDevices
          .getUserMedia({ video: { deviceId: { exact: known }, ...size }, audio: false })
          .catch(() => {
            rememberCamera(facing, undefined)
            return null
          })
      }
      if (!media) {
        media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, ...size }, audio: false })
        const settings = media.getVideoTracks()[0]?.getSettings()
        // Only a camera that really faces the right way is remembered.
        if (settings?.deviceId && (!settings.facingMode || settings.facingMode === facing)) rememberCamera(facing, settings.deviceId)
      }
      stream.current = media
      const el = video.current
      if (el) {
        el.srcObject = media
        // Ready as soon as the first picture is there, not when play() settles.
        await new Promise<void>((resolve) => {
          if (el.readyState >= 2) return resolve()
          const done = () => {
            el.removeEventListener('loadeddata', done)
            resolve()
          }
          el.addEventListener('loadeddata', done)
          window.setTimeout(done, 3000)
          void el.play().catch(() => {})
        })
        void el.play().catch(() => {})
      }
      setReady(true)
    } catch (err) {
      const name = err instanceof DOMException ? err.name : ''
      setError(
        name === 'NotAllowedError'
          ? 'Camera permission is off. Allow the camera for this site, then try again.'
          : name === 'NotFoundError'
            ? 'No camera found on this device.'
            : 'The camera could not start. Close other apps using it and try again.',
      )
    }
  }, [facing])

  // Every time the camera opens it starts on the selfie lens, whatever the
  // last person switched to; the switch button is still there.
  useEffect(() => {
    if (open) setFacing(startFacing)
  }, [open, startFacing])

  useEffect(() => {
    if (!open) {
      stop()
      return
    }
    void start()
    return stop
  }, [open, start, stop])

  useEffect(() => {
    if (!open) return
    cancelButton.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, open])

  // The GPS runs while the camera is open, so the shot knows where it was.
  const position = useRef<ReturnType<typeof followPosition> | null>(null)
  useEffect(() => {
    if (!open || !locate) return
    position.current = followPosition()
    return () => {
      position.current?.stop()
      position.current = null
    }
  }, [open, locate])

  // A look at the live picture every moment or so: too dark, too bright or
  // blurred is said before they press, so the first photo is a good one.
  const [liveTip, setLiveTip] = useState<string | null>(null)
  useEffect(() => {
    setLiveTip(null)
    if (!open || !ready || busy) return
    const t = window.setInterval(() => {
      const el = video.current
      if (!el || !el.videoWidth || document.visibilityState !== 'visible') return
      try {
        setLiveTip(assessFrame(el, el.videoWidth, el.videoHeight).problem)
      } catch {
        setLiveTip(null)
      }
    }, LIVE_CHECK_MS)
    return () => window.clearInterval(t)
  }, [open, ready, busy])

  // Freeze the current frame and hand it back as a JPEG.
  const shoot = useCallback(() => {
    const el = video.current
    if (!el || !ready || shutterHeld) return

    setBusy(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = el.videoWidth
      canvas.height = el.videoHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas unavailable')

      // The preview is mirrored for the front camera; the saved frame is not,
      // so the admin sees the face the right way round.
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height)

      // Too dark, washed out, covered or blurred: say so and keep the camera
      // open for another go, rather than send a photo that will be refused.
      const quality = assessFrame(canvas, canvas.width, canvas.height)
      if (!quality.ok) {
        setBusy(false)
        setHint(quality.problem)
        return
      }
      setHint(null)

      // Where the shutter was pressed: read now, before anyone can walk off.
      const where = locate && position.current ? position.current.atShutter() : Promise.resolve(null)
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setBusy(false)
            setError('That frame could not be saved. Try again.')
            return
          }
          void where
            .catch(() => null)
            .then((at) => {
              setBusy(false)
              stop()
              onCapture(blob, at)
            })
        },
        'image/jpeg',
        0.92,
      )
    } catch {
      setBusy(false)
      setError('That frame could not be saved. Try again.')
    }
  }, [locate, onCapture, ready, shutterHeld, stop])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-capture-title"
    >
      <div className="safe-top flex items-center justify-between px-4 py-3 text-white">
        <button ref={cancelButton} type="button" aria-label="Cancel" onClick={onClose} className="rounded-xl bg-white/15 p-2">
          <X className="h-5 w-5" />
        </button>
        <div className="min-w-0 px-2 text-center">
          <p id="camera-capture-title" className="truncate text-sm font-semibold">{title}</p>
          {subtitle && (
            <p className="flex items-center justify-center gap-1 truncate text-[0.6875rem] text-white/70">
              <MapPin className="h-3 w-3 shrink-0" />
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label="Switch camera"
          onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
          className="rounded-xl bg-white/15 p-2"
        >
          <SwitchCamera className="h-5 w-5" />
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <video
          ref={video}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover ${facing === 'user' ? 'scale-x-[-1]' : ''}`}
        />

        {/* Where to put the face: an oval to fill, for the selfie camera. */}
        {ready && !error && facing === 'user' && (
          <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-[58%] w-[62%] max-w-[18rem] rounded-[50%] border-2 border-dashed border-white/60" />
          </div>
        )}
        {ready && !error && !hint && (
          <p className="pointer-events-none absolute inset-x-4 top-3 rounded-full bg-black/55 px-3 py-1.5 text-center text-xs text-white">
            {liveTip ?? (facing === 'user' ? 'Put your face in the oval, face a light and hold still.' : 'Hold the phone still and fill the frame.')}
          </p>
        )}

        {hint && ready && !error && (
          <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-black/75 px-4 py-3 text-center text-sm text-white">
            {hint}
          </div>
        )}

        {!ready && !error && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-white/80">
            Starting the camera…
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/85 px-8 text-center">
            <p className="text-sm text-white">{error}</p>
            <Button onClick={() => void start()} variant="onBrand">
              <RefreshCw className="h-4 w-4" />
              Try again
            </Button>
          </div>
        )}
      </div>

      <div className="safe-bottom flex items-center justify-center bg-black px-6 pb-6 pt-5">
        <button
          type="button"
          aria-label="Take the photo"
          disabled={!ready || busy || shutterHeld}
          onClick={shoot}
          className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white/70 bg-white/10 transition-transform active:scale-95 disabled:opacity-40"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white">
            <Camera className="h-6 w-6 text-black" />
          </span>
        </button>
      </div>

      {shutterHeld && ready && !error ? (
        <p role="status" className="safe-bottom bg-black px-4 pb-4 text-center text-xs text-white/90">
          {heldHelp ? (
            <>
              <span className="block font-semibold">{heldHelp.headline}</span>
              <span className="block">{heldHelp.firstStep} The button turns on by itself.</span>
            </>
          ) : heldLong ? (
            'Still finding your location. Move near the door or a window, or step outside for a moment. The button turns on by itself.'
          ) : (
            'Finding your location. The button turns on as soon as it is found.'
          )}
        </p>
      ) : (
        <p className="safe-bottom bg-black pb-4 text-center text-[0.6875rem] text-white/60">
          Take the photo live here. Photos from your gallery, a screen or a printed photo are not accepted.
        </p>
      )}
    </div>
  )
}
