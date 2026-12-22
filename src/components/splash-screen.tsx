'use client'

import { useEffect, useState } from 'react'

const SEEN = 'xtend-splash-seen'
/** Shortest time the splash stays up, so it reads as a splash and not a flicker. */
const MIN_MS = 700
/** The Christmas splash: long enough for the snow globe to land and snow a little. */
const FESTIVE_MS = 2600

/**
 * The screen between the phone's own launch screen and the first page. It is
 * drawn by the server with the page, so it is there before any script runs
 * (no white gap while the site loads), then fades out once the app is
 * ready. It shows once per visit: later reloads in the same session skip it.
 * Colours match the launch screen in mobile/assets/splash.png so the hand
 * over is seamless. In the Christmas window (`isFestive()`, app-icons.ts) it
 * is the brand orange with the Xtend mark and a snow globe instead.
 */
export function SplashScreen({ festive = false }: { festive?: boolean }) {
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>('show')

  useEffect(() => {
    let seen = false
    try {
      seen = sessionStorage.getItem(SEEN) === '1'
      sessionStorage.setItem(SEEN, '1')
    } catch {
      // Storage blocked: show it, which is harmless.
    }
    if (seen) {
      setPhase('gone')
      return
    }
    const hold = festive ? FESTIVE_MS : MIN_MS
    const fade = setTimeout(() => setPhase('fade'), hold)
    const done = setTimeout(() => setPhase('gone'), hold + 400)
    return () => {
      clearTimeout(fade)
      clearTimeout(done)
    }
  }, [festive])

  if (phase === 'gone') return null
  const style = { opacity: phase === 'fade' ? 0 : 1, pointerEvents: phase === 'fade' ? 'none' : 'auto' } as const
  if (festive) return <FestiveSplash style={style} onSkip={() => setPhase('fade')} />
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#faf7f3] transition-opacity duration-300"
      style={style}
    >
      <svg viewBox="0 0 100 100" className="h-24 w-24 animate-pulse" fill="none" strokeLinecap="round" strokeWidth="11">
        <defs>
          <linearGradient id="xs-g" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#c45a2a" />
            <stop offset="1" stopColor="#c8921f" />
          </linearGradient>
        </defs>
        <path d="M24 82 C42 56 62 36 82 16" stroke="url(#xs-g)" />
        <path d="M26 16 C38 44 56 66 78 84" stroke="url(#xs-g)" />
      </svg>
      <p className="mt-5 text-2xl font-extrabold tracking-tight text-[#2a1f1a]">Xtend</p>
      <p className="mt-1 text-xs text-[#8a7a70]">Xpel Beauty</p>
    </div>
  )
}

/** Snowflakes over the whole screen: [left %, size px, seconds to fall, delay s]. */
const SKY: [number, number, number, number][] = [
  [6, 4, 7, 0], [14, 3, 9, 1.2], [22, 5, 8, 0.4], [31, 3, 10, 2], [39, 4, 7.5, 0.8],
  [47, 3, 9.5, 1.6], [55, 5, 8.5, 0.2], [63, 3, 7, 1.1], [71, 4, 9, 0.6], [79, 3, 8, 1.9],
  [86, 5, 10, 0.3], [93, 3, 7.5, 1.4],
]
/** Snow inside the globe: [x, start y, radius, seconds, delay s] in globe units. */
const GLOBE_SNOW: [number, number, number, number, number][] = [
  [52, 30, 1.6, 3.2, 0], [70, 20, 1.2, 2.8, 0.6], [88, 34, 1.8, 3.6, 0.3], [104, 18, 1.3, 3, 1],
  [120, 28, 1.6, 3.4, 0.2], [136, 22, 1.2, 2.9, 0.8], [148, 40, 1.5, 3.3, 1.2], [62, 50, 1.2, 3.1, 1.4],
  [96, 48, 1.4, 2.7, 0.5], [128, 52, 1.3, 3.5, 1.1], [80, 60, 1.1, 2.6, 0.9], [112, 64, 1.5, 3.2, 1.6],
]

