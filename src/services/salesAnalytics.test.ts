import { describe, expect, it } from 'vitest'
import type { SalesDataset } from '../types/sales'
import {
  buildDailySeries,
  buildMonthlySeries,
  calculateChange,
  calculateKpis,
  compareKpis,
  createDefaultFilters,
  createPreviousYearFilters,
  isYearComparisonEligible,
  rankStores,
  selectOrders,
  summarizeChannels,
  topAlbums,
  validateDateRange
} from './salesAnalytics'

const line = (id: number, title: string, quantity: number, unitPriceCents: number) => ({
  product: { id, title, artist: `Artist ${id}` },
  quantity,
  unitPriceCents
})

const dataset = {
  albums: [
    { id: 1, title: 'A', artist: 'Artist 1', price: 99.99, genre: 'Rock' },
    { id: 2, title: 'B', artist: 'Artist 2', price: 99.99, genre: 'Jazz' },
    { id: 3, title: 'C', artist: 'Artist 3', price: 99.99, genre: 'Rock' }
  ],
  locations: [
    { id: 's1', name: 'Alpha', channel: 'store', region: 'North' },
    { id: 's2', name: 'Beta', channel: 'store', region: 'South' },
    { id: 'online', name: 'Web', channel: 'online', region: 'All regions' }
  ],
  customers: [
    { id: 'c1', region: 'South' },
    { id: 'c2', region: 'North' }
  ],
  orders: [
    { id: 'o1', date: '2024-02-29', customerId: 'c1', locationId: 's1', lines: [line(1, 'A', 2, 1000)] },
    { id: 'o2', date: '2025-01-01', customerId: 'c1', locationId: 's1', lines: [line(1, 'A', 1, 1200), line(2, 'B', 3, 500)] },
    { id: 'o3', date: '2025-12-31', customerId: 'c2', locationId: 'online', lines: [line(2, 'B', 1, 600)] },
    { id: 'o4', date: '2025-06-15', customerId: 'c2', locationId: 's2', lines: [line(3, 'C', 2, 700), line(1, 'A', 1, 1200)] },
    { id: 'o5', date: '2026-01-01', customerId: 'c2', locationId: 's2', lines: [line(3, 'C', 1, 700)] }
  ]
} as unknown as SalesDataset

const filters = createDefaultFilters

describe('filters and date validation', () => {
  it('defaults to complete 2025 with no business filter', () => {
    expect(filters()).toEqual({
      startDate: '2025-01-01', endDate: '2025-12-31', channel: 'all', region: '', locationId: '', genre: '', albumId: null
    })
  })

  it('validates real and ordered UTC dates', () => {
    expect(validateDateRange('2024-02-29', '2024-03-01').valid).toBe(true)
    expect(validateDateRange('2025-02-29', '2025-03-01').errors[0]).toMatch(/Invalid start date/)
    expect(validateDateRange('2025-03-02', '2025-03-01').errors[0]).toMatch(/after end date/)
    expect(() => selectOrders(dataset, { ...filters(), startDate: 'nope' })).toThrow(/Invalid start date/)
    expect(() => selectOrders(dataset, { ...filters(), startDate: '2025-05-01', endDate: '2025-04-01' })).toThrow(/after/)
  })

  it('rejects manually entered dates outside the dataset before chart enumeration', () => {
    const bounds = { startDate: '2024-01-01', endDate: '2025-12-31' }
    expect(validateDateRange('1000-01-01', '2025-12-31', bounds).errors).toContain('Start date 1000-01-01 is outside 2024-01-01..2025-12-31.')
    expect(validateDateRange('2024-01-01', '9999-12-31', bounds).errors).toContain('End date 9999-12-31 is outside 2024-01-01..2025-12-31.')
    expect(validateDateRange('2024-01-01', '2025-12-31', bounds).valid).toBe(true)
  })
})

describe('selectOrders and KPIs', () => {
  it('uses inclusive bounds and historical prices', () => {
    const selected = selectOrders(dataset, filters())
    expect(selected.map(order => order.id)).toEqual(['o2', 'o3', 'o4'])
    expect(calculateKpis(selected)).toEqual({
      grossSalesCents: 5900, orderCount: 3, unitsSold: 8, averageOrderCents: 5900 / 3, activeCustomers: 2
    })
  })

  it('keeps only matching lines and averages the selected amount', () => {
    const selected = selectOrders(dataset, { ...filters(), genre: 'Rock' })
    expect(selected.map(order => order.lines.length)).toEqual([1, 2])
    expect(calculateKpis(selected)).toEqual({
      grossSalesCents: 3800, orderCount: 2, unitsSold: 4, averageOrderCents: 1900, activeCustomers: 2
    })
  })

  it('combines region (location region, not customer region), genre and album', () => {
    const selected = selectOrders(dataset, { ...filters(), region: 'South', genre: 'Rock', albumId: 1 })
    expect(selected).toHaveLength(1)
    expect(selected[0]).toMatchObject({ id: 'o4', lines: [{ product: { id: 1 }, quantity: 1, unitPriceCents: 1200 }] })
    expect(selectOrders(dataset, { ...filters(), genre: 'Jazz', albumId: 1 })).toEqual([])
    expect(selectOrders(dataset, { ...filters(), channel: 'online' }).map(order => order.id)).toEqual(['o3'])
    expect(selectOrders(dataset, { ...filters(), locationId: 's1' }).map(order => order.id)).toEqual(['o2'])
  })

  it('returns zeros and a null average without orders, and does not mutate the dataset', () => {
    const before = JSON.stringify(dataset)
    const selected = selectOrders(dataset, { ...filters(), albumId: 99 })
    selected.push(...selectOrders(dataset, filters()))
    selected[0].lines.pop()
    expect(JSON.stringify(dataset)).toBe(before)
    expect(calculateKpis([])).toEqual({ grossSalesCents: 0, orderCount: 0, unitsSold: 0, averageOrderCents: null, activeCustomers: 0 })
  })
})

