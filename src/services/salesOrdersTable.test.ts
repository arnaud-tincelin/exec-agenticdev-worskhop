import { describe, expect, it } from 'vitest'
import { selectTableOrders, type TableOrder } from './salesOrdersTable'

const order = (id: string, date: string, salesCents: number, title = 'Album retenu', artist = 'Artiste', customerId = 'client'): TableOrder => ({
  id, date, salesCents, customerId, locationName: 'Boutique', channel: 'store', units: 1,
  lines: [{ product: { id: title, title, artist }, quantity: 1, unitPriceCents: salesCents }]
})

describe('sales orders table', () => {
  it('searches IDs, customers, retained titles and artists without case sensitivity before paginating', () => {
    const rows = Array.from({ length: 28 }, (_, i) =>
      order(`ORD-${String(i).padStart(2, '0')}`, '2025-01-01', 100, i >= 25 ? 'Été Bleu' : 'Hiver', i === 27 ? 'LUNA' : 'Autre', i === 26 ? 'CLIENT-42' : 'client'))
    expect(selectTableOrders(rows, ' éTÉ ', 'date', 'desc', 1).rows.map(row => row.id)).toEqual(['ORD-25', 'ORD-26', 'ORD-27'])
    expect(selectTableOrders(rows, 'luna', 'date', 'desc', 1).rows.map(row => row.id)).toEqual(['ORD-27'])
    expect(selectTableOrders(rows, 'client-42', 'date', 'desc', 1).rows.map(row => row.id)).toEqual(['ORD-26'])
    expect(selectTableOrders(rows, 'ord-27', 'date', 'desc', 1).rows.map(row => row.id)).toEqual(['ORD-27'])
    expect(selectTableOrders(rows, 'ÉTÉ', 'date', 'desc', 1).total).toBe(3)
  })

  it('sorts monetary amounts numerically and dates chronologically with ID ties', () => {
    const rows = [
      order('B', '2024-12-31', 900),
      order('C', '2025-01-02', 1000),
      order('A', '2025-01-02', 1000),
      order('D', '2025-01-01', 100)
    ]
    expect(selectTableOrders(rows, '', 'amount', 'asc', 1).rows.map(row => row.id)).toEqual(['D', 'B', 'A', 'C'])
    expect(selectTableOrders(rows, '', 'amount', 'desc', 1).rows.map(row => row.id)).toEqual(['A', 'C', 'B', 'D'])
    expect(selectTableOrders(rows, '', 'date', 'desc', 1).rows.map(row => row.id)).toEqual(['A', 'C', 'D', 'B'])
    expect(selectTableOrders(rows, '', 'date', 'asc', 1).rows.map(row => row.id)).toEqual(['B', 'D', 'A', 'C'])
  })

  it('does not match an album excluded from the supplied retained lines', () => {
    const rows = [order('ONE', '2025-01-01', 500, 'Retenu', 'Artiste')]
    expect(selectTableOrders(rows, 'Autre album', 'date', 'desc', 1)).toMatchObject({
      rows: [], total: 0, page: 1, pageCount: 1
    })
  })

  it('paginates 25 rows and clamps both empty and out-of-range pages', () => {
    const rows = Array.from({ length: 51 }, (_, i) => order(`ID-${String(i).padStart(2, '0')}`, '2025-01-01', 100))
    const second = selectTableOrders(rows, '', 'date', 'desc', 2)
    expect(second).toMatchObject({ total: 51, page: 2, pageCount: 3 })
    expect(second.rows).toHaveLength(25)
    expect(second.rows[0].id).toBe('ID-25')
    expect(selectTableOrders(rows, '', 'date', 'desc', 99).rows.map(row => row.id)).toEqual(['ID-50'])
    expect(selectTableOrders(rows, '', 'date', 'desc', 0).page).toBe(1)
    expect(selectTableOrders([], '', 'date', 'desc', 9)).toMatchObject({
      rows: [], total: 0, page: 1, pageCount: 1
    })
  })
})
