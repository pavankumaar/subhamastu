import type { ExpenseCategory, ExpenseItem, VendorItem } from '../types/wedding'

// One row per payment card: an expense, or a vendor contract shown alongside them.
export interface PaymentRow {
  key: string
  source: 'expense' | 'vendor'
  id: string
  title: string
  category: ExpenseCategory | 'Vendors'
  dueDate?: string
  eventId?: string
  totalAmount: number
  paidAmount: number
}

// Most recently added first: expenses and vendors are both stored newest-first.
export function buildPaymentRows(expenses: ExpenseItem[], vendors: VendorItem[]): PaymentRow[] {
  const expenseRows: PaymentRow[] = expenses.map((expense) => ({
    key: `expense-${expense.id}`,
    source: 'expense',
    id: expense.id,
    title: expense.title,
    category: expense.category,
    dueDate: expense.dueDate,
    eventId: expense.eventId,
    totalAmount: expense.totalAmount,
    paidAmount: expense.paidAmount,
  }))
  const vendorRows: PaymentRow[] = vendors
    .filter((vendor) => vendor.totalContract > 0)
    .map((vendor) => ({
      key: `vendor-${vendor.id}`,
      source: 'vendor',
      id: vendor.id,
      title: vendor.name,
      category: 'Vendors',
      eventId: vendor.eventId,
      totalAmount: vendor.totalContract,
      paidAmount: vendor.paidAmount,
    }))
  return [...expenseRows, ...vendorRows]
}
