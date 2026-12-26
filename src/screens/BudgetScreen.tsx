import { Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { PaymentCard } from '../components/Cards'
import { PaymentList, PaymentTotals } from '../components/PaymentList'
import { DetailHeader, EmptyStateCard, FieldLabel, PageHeader } from '../components/ScreenChrome'
import { useWedding } from '../context/useWedding'
import { useBackLayer } from '../hooks/useBackLayer'
import type { OpenItem } from '../navigation'
import { EXPENSE_CATEGORIES, type ExpenseCategory, type ExpenseItem } from '../types/wedding'
import { buildPaymentRows, type PaymentRow } from '../utils/paymentRows'
import { formatDate, resolvePaidAmount, todayString } from '../utils/weddingFormat'

type CategoryFilter = ExpenseCategory | 'All' | 'Vendors'
const filters: CategoryFilter[] = ['All', ...EXPENSE_CATEGORIES, 'Vendors']

interface PaymentFormState {
  title: string
  category: ExpenseCategory
  dueDate: string
  totalAmount: string
  paidAmount: string
  eventId: string
}

function emptyForm(): PaymentFormState {
  return { title: '', category: 'Others', dueDate: todayString(), totalAmount: '', paidAmount: '', eventId: '' }
}

function formFromExpense(expense: ExpenseItem): PaymentFormState {
  return {
    title: expense.title,
    category: EXPENSE_CATEGORIES.includes(expense.category) ? expense.category : 'Others',
    dueDate: expense.dueDate,
    totalAmount: String(expense.totalAmount),
    paidAmount: String(expense.paidAmount),
    eventId: expense.eventId ?? '',
  }
}

interface BudgetScreenProps {
  onQuickActionVisibilityChange?: (visible: boolean) => void
  initialItemId?: string
  onOpenItem?: OpenItem
  onItemClosed?: () => void
}

export function BudgetScreen({ onQuickActionVisibilityChange, initialItemId, onOpenItem, onItemClosed }: BudgetScreenProps) {
  const { data, addExpense, updateExpense, removeExpense, markExpensePaid, markVendorPaid } = useWedding()
  const initialExpense = initialItemId ? data.expenses.find((expense) => expense.id === initialItemId) : undefined

  const [filter, setFilter] = useState<CategoryFilter>('All')
  const [view, setView] = useState<'list' | 'add' | 'edit'>(initialExpense ? 'edit' : 'list')
  const [selectedId, setSelectedId] = useState(initialExpense?.id ?? '')
  const [form, setForm] = useState<PaymentFormState>(() => (initialExpense ? formFromExpense(initialExpense) : emptyForm()))
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  useBackLayer(view !== 'list', () => backToList())

  const eventNameById = useMemo(
    () => new Map(data.guests.events.map((event) => [event.id, event.name])),
    [data.guests.events],
  )

  const rows = useMemo(() => buildPaymentRows(data.expenses, data.vendors), [data.expenses, data.vendors])
  const filteredRows = filter === 'All' ? rows : rows.filter((row) => row.category === filter)
  const selectedExpense = data.expenses.find((expense) => expense.id === selectedId) ?? null

  useEffect(() => {
    if (!onQuickActionVisibilityChange) return
    onQuickActionVisibilityChange(view === 'list')
    return () => onQuickActionVisibilityChange(true)
  }, [onQuickActionVisibilityChange, view])

  function openAdd() {
    setForm(emptyForm())
    setError('')
    setView('add')
  }

  function openEdit(expense: ExpenseItem) {
    setSelectedId(expense.id)
    setForm(formFromExpense(expense))
    setError('')
    setView('edit')
  }

  function openRow(row: PaymentRow) {
    if (row.source === 'vendor') {
      onOpenItem?.('vendors', row.id, { tab: 'payments' })
      return
    }
    const expense = data.expenses.find((entry) => entry.id === row.id)
    if (expense) openEdit(expense)
  }

  function backToList() {
    setError('')
    setConfirmDelete(false)
    setView('list')
    onItemClosed?.()
  }

  function readForm() {
    const title = form.title.trim()
    const totalAmount = Number(form.totalAmount)
    const paidAmount = resolvePaidAmount(form.paidAmount, totalAmount)
    if (!title) return { error: 'Please add a payment title.' }
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) return { error: 'Total amount must be greater than ₹0.' }
    if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > totalAmount) {
      return { error: 'Paid amount must be between ₹0 and the total.' }
    }
    if (!form.dueDate) return { error: 'Please choose a due date.' }
    return { title, totalAmount, paidAmount }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = readForm()
    if ('error' in parsed) {
      setError(parsed.error ?? '')
      return
    }
    if (view === 'add') {
      addExpense(
        {
          title: parsed.title,
          vendorName: '',
          category: form.category,
          totalAmount: parsed.totalAmount,
          paidAmount: parsed.paidAmount,
          dueDate: form.dueDate,
        },
        form.eventId || undefined,
      )
    } else if (selectedExpense) {
      updateExpense(selectedExpense.id, {
        title: parsed.title,
        category: form.category,
        totalAmount: parsed.totalAmount,
        paidAmount: parsed.paidAmount,
        dueDate: form.dueDate,
        eventId: form.eventId || undefined,
      })
    }
    backToList()
  }

  if (view === 'add' || (view === 'edit' && selectedExpense)) {
    const isEdit = view === 'edit' && selectedExpense
    const total = Number(form.totalAmount) || 0
    const isSettled = isEdit && selectedExpense.paidAmount >= selectedExpense.totalAmount

    return (
      <section className="screen-animate space-y-3 pb-4">
        <DetailHeader
          backLabel="Payments"
          onBack={backToList}
          title={isEdit ? selectedExpense.title : 'New payment'}
          subtitle={
            isEdit
              ? `${selectedExpense.category} · due ${formatDate(selectedExpense.dueDate)}`
              : 'Leave "paid" blank if it is already fully paid.'
          }
          action={
            isEdit ? (
              <button
                type="button"
                onClick={() => {
                  if (!confirmDelete) {
                    setConfirmDelete(true)
                    return
                  }
                  removeExpense(selectedExpense.id)
                  backToList()
                }}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-sm font-semibold text-blush-deep active:bg-blush-soft"
              >
                <Trash2 className="h-4 w-4" />
                {confirmDelete ? 'Tap again to delete' : 'Delete'}
              </button>
            ) : null
          }
        />

        {isEdit ? (
          <PaymentCard
            title="Settlement"
            subtitle={selectedExpense.eventId ? eventNameById.get(selectedExpense.eventId) ?? '' : 'Not linked to an event'}
            totalAmount={selectedExpense.totalAmount}
            paidAmount={selectedExpense.paidAmount}
          />
        ) : null}

        {isEdit && !isSettled ? (
          <button
            type="button"
            onClick={() => {
              markExpensePaid(selectedExpense.id)
              setForm((current) => ({ ...current, paidAmount: String(selectedExpense.totalAmount) }))
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-sage/30 bg-sage-light py-2.5 text-sm font-semibold text-sage"
          >
            Mark as fully paid
          </button>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-brass-line bg-silk p-3.5 shadow-soft">
          <div>
            <FieldLabel>Title *</FieldLabel>
            <input
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="e.g. Kalyana Mandapam advance"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <FieldLabel>Category</FieldLabel>
              <select
                value={form.category}
                onChange={(event) => setForm((current) => ({ ...current, category: event.target.value as ExpenseCategory }))}
              >
                {EXPENSE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>Due date</FieldLabel>
              <input
                type="date"
                value={form.dueDate}
                onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value }))}
                className="tabular-nums"
              />
            </div>
            <div>
              <FieldLabel>Total (₹) *</FieldLabel>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={form.totalAmount}
                onChange={(event) => setForm((current) => ({ ...current, totalAmount: event.target.value }))}
                placeholder="100000"
                className="tabular-nums"
              />
            </div>
            <div>
              <FieldLabel>Paid (₹)</FieldLabel>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={form.paidAmount}
                onChange={(event) => setForm((current) => ({ ...current, paidAmount: event.target.value }))}
                placeholder={total > 0 ? `${total} (fully paid)` : 'Blank = fully paid'}
                className="tabular-nums"
              />
            </div>
          </div>
          <div>
            <FieldLabel>Event</FieldLabel>
            <select value={form.eventId} onChange={(event) => setForm((current) => ({ ...current, eventId: event.target.value }))}>
              <option value="">Not linked</option>
              {data.guests.events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
          </div>
          {error ? <p className="rounded-xl bg-blush-soft px-3 py-2 text-xs text-blush-deep">{error}</p> : null}
          <button type="submit" className="w-full rounded-2xl bg-charcoal py-3 text-sm font-semibold text-ivory">
            {isEdit ? 'Save changes' : 'Save payment'}
          </button>
        </form>
      </section>
    )
  }

  return (
    <section className="screen-animate space-y-3">
      <PageHeader title="Payments" rightMeta={`${rows.length} entries`} />

      <PaymentTotals rows={rows} />

      <div className="no-scrollbar -mx-0.5 flex items-center gap-1.5 overflow-x-auto px-0.5">
        {filters.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setFilter(category)}
            className={`min-h-[36px] whitespace-nowrap rounded-full px-3.5 text-xs font-semibold ${
              filter === category ? 'bg-charcoal text-ivory' : 'border border-brass-line bg-silk text-muted-taupe hover:text-charcoal'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyStateCard
          title="Track wedding expenses"
          subtitle="Mandapam advances, silk attire, catering and vendor contracts — all in one place."
        />
      ) : filteredRows.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-taupe">No payments in {filter}.</p>
      ) : (
        <PaymentList
          key={filter}
          rows={filteredRows}
          eventNameById={eventNameById}
          emptySearchHint={filter === 'All' ? 'payments' : `${filter} payments`}
          headerAction={
            <button type="button" onClick={openAdd} className="-my-2 min-h-[40px] px-1 text-xs font-semibold text-blush-deep">
              + Add payment
            </button>
          }
          onOpen={openRow}
          onMarkPaid={(row) => (row.source === 'vendor' ? markVendorPaid(row.id) : markExpensePaid(row.id))}
        />
      )}
    </section>
  )
}
