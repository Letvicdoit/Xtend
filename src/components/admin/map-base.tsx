'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { hasGoogleMapsKey, loadGoogleMutant, loadLeaflet, onGoogleAuthFailure } from '@/lib/leaflet'
import {
  GOOGLE_GRACE_MS,
  GOOGLE_LOAD_TIMEOUT_MS,
  GOOGLE_TILE_TIMEOUT_MS,
  baseMapLabel,
  chooseBaseMap,
  type BaseChoice,
  type GoogleStatus,
  type GoogleType,
} from '@/lib/base-map'
import { cn } from '@/lib/utils'
import { NIGERIA_BORDER } from '@/lib/nigeria-border'

// Nigeria, south-west and north-east corners. The Movement maps open on the
// whole country and cannot be panned or zoomed out beyond it.
export const NIGERIA: [[number, number], [number, number]] = [
  [4.0, 2.6],
  [13.95, 14.7],
]
const NIGERIA_EDGE: [[number, number], [number, number]] = [
  [3.0, 1.6],
  [14.9, 15.7],
]

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const MAX_ZOOM = 19

/** Never let the map zoom out past the whole of Nigeria. */
function holdToNigeria(map: any) {
  const fit = () => map.setMinZoom(map.getBoundsZoom(NIGERIA, false))
  fit()
  map.on('resize', fit)
}

export interface LeafletMap {
  container: React.MutableRefObject<HTMLDivElement | null>
  error: string | null
  ready: boolean
  /** Leaflet and the map, once loaded. The map is made once per page view. */
  L: any
  map: any
  base: BaseChoice
  googleType: GoogleType
  setGoogleType: (t: GoogleType) => void
  /** The base map the office chose: Google (the default) or OpenStreetMap. */
  provider: 'google' | 'osm'
  setProvider: (p: 'google' | 'osm') => void
}

const PROVIDER_KEY = 'xtend-base-map'

function savedProvider(): 'google' | 'osm' {
  try {
    return window.localStorage.getItem(PROVIDER_KEY) === 'osm' ? 'osm' : 'google'
  } catch {
    return 'google'
  }
}

/**
 * One Leaflet map for the life of the component: data changes redraw what
 * is on it, never the map itself, so a refresh keeps the zoom and Google
 * bills one map load per page view.
 *
 * The base map is Google's when the browser key is set and Google answers,
 * and OpenStreetMap otherwise, switching by itself (src/lib/base-map.ts):
 * Google that does not load in time, refuses the key or draws no tiles
 * gives way to OpenStreetMap, without reloading the page.
 */
