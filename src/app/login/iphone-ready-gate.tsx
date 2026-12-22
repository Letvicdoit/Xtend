"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  BellRing,
  Check,
  Loader2,
  MapPin,
  Share,
  SquarePlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { detectPlatform } from "@/lib/platform";
import { isNativeApp } from "@/lib/native";

type Allowed = "yes" | "no" | "denied" | "asking";

/**
 * Before signing in on an iPhone or iPad browser (not the Xtend app), Xtend
 * must be on the Home Screen (iPhone only lets web pages send notifications
 * from there) and allowed location and notifications. Until then the sign-in
 * form is not shown. Everyone else sees the form at once.
 *
 * `iosBrowser` is the server's first guess from the user agent, so an
 * iPhone never sees the form flash; the phone itself has the last word
 * (an iPad can call itself a Mac).
 */
export function IphoneReadyGate({
  iosBrowser,
  children,
}: {
  iosBrowser: boolean;
  children: ReactNode;
}) {
  const [applies, setApplies] = useState(iosBrowser);
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [browser, setBrowser] = useState<string>("safari");
  const [location, setLocation] = useState<Allowed>("no");
  const [notifications, setNotifications] = useState<Allowed>("no");

  useEffect(() => {
    const platform = detectPlatform();
    const ios = platform.os === "ios" && !isNativeApp();
    setApplies(ios);
    if (!ios) return;
    setInstalled(platform.installed);
    setBrowser(platform.browser);
    if (typeof Notification !== "undefined") {
      setNotifications(
        Notification.permission === "granted"
          ? "yes"
          : Notification.permission === "denied"
            ? "denied"
            : "no",
      );
    }
    navigator.permissions
      ?.query({ name: "geolocation" as PermissionName })
      .then((p) =>
        setLocation(
          p.state === "granted"
            ? "yes"
            : p.state === "denied"
              ? "denied"
              : "no",
        ),
      )
      .catch(() => {});
  }, []);

  const askLocation = useCallback(() => {
    if (!("geolocation" in navigator)) return setLocation("denied");
    setLocation("asking");
    navigator.geolocation.getCurrentPosition(
      () => setLocation("yes"),
      (error) =>
        setLocation(error.code === error.PERMISSION_DENIED ? "denied" : "yes"),
      { enableHighAccuracy: false, timeout: 20_000, maximumAge: 300_000 },
    );
  }, []);

  const askNotifications = useCallback(async () => {
    if (typeof Notification === "undefined") return setNotifications("denied");
    setNotifications("asking");
    try {
      const result = await Notification.requestPermission();
      setNotifications(
        result === "granted" ? "yes" : result === "denied" ? "denied" : "no",
      );
    } catch {
      setNotifications("no");
    }
  }, []);

  if (!applies) return <>{children}</>;
  if (installed === null) return <div className="h-64" aria-busy="true" />;
  if (installed && location === "yes" && notifications === "yes")
    return <>{children}</>;

  if (!installed) {
    return (
      <div className="space-y-4 rounded-2xl border border-brand/40 bg-card p-4 text-sm shadow-soft">
        <p className="font-bold">First, add Xtend to your Home Screen</p>
        <p className="text-muted-foreground">
          On iPhone, Xtend works from its Home Screen icon. Do this once, then
          sign in there.
        </p>
        <ol className="space-y-3">
          {browser !== "safari" && (
            <Step n={1}>
              Open this page in <b>Safari</b> (copy www.withxtend.com into
              Safari).
            </Step>
          )}
          <Step n={browser !== "safari" ? 2 : 1}>
            Tap{" "}
            <Share className="inline h-4 w-4 align-[-2px]" aria-label="Share" />{" "}
            <b>Share</b> at the bottom of the screen.
          </Step>
          <Step n={browser !== "safari" ? 3 : 2}>
            Scroll down and tap{" "}
            <SquarePlus className="inline h-4 w-4 align-[-2px]" aria-hidden />{" "}
            <b>Add to Home Screen</b>, then <b>Add</b>.
          </Step>
          <Step n={browser !== "safari" ? 4 : 3}>
            Close Safari and open <b>Xtend</b> from the new icon on your Home
            Screen.
          </Step>
        </ol>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-brand/40 bg-card p-4 text-sm shadow-soft">
      <p className="font-bold">Before you sign in</p>
      <p className="text-muted-foreground">
        Xtend needs your location to clock you in at your store, and
        notifications for your shift reminders. Allow both to continue.
      </p>
      <Permission
        icon={<MapPin className="h-5 w-5" />}
        label="Location"
        state={location}
        onAsk={askLocation}
        blockedHelp="Location is blocked. Open Settings, then Privacy & Security, then Location Services, and turn it on. Then find Safari Websites, choose While Using the App, and come back here."
      />
      <Permission
        icon={<BellRing className="h-5 w-5" />}
        label="Notifications"
        state={notifications}
        onAsk={() => void askNotifications()}
        blockedHelp="Notifications are blocked. Open Settings, then Notifications, then Xtend, and turn on Allow Notifications. Then come back here."
      />
    </div>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3 leading-snug">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold tabular-nums">
        {n}
      </span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}

function Permission({
  icon,
  label,
  state,
  onAsk,
  blockedHelp,
}: {
  icon: ReactNode;
  label: string;
  state: Allowed;
  onAsk: () => void;
  blockedHelp: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <span className="icon-tile">{icon}</span>
        <span className="flex-1 font-semibold">{label}</span>
        {state === "yes" ? (
          <span className="flex items-center gap-1 font-semibold text-success">
            <Check className="h-4 w-4" /> Allowed
          </span>
        ) : (
          <Button
            type="button"
            size="sm"
            disabled={state === "asking"}
            onClick={onAsk}
          >
            {state === "asking" && <Loader2 className="h-4 w-4 animate-spin" />}
            {state === "denied" ? "Try again" : "Allow"}
          </Button>
        )}
      </div>
      {state === "denied" && (
        <p className="rounded-xl bg-muted p-3 text-muted-foreground">
          {blockedHelp}
        </p>
      )}
    </div>
  );
}