function FestiveSplash({ style, onSkip }: { style: React.CSSProperties; onSkip: () => void }) {
  return (
    <div
      aria-hidden="true"
      onClick={onSkip}
      className="xs-festive fixed inset-0 z-[9999] overflow-hidden transition-opacity duration-300"
      style={{ ...style, background: 'linear-gradient(160deg, hsl(18 78% 44%) 0%, hsl(14 74% 35%) 100%)' }}
    >
      <style>{FESTIVE_CSS}</style>
      {SKY.map(([left, size, secs, delay], i) => (
        <span
          key={i}
          className="xs-flake"
          style={{ left: `${left}%`, width: size, height: size, animationDuration: `${secs}s`, animationDelay: `-${delay * 3}s` }}
        />
      ))}

      <div className="flex h-full flex-col items-center justify-center pb-16">
        <div className="xs-logo flex flex-col items-center">
          <svg viewBox="0 0 100 100" className="h-20 w-20" fill="none" strokeLinecap="round" strokeWidth="12" stroke="#fff">
            <path d="M24 82 C42 56 62 36 82 16" />
            <path d="M26 16 C38 44 56 66 78 84" />
          </svg>
          <p className="mt-2 text-[2.5rem] font-extrabold leading-none tracking-tight text-white">Xtend</p>
        </div>

        <div className="xs-globe mt-6 w-56">
          <SnowGlobe />
        </div>
        <p className="xs-greeting mt-5 text-sm font-semibold text-white/90">Merry Christmas from Xpel Beauty</p>
      </div>
    </div>
  )
}

