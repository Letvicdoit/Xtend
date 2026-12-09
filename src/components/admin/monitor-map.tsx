'use client'

import { useEffect, useRef } from 'react'
import { MapFrame, useLeafletMap, NIGERIA } from '@/components/admin/map-base'
import { initialsOf } from '@/components/admin/attendance-map'
import { formatLagos } from '@/lib/utils'

export interface MonitorPin {
  user_id: string
  name: string
  state: 'moving' | 'still' | 'silent' | 'location_off'
  lat: number
  lng: number
  heard: string | null
  place: string | null
  store: string | null
}

const COLOUR: Record<MonitorPin['state'], string> = {
  moving: '#c2410c',
  still: '#57534e',
  silent: '#ca8a04',
  location_off: '#b91c1c',
}
const WORD: Record<MonitorPin['state'], string> = {
  moving: 'On the move',
  still: 'Still',
  silent: 'Not heard',
  location_off: 'Location off',
}

function esc(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/**
 * Everyone on shift, where they were last heard, on the map. The page
 * refreshes its data every minute (the monitor page), so the pins move by
 * themselves: the map is made once and only the pins are redrawn, keeping the
 * zoom the office chose. The map stays within Nigeria.
 */
export function MonitorMap({ pins }: { pins: MonitorPin[] }) {
  const map = useLeafletMap({ nigeria: true })
  const layer = useRef<any>(null)
  const fitted = useRef(false)
  const { L, map: m } = map

  useEffect(() => {
    if (!L || !m) return
    if (!layer.current) layer.current = L.layerGroup().addTo(m)
    const group = layer.current
    group.clearLayers()

    const bounds: [number, number][] = []
    for (const p of pins) {
      const colour = COLOUR[p.state]
      const icon = L.divIcon({
        className: 'xt-person-pin',
        html: `<div style="display:flex;flex-direction:column;align-items:center">
          <span style="display:flex;width:32px;height:32px;align-items:center;justify-content:center;border-radius:9999px;border:3px solid ${colour};background:#fff;color:${colour};font:700 11px/1 system-ui,sans-serif;box-shadow:0 1px 4px rgba(0,0,0,.35)">${esc(initialsOf(p.name))}</span>
          <span style="margin-top:2px;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 6px;border-radius:9999px;background:rgba(255,255,255,.92);color:#1c1917;font:600 11px/1.3 system-ui,sans-serif;box-shadow:0 1px 2px rgba(0,0,0,.25)">${esc(p.name)}</span>
        </div>`,
        iconSize: [120, 56],
        iconAnchor: [60, 20],
        popupAnchor: [0, -20],
      })
      L.marker([p.lat, p.lng], { icon, title: p.name, riseOnHover: true })
        .addTo(group)
        .bindPopup(
          `<strong>${esc(p.name)}</strong><br/>${WORD[p.state]}${p.store ? ` · at ${esc(p.store)}` : p.place ? ` · ${esc(p.place)}` : ''}<br/>${
            p.heard ? `Last heard ${formatLagos(p.heard, false)}` : 'Not heard yet today'
          }`,
        )
      bounds.push([p.lat, p.lng])
    }

    // Fit once, on the first pins. After that a refresh moves the pins and
    // leaves the view where the office put it.
    if (!fitted.current) {
      if (bounds.length) {
        m.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 })
        fitted.current = true
      } else {
        m.fitBounds(NIGERIA)
      }
    }
  }, [L, m, pins])

  return <MapFrame map={map} height="h-[420px] lg:h-[520px]" className="rounded-3xl" />
}
