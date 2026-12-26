import { Search, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { PaymentRow } from '../utils/paymentRows'
import { formatCurrencyInr, formatDate } from '../utils/weddingFormat'
import { PaymentCard } from './Cards'

export function PaymentTotals({ rows }: { rows: PaymentRow[] }) {
  const planned = rows.reduce((sum, row) => sum + row.totalAmount, 0)
  const paid = rows.reduce((sum, row) => sum + Math.min(row.paidAmount, row.totalAmount), 0)
  const outstanding = Math.max(0, planned - paid)
  const cards = [
    { label: 'Planned', value: planned, tone: 'text-charcoal' },
    { label: 'Paid', value: paid, tone: 'text-sage' },
    { label: 'Outstanding', value: outstanding, tone: 'text-blush-deep' },
  ]
  return (
    <div className="grid grid-cols-3 gap-2">
      {cards.map((card) => (
        <article key={card.label} className="rounded-2xl border border-brass-line bg-silk p-2.5 shadow-soft">
          <p className="text-[11px] text-muted-taupe">{card.label}</p>
          <p className={`truncate text-sm font-bold tabular-nums ${card.tone}`}>{formatCurrencyInr(card.value)}</p>
        </article>
      ))}
    </div>
  )
}

function matchesQuery(row: PaymentRow, query: string, eventName?: string) {
  const amounts = `${row.totalAmount} ${row.paidAmount} ${formatCurrencyInr(row.totalAmount)}`
  const haystack = [row.title, row.category, row.source === 'vendor' ? 'vendor contract' : '', eventName ?? '', amounts]
    .join(' ')
    .toLowerCase()
  return query.split(/\s+/).every((word) => haystack.includes(word))
}

const FIRST_PAGE = 5
const PAGE_STEP = 10

interface PaymentListProps {
  rows: PaymentRow[]
  eventNameById?: Map<string, string>
  // Event pages already show the event, so its name is left out of each card.
  showEventName?: boolean
  onOpen: (row: PaymentRow) => void
  onMarkPaid: (row: PaymentRow) => void
  // Rendered next to the "N payments" count (e.g. "+ Add payment").
  headerAction?: ReactNode
  emptySearchHint?: string
}

// Search box + the most recent payments, with "Show more" for older ones.
export function PaymentList({
  rows,
  eventNameById,
  showEventName = true,
  onOpen,
  onMarkPaid,
  headerAction,
  emptySearchHint = 'payments',
}: PaymentListProps) {
  const [query, setQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(FIRST_PAGE)
  const normalizedQuery = query.trim().toLowerCase()
  const matches = normalizedQuery
    ? rows.filter((row) => matchesQuery(row, normalizedQuery, row.eventId ? eventNameById?.get(row.eventId) : undefined))
    : rows
  // While searching, show every match; otherwise page through the most recent ones.
  const visibleRows = normalizedQuery ? matches : matches.slice(0, visibleCount)
  const hiddenCount = matches.length - visibleRows.length

  function updateQuery(next: string) {
    setQuery(next)
    setVisibleCount(FIRST_PAGE)
  }

  return (
    <div className="space-y-2">
      {rows.length > 0 ? (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-taupe" />
          <input
            type="search"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Search payments"
            aria-label="Search payments"
            enterKeyHint="search"
            className="bg-silk py-2 pl-9 pr-10 text-sm"
          />
          {query ? (
            <button
              type="button"
              onClick={() => updateQuery('')}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-taupe"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      ) : null}

      {rows.length > 0 || headerAction ? (
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs text-muted-taupe">
            {normalizedQuery
              ? `${matches.length} match${matches.length === 1 ? '' : 'es'}`
              : rows.length > visibleRows.length
                ? `Latest ${visibleRows.length} of ${rows.length}`
                : `${rows.length} payment${rows.length === 1 ? '' : 's'}`}
          </span>
          {headerAction}
        </div>
      ) : null}

      {visibleRows.map((row) => {
        const eventName = showEventName && row.eventId ? eventNameById?.get(row.eventId) : undefined
        const subtitle = [row.source === 'vendor' ? 'Vendor contract' : row.category, row.dueDate ? formatDate(row.dueDate) : '', eventName ?? '']
          .filter(Boolean)
          .join(' · ')
        return (
          <PaymentCard
            key={row.key}
            title={row.title}
            subtitle={subtitle}
            totalAmount={row.totalAmount}
            paidAmount={row.paidAmount}
            onOpen={() => onOpen(row)}
            onMarkPaid={() => onMarkPaid(row)}
          />
        )
      })}

      {normalizedQuery && matches.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-taupe">
          No {emptySearchHint} match “{query.trim()}”.
        </p>
      ) : null}

      {hiddenCount > 0 ? (
        <button
          type="button"
          onClick={() => setVisibleCount((count) => count + PAGE_STEP)}
          className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-brass-line bg-silk text-sm font-semibold text-charcoal active:bg-ivory"
        >
          Show more ({hiddenCount} older)
        </button>
      ) : null}
    </div>
  )
}
