'use client'

import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { openBatterySettings } from '@/lib/native'
import type { LocationDiagnosis } from '@/lib/location-diagnosis'
import { cn } from '@/lib/utils'

/**
 * "Why is my location slow?" (lib/location-diagnosis.ts): the most likely
 * reason first, then each thing checked with a tick or a cross, and the
 * steps to fix whatever is wrong. It updates by itself as things change.
 */
export function LocationDiagnosisCard({
  diagnosis,
  onRetry,
  compact = false,
}: {
  diagnosis: LocationDiagnosis
  onRetry?: () => void
  /** Smaller, for under the camera. */
  compact?: boolean
}) {
  const wrong = diagnosis.checks.filter((c) => c.state === 'problem' || c.state === 'warning')
  return (
    <div className={cn('space-y-3 rounded-2xl border border-warning/30 bg-warning/5 p-3 text-left', compact && 'text-xs')}>
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <div>
          <p className="text-sm font-bold">{diagnosis.headline}</p>
          <p className="text-xs text-muted-foreground">Here is what Xtend checked on your phone, and what to do.</p>
        </div>
      </div>

      <ul className="space-y-1.5">
        {diagnosis.checks.map((c) => (
          <li key={c.id} className="flex items-start gap-2 text-sm">
            {c.state === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            ) : c.state === 'problem' ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            ) : c.state === 'warning' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            ) : (
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
            )}
            <span className={cn(c.state === 'problem' && 'font-semibold')}>{c.label}</span>
          </li>
        ))}
      </ul>

      {wrong.map((c) => (
        <div key={c.id} className="space-y-1.5 rounded-xl bg-card p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">To fix: {c.label}</p>
          <ol className="space-y-1">
            {c.fix.map((step, i) => (
              <li key={step} className="flex gap-2 text-sm">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[0.6875rem] font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          {c.id === 'battery' && (
            <Button size="sm" variant="outline" onClick={() => void openBatterySettings()}>
              Open battery settings
            </Button>
          )}
        </div>
      ))}

      {onRetry && (
        <Button size="sm" variant="outline" className="w-full" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" /> Try again
        </Button>
      )}
    </div>
  )
}