describe('series and summaries', () => {
  const selected = selectOrders(dataset, filters())

  it('fills monthly and daily gaps with zeros', () => {
    const months = buildMonthlySeries(selected, '2025-01-01', '2025-12-31')
    expect(months).toHaveLength(12)
    expect(months[0]).toMatchObject({ key: '2025-01', salesCents: 2700, orderCount: 1, unitsSold: 4 })
    expect(months[1]).toEqual({ key: '2025-02', salesCents: 0, orderCount: 0, unitsSold: 0 })
    expect(months[11].salesCents).toBe(600)
    const days = buildDailySeries(selectOrders(dataset, { ...filters(), startDate: '2024-01-01', endDate: '2024-12-31' }), '2024-02-01', '2024-03-01')
    expect(days).toHaveLength(30)
    expect(days.find(day => day.key === '2024-02-28')).toMatchObject({ salesCents: 0, orderCount: 0 })
    expect(days.find(day => day.key === '2024-03-01')).toMatchObject({ salesCents: 0 })
    const leap = buildDailySeries(selectOrders(dataset, { ...filters(), startDate: '2024-01-01', endDate: '2024-12-31' }), '2024-01-01', '2024-12-31')
    expect(leap).toHaveLength(366)
    expect(leap.find(day => day.key === '2024-02-29')?.salesCents).toBe(2000)
  })

  it('summarises channels with a null share when total sales are zero', () => {
    expect(summarizeChannels(dataset, selected)).toEqual([
      { channel: 'store', salesCents: 5300, orderCount: 2, unitsSold: 7, share: 5300 / 5900 },
      { channel: 'online', salesCents: 600, orderCount: 1, unitsSold: 1, share: 600 / 5900 }
    ])
    expect(summarizeChannels(dataset, []).map(item => item.share)).toEqual([null, null])
  })

  it('ranks physical stores only', () => {
    const ranking = rankStores(dataset, selected)
    expect(ranking.map(store => [store.locationId, store.salesCents, store.orderCount])).toEqual([['s1', 2700, 1], ['s2', 2600, 1]])
    expect(rankStores(dataset, selectOrders(dataset, { ...filters(), channel: 'online' }))).toEqual([])
  })

  it('ranks top albums by sales or units with title then id tie-breaks', () => {
    expect(topAlbums(selected, 'sales').map(album => [album.albumId, album.salesCents])).toEqual([[1, 2400], [2, 2100], [3, 1400]])
    expect(topAlbums(selected, 'units').map(album => [album.albumId, album.unitsSold])).toEqual([[2, 4], [1, 2], [3, 2]])
    expect(topAlbums(selected, 'units', 2)).toHaveLength(2)
  })
})

describe('year comparison', () => {
  it('is only eligible for exactly 2025 and reuses the business filters for 2024', () => {
    expect(isYearComparisonEligible(filters())).toBe(true)
    expect(isYearComparisonEligible({ startDate: '2025-01-01', endDate: '2025-12-30' })).toBe(false)
    expect(() => createPreviousYearFilters({ ...filters(), endDate: '2025-06-30' })).toThrow()
    const previous = createPreviousYearFilters({ ...filters(), genre: 'Rock' })
    expect(previous).toMatchObject({ startDate: '2024-01-01', endDate: '2024-12-31', genre: 'Rock' })
  })

  it('computes percentages and flags zero bases as not calculable', () => {
    const current = calculateKpis(selectOrders(dataset, filters()))
    const previous = calculateKpis(selectOrders(dataset, createPreviousYearFilters(filters())))
    const comparison = compareKpis(current, previous)
    expect(comparison.grossSalesCents.change).toBeCloseTo(1.95)
    expect(comparison.orderCount.change).toBe(2)
    expect(calculateChange(10, 0)).toBeNull()
    expect(calculateChange(null, 5)).toBeNull()
    const empty = compareKpis(current, calculateKpis([]))
    expect(empty.averageOrderCents.calculable).toBe(false)
    expect(empty.grossSalesCents).toMatchObject({ change: null, calculable: false })
  })
})
