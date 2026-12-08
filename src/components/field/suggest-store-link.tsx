import Link from 'next/link'
import { PlusCircle } from 'lucide-react'

/**
 * "Add or suggest a store", beside every place a store is picked: the store
 * is not on the list, so send its Google Maps link, name and address to the
 * office (the Add a store page). That page says so itself when the office has
 * it switched off.
 */
export function SuggestStoreLink({ className = '' }: { className?: string }) {
  return (
    <Link
      href="/field/store-request"
      className={`flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-dashed border-brand/40 px-3 text-sm font-semibold text-brand transition-colors hover:bg-tint ${className}`}
    >
      <PlusCircle className="h-4 w-4" />
      Store not on the list? Add or suggest a store
    </Link>
  )
}