function SnowGlobe() {
  return (
    <svg viewBox="0 0 200 236" className="h-auto w-full drop-shadow-[0_14px_18px_rgba(0,0,0,0.25)]">
      <defs>
        <radialGradient id="xs-glass" cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="1" stopColor="#fde6d6" stopOpacity="0.3" />
        </radialGradient>
        <linearGradient id="xs-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b2a14" />
          <stop offset="1" stopColor="#2f150a" />
        </linearGradient>
        <pattern id="xs-stripes" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="12" height="12" fill="#fff" />
          <rect width="6" height="12" fill="#d42a2a" />
        </pattern>
        <clipPath id="xs-inside">
          <circle cx="100" cy="100" r="82" />
        </clipPath>
      </defs>

      {/* Wind-up key behind the base */}
      <g transform="translate(14 196)">
        <rect x="8" y="-3" width="14" height="6" rx="2" fill="#b9b2ad" />
        <circle cx="6" cy="-6" r="6" fill="none" stroke="#d6d0cb" strokeWidth="4" />
        <circle cx="6" cy="7" r="6" fill="none" stroke="#d6d0cb" strokeWidth="4" />
      </g>

      {/* Inside the glass */}
      <g clipPath="url(#xs-inside)">
        <rect x="0" y="0" width="200" height="200" fill="#fff4ec" opacity="0.42" />
        {/* Snowy ground */}
        <path d="M10 150 Q55 126 100 138 T190 132 V200 H10 Z" fill="#fff" />
        <path d="M10 160 Q60 146 110 156 T190 150 V200 H10 Z" fill="#f1ece8" />

        {/* Pine tree, right */}
        <g transform="translate(150 70)">
          <rect x="-3" y="58" width="6" height="10" fill="#c9bfb8" />
          <path d="M0 0 L16 28 H-16 Z M0 16 L21 46 H-21 Z M0 32 L25 62 H-25 Z" fill="#fff" />
          <path d="M0 16 L21 46 H-21 Z" fill="#f3eeea" opacity="0.7" />
        </g>
        {/* Small tree, left */}
        <g transform="translate(44 104)">
          <path d="M0 0 L11 20 H-11 Z M0 12 L15 34 H-15 Z" fill="#fff" />
        </g>

        {/* The Xpel shop with a candy-cane awning */}
        <g transform="translate(64 92)">
          <rect x="0" y="16" width="70" height="46" rx="3" fill="#fff7ef" />
          <rect x="0" y="16" width="70" height="46" rx="3" fill="none" stroke="#e8d7c8" />
          <path d="M-6 16 H76 L70 4 H0 Z" fill="url(#xs-stripes)" />
          <path d="M-6 16 q6 8 12 0 q6 8 12 0 q6 8 12 0 q6 8 12 0 q6 8 12 0 q6 8 12 0 q7 8 13 0" fill="url(#xs-stripes)" />
          <rect x="26" y="34" width="18" height="28" rx="2" fill="#b6501a" />
          <circle cx="40" cy="49" r="1.6" fill="#f6c58f" />
          <rect x="6" y="32" width="14" height="14" rx="2" fill="#ffd9a8" />
          <rect x="50" y="32" width="14" height="14" rx="2" fill="#ffd9a8" />
          {/* Snow on the roof */}
          <path d="M-6 4 Q35 -6 76 4 L70 6 H0 Z" fill="#fff" />
          {/* The X sign */}
          <g transform="translate(35 -8)">
            <circle r="9" fill="#fff" stroke="#e8d7c8" />
            <path d="M-4.5 4.5 L4.5 -4.5 M-4.5 -4.5 L4.5 4.5" stroke="#c45a2a" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        </g>

        {/* Location pin over the shop */}
        <g className="xs-pin" transform="translate(99 40)">
          <path d="M0 26 C-10 14 -12 9 -12 4 A12 12 0 0 1 12 4 C12 9 10 14 0 26 Z" fill="#c45a2a" stroke="#fff" strokeWidth="2" />
          <circle cx="0" cy="4" r="4.5" fill="#fff" />
        </g>

        {/* Falling snow */}
        {GLOBE_SNOW.map(([x, y, r, secs, delay], i) => (
          <circle
            key={i}
            className="xs-gsnow"
            cx={x}
            cy={y}
            r={r}
            fill="#fff"
            style={{ animationDuration: `${secs}s`, animationDelay: `-${delay}s` }}
          />
        ))}
      </g>

      {/* Glass */}
      <circle cx="100" cy="100" r="82" fill="url(#xs-glass)" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" />
      <path d="M44 66 A64 64 0 0 1 92 30" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="5" strokeLinecap="round" />
      <circle cx="140" cy="44" r="4" fill="#fff" opacity="0.5" />

      {/* Base */}
      <path d="M40 176 H160 L172 224 Q100 234 28 224 Z" fill="url(#xs-base)" />
      <path d="M40 176 H160 L162 184 H38 Z" fill="#c8921f" />
      <ellipse cx="100" cy="176" rx="60" ry="7" fill="#7a3a1b" />
    </svg>
  )
}

const FESTIVE_CSS = `
.xs-festive .xs-flake{position:absolute;top:-10px;border-radius:9999px;background:#fff;opacity:.55;animation:xs-fall linear infinite}
@keyframes xs-fall{from{transform:translate3d(0,-10px,0)}to{transform:translate3d(18px,105vh,0)}}
.xs-festive .xs-logo{animation:xs-rise .5s ease-out both}
@keyframes xs-rise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
.xs-festive .xs-globe{transform-origin:50% 90%;animation:xs-pop .7s cubic-bezier(.34,1.56,.64,1) .45s both}
@keyframes xs-pop{from{opacity:0;transform:scale(.3) translateY(30px)}to{opacity:1;transform:none}}
.xs-festive .xs-greeting{animation:xs-rise .5s ease-out 1s both}
.xs-festive .xs-gsnow{animation:xs-gfall linear infinite}
@keyframes xs-gfall{from{transform:translateY(-30px)}to{transform:translateY(130px)}}
.xs-festive .xs-pin{animation:xs-bob 1.4s ease-in-out infinite alternate}
@keyframes xs-bob{from{transform:translate(99px,40px)}to{transform:translate(99px,34px)}}
@media (prefers-reduced-motion: reduce){.xs-festive *{animation:none!important}.xs-festive .xs-flake{display:none}}
`