export function useLeafletMap({ nigeria = false }: { nigeria?: boolean } = {}): LeafletMap {
  const container = useRef<HTMLDivElement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<{ L: any; map: any } | null>(null)
  const [base, setBase] = useState<BaseChoice>('wait')
  const [googleType, setType] = useState<GoogleType>('roadmap')
  const [provider, setProviderState] = useState<'google' | 'osm'>('google')
  const googleLayer = useRef<any>(null)
  // The office's choice (read from this browser when the map is made) and the
  // map's own "decide" step, so the switch can re-run it without a reload.
  const wantOsm = useRef(false)
  const decideNow = useRef<() => void>(() => undefined)

  useEffect(() => {
    let disposed = false
    let map: any
    const timers: ReturnType<typeof setTimeout>[] = []
    let stopAuth: () => void = () => undefined

    const chosen = savedProvider()
    wantOsm.current = chosen === 'osm'
    setProviderState(chosen)

    loadLeaflet()
      .then((L) => {
        if (disposed || !container.current) return
        map = L.map(container.current, {
          scrollWheelZoom: false,
          ...(nigeria ? { maxBounds: NIGERIA_EDGE, maxBoundsViscosity: 1, worldCopyJump: false } : {}),
        })
        if (nigeria) {
          // Open filled with Nigeria (no grey edges), centred on the middle
          // of the country; zooming out still shows the whole country.
          map.setView([9.08, 8.0], map.getBoundsZoom(NIGERIA, true))
          holdToNigeria(map)
        } else {
          map.setView([9.082, 8.6753], 6) // Nigeria
        }
        if (nigeria) {
          // Only Nigeria shows: everything outside its border is covered in
          // plain grey (a world-sized shape with Nigeria cut out), and the
          // border is outlined. Clicks pass through to the map.
          // Its own layer above the map tiles (z 200) and shapes (z 400).
          const maskPane = map.createPane('nigeriaMask')
          maskPane.style.zIndex = '450'
          maskPane.style.pointerEvents = 'none'
          L.polygon(
            [
              [
                [-89, -179],
                [-89, 179],
                [89, 179],
                [89, -179],
              ],
              NIGERIA_BORDER,
            ],
            { stroke: false, fillColor: '#e7e5e4', fillOpacity: 1, interactive: false, pane: 'nigeriaMask' },
          ).addTo(map)
          L.polyline(NIGERIA_BORDER, { color: '#8a3a12', weight: 2, opacity: 0.8, interactive: false, pane: 'nigeriaMask' }).addTo(map)
        }
        const tileOptions = nigeria ? { noWrap: true, bounds: NIGERIA_EDGE } : {}

        // --- The base map.
        const started = Date.now()
        const hasKey = hasGoogleMapsKey()
        const state: { google: GoogleStatus; osmErrors: number } = {
          google: hasKey ? 'loading' : 'off',
          osmErrors: 0,
        }
        let osm: any = null
        let current: BaseChoice = 'wait'
        let tileWatch: ReturnType<typeof setTimeout> | null = null

        const decide = () => {
          if (disposed) return
          const choice: BaseChoice = wantOsm.current ? 'osm' : chooseBaseMap({ hasKey, ...state, waitedMs: Date.now() - started })
          if (choice === current) return
          if (current === 'google' && googleLayer.current) map.removeLayer(googleLayer.current)
          if (current === 'osm' && osm) map.removeLayer(osm)
          if (choice === 'osm') {
            if (!osm) {
              osm = L.tileLayer(OSM_TILES, {
                maxZoom: MAX_ZOOM,
                attribution: '© OpenStreetMap contributors',
                ...tileOptions,
              })
              osm.on('tileerror', () => {
                state.osmErrors += 1
                decide()
              })
              osm.on('tileload', () => {
                state.osmErrors = 0
              })
            }
            osm.addTo(map)
          } else if (choice === 'google' && googleLayer.current) {
            googleLayer.current.addTo(map)
            // Google that draws nothing (a key that only fails on tiles,
            // a blocked tile server) is treated as not working.
            if (tileWatch) clearTimeout(tileWatch)
            tileWatch = setTimeout(googleFailed, GOOGLE_TILE_TIMEOUT_MS)
            timers.push(tileWatch)
          }
          current = choice
          setBase(choice)
        }

        function googleFailed() {
          if (state.google === 'failed') return
          state.google = 'failed'
          decide()
        }

        if (hasKey) {
          timers.push(
            setTimeout(() => {
              if (state.google === 'loading') googleFailed()
            }, GOOGLE_LOAD_TIMEOUT_MS),
          )
          timers.push(setTimeout(decide, GOOGLE_GRACE_MS))
          stopAuth = onGoogleAuthFailure(googleFailed)
          loadGoogleMutant()
            .then(() => {
              if (disposed || state.google !== 'loading') return
              const layer = L.gridLayer.googleMutant({ type: 'roadmap', maxZoom: MAX_ZOOM, ...tileOptions })
              layer.on('tileload', () => {
                if (tileWatch) clearTimeout(tileWatch)
                tileWatch = null
              })
              googleLayer.current = layer
              state.google = 'ready'
              decide()
            })
            .catch(googleFailed)
        }
        decideNow.current = decide
        decide()

        setLoaded({ L, map })
      })
      .catch(() => setError('The map could not load. Check your connection.'))

    return () => {
      disposed = true
      timers.forEach(clearTimeout)
      stopAuth()
      googleLayer.current = null
      if (map) map.remove()
    }
    // The map is made once; `nigeria` never changes for a given map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Map or Satellite, on the same Google map (no second map load). */
  const setGoogleType = useCallback((t: GoogleType) => {
    setType(t)
    const layer = googleLayer.current
    if (!layer) return
    layer.options.type = t
    layer.whenReady(() => {
      layer._mutant?.setMapTypeId(t)
      layer._lru?.clear?.()
      layer.redraw()
    })
  }, [])

  /** Google or OpenStreetMap, on the same map, remembered on this browser. */
  const setProvider = useCallback((p: 'google' | 'osm') => {
    wantOsm.current = p === 'osm'
    setProviderState(p)
    try {
      window.localStorage.setItem(PROVIDER_KEY, p)
    } catch {
      // Not remembered; it still switches for this visit.
    }
    decideNow.current()
  }, [])

  return {
    container,
    error,
    ready: loaded !== null,
    L: loaded?.L ?? null,
    map: loaded?.map ?? null,
    base,
    googleType,
    setGoogleType,
    provider,
    setProvider,
  }
}

/** The map, its loading state, which map is in use and Map / Satellite. */
export function MapFrame({
  map,
  height = 'h-[460px] lg:h-[560px]',
  className = 'rounded-3xl bg-muted',
}: {
  map: LeafletMap
  height?: string
  className?: string
}) {
  const label = baseMapLabel(map.base)
  // Full screen, like the Google Maps app: the map covers the whole window
  // (Ask Xtend stays above it). Esc or the button brings it back.
  const [full, setFull] = useState(false)
  const leaflet = map.map
  useEffect(() => {
    if (!leaflet) return
    const t = setTimeout(() => leaflet.invalidateSize(), 50)
    return () => clearTimeout(t)
  }, [full, leaflet])
  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFull(false)
    }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [full])
  return (
    <div
      className={cn(
        'relative isolate overflow-hidden border border-border',
        full ? 'fixed inset-0 z-40 rounded-none border-0 bg-muted' : className,
      )}
    >
      {!map.ready && !map.error && <Skeleton className="absolute inset-0 z-10" />}
      {map.error && <p className="p-8 text-center text-sm text-muted-foreground">{map.error}</p>}
      <div ref={map.container} className={cn('w-full', full ? 'h-[100dvh]' : height)} />
      {map.ready && (
        <button
          type="button"
          onClick={() => setFull((f) => !f)}
          aria-label={full ? 'Leave full screen' : 'Full screen'}
          title={full ? 'Leave full screen (Esc)' : 'Full screen'}
          className="absolute bottom-8 left-2 z-[1000] flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-white text-foreground shadow hover:bg-muted"
        >
          {full ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
        </button>
      )}
      {map.ready && (label.note || hasGoogleMapsKey()) && (
        <div className="pointer-events-none absolute right-2 top-2 z-[1000] flex flex-col items-end gap-1.5">
          {hasGoogleMapsKey() && (
            <div
              role="group"
              aria-label="Base map"
              className="pointer-events-auto flex overflow-hidden rounded-full border border-border bg-white text-xs font-semibold shadow"
            >
              {([['google', 'Google'], ['osm', 'OpenStreetMap']] as const).map(([value, text]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={map.provider === value}
                  onClick={() => map.setProvider(value)}
                  className={cn(
                    'min-h-8 px-3 py-1.5',
                    map.provider === value ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted',
                  )}
                >
                  {text}
                </button>
              ))}
            </div>
          )}
          {label.satelliteSwitch && (
            <div
              role="group"
              aria-label="Map style"
              className="pointer-events-auto flex overflow-hidden rounded-full border border-border bg-white text-xs font-semibold shadow"
            >
              {(['roadmap', 'hybrid'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={map.googleType === t}
                  onClick={() => map.setGoogleType(t)}
                  className={cn(
                    'min-h-8 px-3 py-1.5',
                    map.googleType === t ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted',
                  )}
                >
                  {t === 'roadmap' ? 'Map' : 'Satellite'}
                </button>
              ))}
            </div>
          )}
          {label.note && (
            <span className="rounded-full bg-white/90 px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground shadow-sm">
              {label.note}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
