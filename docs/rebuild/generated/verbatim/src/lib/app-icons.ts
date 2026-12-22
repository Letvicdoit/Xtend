import { lagosDateString } from "@/lib/utils";

/**
 * Seasonal app icon. From FESTIVE_FROM up to (not including) FESTIVE_UNTIL,
 * Lagos time, the icons come from /icons/festive (the Xpel X wearing a
 * Christmas hat); outside that window, the normal /icons. A different path,
 * not a swapped file, so phones that cached the normal icon still pick up
 * the change (the service worker keeps /icons/ files once fetched).
 */
export const FESTIVE_FROM = "2026-12-01";
export const FESTIVE_UNTIL = "2027-01-02";

/** Inside the Christmas window (Lagos date): festive icons and splash. */
export function isFestive(today: string = lagosDateString()): boolean {
  return today >= FESTIVE_FROM && today < FESTIVE_UNTIL;
}

export function iconDir(today: string = lagosDateString()): string {
  return isFestive(today) ? "/icons/festive" : "/icons";
}

/** The icon at this path today: '/icons/icon-192.png' or its festive copy. */
export function iconUrl(file: string, today?: string): string {
  return `${iconDir(today)}/${file}`;
}

const MANIFEST = {
  id: "/",
  name: "Xtend — Xpel Beauty",
  short_name: "Xtend",
  description: "Field attendance and daily reporting for Xpel Beauty.",
  lang: "en-NG",
  dir: "ltr",
  categories: ["business", "productivity"],
  start_url: "/",
  scope: "/",
  display: "standalone",
  orientation: "portrait",
  background_color: "#ffffff",
  theme_color: "#d1531b",
  icons: [
    {
      src: "/icons/icon-64.png",
      sizes: "64x64",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/icon-192.png",
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/icon-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/icon-maskable-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ],
  shortcuts: [
    {
      name: "Clock in or out",
      short_name: "Clock",
      url: "/field",
      icons: [
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
        },
      ],
    },
    {
      name: "Daily report",
      short_name: "Report",
      url: "/field/report",
      icons: [
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
        },
      ],
    },
    {
      name: "My attendance",
      short_name: "History",
      url: "/field/history",
      icons: [
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
        },
      ],
    },
  ],
} as const;

/** The web app manifest, with today's icons. */
export function appManifest(today?: string) {
  const swap = (src: string) =>
    src.startsWith("/icons/")
      ? iconUrl(src.slice("/icons/".length), today)
      : src;
  return {
    ...MANIFEST,
    icons: MANIFEST.icons.map((i) => ({ ...i, src: swap(i.src) })),
    shortcuts: MANIFEST.shortcuts.map((s) => ({
      ...s,
      icons: s.icons.map((i) => ({ ...i, src: swap(i.src) })),
    })),
  };
}
