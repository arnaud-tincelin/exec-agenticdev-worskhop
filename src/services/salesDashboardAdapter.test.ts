import { describe, expect, it } from 'vitest'
import { createDemoSales } from '../data/sales'
import { calculateKpis, createDefaultFilters, createPreviousYearFilters, selectOrders } from './salesAnalytics'
import { adaptSelectedOrders, presentKpis } from './salesDashboardAdapter'

describe('dashboard selection adapters', () => {
  const dataset = createDemoSales()

  it('presents the 2025 and comparable 2024 totals and reconciles the table', () => {
    const filters = createDefaultFilters()
    const selected = selectOrders(dataset, filters)
    const rows = adaptSelectedOrders(dataset, selected)
    expect(presentKpis(calculateKpis(selected))).toMatchObject({
      salesCents: 9837573, orders: 5467, units: 7327, customers: 599
    })
    expect(presentKpis(calculateKpis(selectOrders(dataset, createPreviousYearFilters(filters))))).toMatchObject({
      salesCents: 7916413, orders: 4470, units: 5937, customers: 540
    })
    expect(rows.reduce((sum, row) => sum + row.salesCents, 0)).toBe(9837573)
    expect(rows.reduce((sum, row) => sum + row.units, 0)).toBe(7327)
  })

  it('only adapts retained product lines, never the full basket', () => {
    const mixed = dataset.orders.find(order => new Set(order.lines.map(line => line.product.id)).size > 1)!
    const albumId = mixed.lines[0].product.id
    const selected = selectOrders(dataset, {
      ...createDefaultFilters(), startDate: mixed.date, endDate: mixed.date, albumId
    })
    const selectedOrder = selected.find(order => order.id === mixed.id)!
    const row = adaptSelectedOrders(dataset, [selectedOrder])[0]
    const expected = mixed.lines.filter(line => line.product.id === albumId)
    expect(row.lines).toEqual(expected)
    expect(row.salesCents).toBe(expected.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0))
    expect(row.units).toBe(expected.reduce((sum, line) => sum + line.quantity, 0))
  })
})
