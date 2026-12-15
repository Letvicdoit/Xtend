"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocateFixed, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { formatLagos } from "@/lib/utils";
import { requireFix } from "@/lib/geo";

export interface StoreRequestRow {
  id: string;
  name: string;
  address: string;
  status: "pending" | "approved" | "rejected";
  decision_note: string | null;
  created_at: string;
}

const BADGE = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
} as const;
const WORDS = {
  pending: "Waiting",
  approved: "Approved",
  rejected: "Not added",
} as const;

/** Suggest a store: its Google Maps link, name and address. The office approves it. */
export function StoreRequestForm() {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // Google Maps vouched for the store before it was sent.
  const [checked, setChecked] = useState(false);
  // Approved at once (the office lets stores approve themselves).
  const [approved, setApproved] = useState(false);
  // Set by "I am at the store": the phone's position, used instead of a link.
  const [here, setHere] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);

  async function useMyLocation() {
    setError(null);
    setSent(false);
    setLocating(true);
    try {
      const fix = await requireFix();
      setHere({
        lat: fix.lat,
        lng: fix.lng,
        accuracy: Math.round(fix.accuracy_m),
      });
      setLink("");
      // Name the spot (Google first when set up) and fill the form; the
      // person can still correct the name or address before sending.
      const res = await fetch(
        `/api/geocode?lat=${fix.lat}&lng=${fix.lng}`,
      ).catch(() => null);
      if (res?.ok) {
        const place = (await res.json()) as {
          name?: string | null;
          address?: string | null;
          label?: string | null;
        };
        if (place.name) setName((n) => n || place.name!);
        const where = place.address ?? place.label;
        if (where) setAddress((a) => a || where);
      }
    } catch {
      setError(
        "Could not read your location. Turn location on, stand outside the store and try again.",
      );
    } finally {
      setLocating(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSent(false);
    setBusy(true);
    try {
      const res = await fetch("/api/store-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          here
            ? { lat: here.lat, lng: here.lng, name, address }
            : { link, name, address },
        ),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; checked_by_google?: boolean; approved?: boolean };
      if (!res.ok) {
        setError(body.error ?? "It could not be sent. Try again.");
        return;
      }
      setSent(true);
      setChecked(body.checked_by_google === true);
      setApproved(body.approved === true);
      setLink("");
      setName("");
      setAddress("");
      setHere(null);
      router.refresh();
    } catch {
      setError("No network. Try again when you have signal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="surface space-y-4 p-4">
      <div className="space-y-2">
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full"
          onClick={useMyLocation}
          disabled={locating}
        >
          <LocateFixed className="h-4 w-4" />
          {locating
            ? "Getting your location…"
            : here
              ? "Read my location again"
              : "I am at the store"}
        </Button>
        {here ? (
          <p className="text-sm text-muted-foreground">
            Your location is picked (within {here.accuracy} m). Check the name
            and address, then send.{" "}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => setHere(null)}
            >
              Use a link instead
            </button>
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Standing at the store? Tap this to fill the form for you.
          </p>
        )}
      </div>
      {!here && (
        <div className="space-y-1.5">
          <Label htmlFor="sr-link" className="field-label">
            Google Maps link
          </Label>
          <Input
            id="sr-link"
            inputMode="url"
            autoComplete="off"
            placeholder="https://maps.app.goo.gl/…"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            required={!here}
          />
          <p className="text-xs text-muted-foreground">
            In Google Maps open the store, press Share, then Copy link.
          </p>
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="sr-name" className="field-label">
          Store name
        </Label>
        <Input
          id="sr-name"
          maxLength={160}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Justrite Ogba"
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sr-address" className="field-label">
          Address
        </Label>
        <Input
          id="sr-address"
          maxLength={400}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="124 Oba Akran Ave, Ogba, Lagos"
          required
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Xtend checks the store on Google Maps before it is sent. The name and address must be the ones Google Maps shows.
      </p>
      {error && <Alert variant="destructive">{error}</Alert>}
      {sent && (
        <Alert variant="success">
          {approved
            ? "Approved. The store is now on Xtend and in your stores."
            : <>{checked ? "Google Maps confirmed this store. " : ""}Sent. You will get a message when the office answers.</>}
        </Alert>
      )}
      <Button type="submit" className="h-12 w-full" disabled={busy}>
        <Send className="h-4 w-4" />
        {busy ? "Sending…" : "Send to the office"}
      </Button>
    </form>
  );
}

export function StoreRequestList({ rows }: { rows: StoreRequestRow[] }) {
  if (rows.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        You have not suggested a store yet.
      </p>
    );
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className="surface space-y-1 p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 font-semibold">{r.name}</p>
            <Badge variant={BADGE[r.status]}>{WORDS[r.status]}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{r.address}</p>
          {r.decision_note && <p className="text-sm">{r.decision_note}</p>}
          <p className="text-xs text-muted-foreground">
            Sent {formatLagos(r.created_at)}
          </p>
        </li>
      ))}
    </ul>
  );
}
