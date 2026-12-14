'use client'

/**
 * A download link that uses what is in the filter form right now, not only
 * what was last shown: someone who picks new dates and goes straight to
 * Export gets those dates without pressing Show first. Only the fields the
 * export understands are taken from the form (`fields`).
 */
export function ExportLink({
  href,
  fields,
  className,
  children,
}: {
  href: string
  fields: string[]
  className?: string
  children: React.ReactNode
}) {
  function onClick(event: React.MouseEvent<HTMLAnchorElement>) {
    const form = event.currentTarget.closest('form')
    if (!form) return
    const url = new URL(href, window.location.origin)
    const data = new FormData(form)
    for (const key of fields) {
      const value = data.get(key)
      if (typeof value !== 'string') continue
      if (value === '' || value === 'all') url.searchParams.delete(key)
      else url.searchParams.set(key, value)
    }
    event.preventDefault()
    window.location.href = url.pathname + url.search
  }
  return (
    <a href={href} onClick={onClick} className={className}>
      {children}
    </a>
  )
}
