"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Smartphone } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/**
 * Requires the phone app for every active merchandiser and marketer, or lets
 * them use a browser again, in one go (migration 0084). One person at a time
 * is the button on their own row. Admins only. Below it, the two switches
 * that let app-only staff on an iPhone or an Android phone keep the browser
 * (0137); null before that migration is run.
 */
export function AppOnlyBulk({
  browserOk,
}: {
  browserOk: { ios: boolean; android: boolean } | null;
}) {
  const router = useRouter();
  const [phones, setPhones] = useState(
    browserOk ?? { ios: false, android: false },
  );
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneMessage, setPhoneMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  async function savePhone(platform: "ios" | "android", on: boolean) {
    setPhoneBusy(true);
    setPhoneMessage(null);
    try {
      const res = await fetch("/api/admin/app-only/browser", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, on }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok)
        throw new Error(json.error ?? "That did not save. Try again.");
      setPhones((p) => ({ ...p, [platform]: on }));
      const phone = platform === "ios" ? "iPhone" : "Android";
      setPhoneMessage({
        ok: true,
        text: on
          ? `App-only staff on ${phone} can now use Xtend in the browser.`
          : `App-only staff on ${phone} must use the app again.`,
      });
      router.refresh();
    } catch (e) {
      setPhoneMessage({
        ok: false,
        text: e instanceof Error ? e.message : "That did not save. Try again.",
      });
    } finally {
      setPhoneBusy(false);
    }
  }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function apply(value: boolean) {
    if (
      value &&
      !confirm(
        "Make every merchandiser and marketer use the Xtend app only? They can no longer sign in or use Xtend in a browser, and are told to download the app. Office accounts are not affected.",
      )
    )
      return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/app-only", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value, role: "all" }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        changed?: number;
        error?: string;
      };
      if (!res.ok)
        throw new Error(json.error ?? "That did not save. Try again.");
      const n = json.changed ?? 0;
      setMessage(
        value
          ? `${n} ${n === 1 ? "person now uses" : "people now use"} the app only.`
          : `${n} ${n === 1 ? "person can" : "people can"} use a browser again.`,
      );
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "That did not save. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => void apply(true)}
        >
          <Smartphone className="h-4 w-4" />
          Require the app for all field staff
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => void apply(false)}
        >
          Allow the web again
        </Button>
        {message && (
          <span className="text-xs text-muted-foreground">{message}</span>
        )}
        {error && <Alert variant="destructive">{error}</Alert>}
      </div>
      {browserOk === null ? (
        <p className="text-xs text-muted-foreground">
          Run migration 0137 in Supabase to choose which phones may still use
          the browser.
        </p>
      ) : (
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          <span className="w-full text-xs text-muted-foreground">
            App-only staff may still use the browser on:
          </span>
          {(["ios", "android"] as const).map((platform) => (
            <label
              key={platform}
              className="flex min-h-11 items-center gap-3 text-sm font-semibold text-foreground"
            >
              <input
                type="checkbox"
                className="h-5 w-5 accent-[hsl(var(--brand))]"
                checked={phones[platform]}
                disabled={phoneBusy}
                onChange={(e) => void savePhone(platform, e.target.checked)}
              />
              {platform === "ios" ? "iPhone" : "Android"}
            </label>
          ))}
        </div>
      )}
      {phoneMessage && (
        <Alert variant={phoneMessage.ok ? "success" : "destructive"}>
          {phoneMessage.text}
        </Alert>
      )}
    </div>
  );
}
