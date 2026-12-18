import { describe, expect, it } from 'vitest'
import { createDemoSales } from '../data/sales'
import { createDefaultFilters, createPreviousYearFilters, selectOrders } from './salesAnalytics'
import { chartAlbums, chartChannels, chartStores, chartTrendSeries } from './salesChartsAdapter'

const data = createDemoSales()
const filters = createDefaultFilters()
const current = selectOrders(data, filters)

describe('sales charts integration', () => {
  it('aligns complete UTC months across both years with French labels and retained zero periods', () => {
    const previous = selectOrders(data, createPreviousYearFilters(filters))
    const series = chartTrendSeries(current, previous, filters, 'day')
    expect(series.map(item => item.label)).toEqual(['2025', '2024'])
    expect(series.map(item => item.points.length)).toEqual([12, 12])
    expect(series[0].points.map(point => point.shortLabel)).toEqual(series[1].points.map(point => point.shortLabel))
    expect(series[0].points[0].label).toBe('janvier 2025')
    expect(series[1].points[0].label).toBe('janvier 2024')
    expect(series[0].points.reduce((sum, point) => sum + point.amountCents, 0))
      .toBe(current.reduce((sum, order) => sum + order.lines.reduce((total, line) => total + line.quantity * line.unitPriceCents, 0), 0))
    const empty = chartTrendSeries([], null, { ...filters, startDate: '2025-01-01', endDate: '2025-01-03' }, 'day')
    expect(empty[0].points.map(point => point.amountCents)).toEqual([0, 0, 0])
    expect(empty[0].points[0].label).toBe('1 janvier 2025')
  })

  it('uses the same selected lines, excludes Internet from stores, and ranks albums by requested measure', () => {
    const selected = selectOrders(data, { ...filters, channel: 'online', albumId: data.albums[0].id })
    expect(chartStores(data, selected)).toEqual([])
    expect(chartChannels(data, selected).find(item => item.id === 'store')?.amountCents).toBe(0)
    expect(chartAlbums(selected, 'amount').map(item => item.id)).toEqual([String(data.albums[0].id)])
    const byUnits = chartAlbums(current, 'units')
    expect(byUnits.every((item, index) => index === 0 || byUnits[index - 1].units >= item.units)).toBe(true)
  })
})
