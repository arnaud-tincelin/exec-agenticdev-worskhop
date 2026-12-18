import type { OrderLine, SalesChannel } from '../types/sales'

export interface TableOrder {
  id: string
  date: string
  customerId: string
  locationName: string
  channel: SalesChannel
  lines: OrderLine[]
  salesCents: number
  units: number
}

export type OrderSort = 'date' | 'amount'
export type SortDirection = 'asc' | 'desc'

export const ORDERS_PAGE_SIZE = 25

export function selectTableOrders(
  rows: TableOrder[],
  query: string,
  sort: OrderSort,
  direction: SortDirection,
  page: number
): { rows: TableOrder[]; total: number; page: number; pageCount: number } {
  const search = query.trim().toLocaleLowerCase('fr')
  const matching = rows.filter(order => !search || [
    order.id,
    order.customerId,
    ...order.lines.flatMap(line => [line.product.title, line.product.artist])
  ].some(value => value.toLocaleLowerCase('fr').includes(search)))

  const sorted = [...matching].sort((a, b) => {
    const comparison = sort === 'date'
      ? a.date.localeCompare(b.date)
      : a.salesCents - b.salesCents
    return (direction === 'asc' ? comparison : -comparison) || a.id.localeCompare(b.id)
  })
  const pageCount = Math.max(1, Math.ceil(sorted.length / ORDERS_PAGE_SIZE))
  const currentPage = Number.isFinite(page) ? Math.min(pageCount, Math.max(1, Math.trunc(page))) : 1
  return {
    rows: sorted.slice((currentPage - 1) * ORDERS_PAGE_SIZE, currentPage * ORDERS_PAGE_SIZE),
    total: sorted.length,
    page: currentPage,
    pageCount
  }
}
