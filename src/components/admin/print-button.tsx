'use client'

import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Opens the phone's or computer's print box: Save as PDF from there. */
export function PrintButton({ label = 'Print or save as PDF' }: { label?: string }) {
  return (
    <Button type="button" variant="outline" className="h-11 print:hidden" onClick={() => window.print()}>
      <Printer className="h-4 w-4" />
      {label}
    </Button>
  )
}
