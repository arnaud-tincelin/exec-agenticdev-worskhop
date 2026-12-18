import type { SalesChannel, SalesDataset } from '../types/sales'
import type {
  AlbumMeasure,
  ChannelSummary,
  DateRangeValidation,
  KpiComparison,
  KpiComparisons,
  KpiKey,
  SalesFilters,
  SalesKpis,
  SalesSeriesPoint,
  SelectedOrder,
  StoreRankingEntry,
  TimeGranularity,
  TopAlbumEntry
} from '../types/salesDashboard'

export const DEFAULT_YEAR = 2025
export const COMPARISON_PREVIOUS_YEAR = 2024

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const parseUtcDay = (value: string): number | null => {
  const match = DATE_PATTERN.exec(value)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const time = Date.UTC(year, month - 1, day)
  const date = new Date(time)
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return time
}

const formatDay = (time: number): string => new Date(time).toISOString().slice(0, 10)
const DAY_MS = 86_400_000

export const createYearFilters = (year: number): SalesFilters => ({
  startDate: `${year}-01-01`,
  endDate: `${year}-12-31`,
  channel: 'all',
  region: '',
  locationId: '',
  genre: '',
  albumId: null
})

export const createDefaultFilters = (): SalesFilters => createYearFilters(DEFAULT_YEAR)

export const validateDateRange = (
  startDate: string, endDate: string, bounds?: { startDate: string; endDate: string }
): DateRangeValidation => {
  const errors: string[] = []
  const start = parseUtcDay(startDate)
  const end = parseUtcDay(endDate)
  if (start === null) errors.push(`Invalid start date "${startDate}": expected a real UTC date in YYYY-MM-DD format.`)
  if (end === null) errors.push(`Invalid end date "${endDate}": expected a real UTC date in YYYY-MM-DD format.`)
  if (start !== null && end !== null && start > end) {
    errors.push(`Start date ${startDate} is after end date ${endDate}.`)
  }
  if (bounds) {
    if (start !== null && (startDate < bounds.startDate || startDate > bounds.endDate)) {
      errors.push(`Start date ${startDate} is outside ${bounds.startDate}..${bounds.endDate}.`)
    }
    if (end !== null && (endDate < bounds.startDate || endDate > bounds.endDate)) {
      errors.push(`End date ${endDate} is outside ${bounds.startDate}..${bounds.endDate}.`)
    }
  }
  return { valid: errors.length === 0, errors }
}

export const assertValidDateRange = (startDate: string, endDate: string): void => {
  const result = validateDateRange(startDate, endDate)
  if (!result.valid) throw new Error(result.errors.join(' '))
}

const lineSalesCents = (line: { quantity: number; unitPriceCents: number }) => line.quantity * line.unitPriceCents

const orderSalesCents = (order: SelectedOrder) => order.lines.reduce((sum, line) => sum + lineSalesCents(line), 0)
const orderUnits = (order: SelectedOrder) => order.lines.reduce((sum, line) => sum + line.quantity, 0)

/**
 * Returns orders matching the filters, each keeping only the lines that match genre AND album.
 * Orders without any retained line are dropped. Inputs are never mutated.
 */
export const selectOrders = (dataset: SalesDataset, filters: SalesFilters): SelectedOrder[] => {
  assertValidDateRange(filters.startDate, filters.endDate)

  const locations = new Map(dataset.locations.map(location => [location.id, location]))
  const genreByAlbum = new Map(dataset.albums.map(album => [album.id, album.genre]))
  const selected: SelectedOrder[] = []

  for (const order of dataset.orders) {
    if (order.date < filters.startDate || order.date > filters.endDate) continue

    const location = locations.get(order.locationId)
    if (!location) throw new Error(`Order ${order.id} references unknown location "${order.locationId}".`)
    if (filters.channel !== 'all' && location.channel !== filters.channel) continue
    if (filters.region && location.region !== filters.region) continue
    if (filters.locationId && location.id !== filters.locationId) continue

    const lines = order.lines.filter(line => {
      if (filters.albumId !== null && line.product.id !== filters.albumId) return false
      if (filters.genre) {
        const genre = genreByAlbum.get(line.product.id)
        if (genre === undefined) throw new Error(`Order ${order.id} references unknown album ${line.product.id}.`)
        if (genre !== filters.genre) return false
      }
      return true
    })
    if (lines.length === 0) continue

    selected.push({
      id: order.id,
      date: order.date,
      customerId: order.customerId,
      locationId: order.locationId,
      lines: lines.map(line => ({ ...line, product: { ...line.product } }))
    })
  }
  return selected
}

export const calculateKpis = (orders: SelectedOrder[]): SalesKpis => {
  const customers = new Set<string>()
  const orderIds = new Set<string>()
  let grossSalesCents = 0
  let unitsSold = 0
  for (const order of orders) {
    orderIds.add(order.id)
    customers.add(order.customerId)
    grossSalesCents += orderSalesCents(order)
    unitsSold += orderUnits(order)
  }
  const orderCount = orderIds.size
  return {
    grossSalesCents,
    orderCount,
    unitsSold,
    averageOrderCents: orderCount === 0 ? null : grossSalesCents / orderCount,
    activeCustomers: customers.size
  }
}

export const buildSalesSeries = (
  orders: SelectedOrder[],
  startDate: string,
  endDate: string,
  granularity: TimeGranularity
): SalesSeriesPoint[] => {
  assertValidDateRange(startDate, endDate)
  const length = granularity === 'day' ? 10 : 7
  const buckets = new Map<string, { salesCents: number; orderIds: Set<string>; unitsSold: number }>()

  const start = parseUtcDay(startDate) as number
  const end = parseUtcDay(endDate) as number
  if (granularity === 'day') {
    for (let time = start; time <= end; time += DAY_MS) {
      buckets.set(formatDay(time), { salesCents: 0, orderIds: new Set(), unitsSold: 0 })
    }
  } else {
    const first = new Date(start)
    const last = new Date(end)
    let year = first.getUTCFullYear()
    let month = first.getUTCMonth()
    while (year < last.getUTCFullYear() || (year === last.getUTCFullYear() && month <= last.getUTCMonth())) {
      buckets.set(`${year}-${String(month + 1).padStart(2, '0')}`, { salesCents: 0, orderIds: new Set(), unitsSold: 0 })
      month += 1
      if (month === 12) {
        month = 0
        year += 1
      }
    }
  }

  for (const order of orders) {
    if (order.date < startDate || order.date > endDate) continue
    const bucket = buckets.get(order.date.slice(0, length))
    if (!bucket) continue
    bucket.salesCents += orderSalesCents(order)
    bucket.orderIds.add(order.id)
    bucket.unitsSold += orderUnits(order)
  }

  return [...buckets].map(([key, bucket]) => ({
    key,
    salesCents: bucket.salesCents,
    orderCount: bucket.orderIds.size,
    unitsSold: bucket.unitsSold
  }))
}

export const buildDailySeries = (orders: SelectedOrder[], startDate: string, endDate: string) =>
  buildSalesSeries(orders, startDate, endDate, 'day')

export const buildMonthlySeries = (orders: SelectedOrder[], startDate: string, endDate: string) =>
  buildSalesSeries(orders, startDate, endDate, 'month')

const locationIndex = (dataset: SalesDataset) => new Map(dataset.locations.map(location => [location.id, location]))

export const summarizeChannels = (dataset: SalesDataset, orders: SelectedOrder[]): ChannelSummary[] => {
  const locations = locationIndex(dataset)
  const channels: SalesChannel[] = ['store', 'online']
  const totals = new Map(channels.map(channel => [channel, { salesCents: 0, orderIds: new Set<string>(), unitsSold: 0 }]))
  for (const order of orders) {
    const location = locations.get(order.locationId)
    if (!location) throw new Error(`Order ${order.id} references unknown location "${order.locationId}".`)
    const total = totals.get(location.channel)
    if (!total) continue
    total.salesCents += orderSalesCents(order)
    total.orderIds.add(order.id)
    total.unitsSold += orderUnits(order)
  }
  const totalSales = [...totals.values()].reduce((sum, total) => sum + total.salesCents, 0)
  return channels.map(channel => {
    const total = totals.get(channel)!
    return {
      channel,
      salesCents: total.salesCents,
      orderCount: total.orderIds.size,
      unitsSold: total.unitsSold,
      share: totalSales === 0 ? null : total.salesCents / totalSales
    }
  })
}

/** Physical stores only (online excluded), sorted by sales desc then location name then id. */
export const rankStores = (dataset: SalesDataset, orders: SelectedOrder[]): StoreRankingEntry[] => {
  const locations = locationIndex(dataset)
  const totals = new Map<string, { salesCents: number; orderIds: Set<string>; unitsSold: number }>()
  for (const order of orders) {
    const location = locations.get(order.locationId)
    if (!location) throw new Error(`Order ${order.id} references unknown location "${order.locationId}".`)
    if (location.channel !== 'store') continue
    const total = totals.get(location.id) ?? { salesCents: 0, orderIds: new Set<string>(), unitsSold: 0 }
    total.salesCents += orderSalesCents(order)
    total.orderIds.add(order.id)
    total.unitsSold += orderUnits(order)
    totals.set(location.id, total)
  }
  return [...totals]
    .map(([locationId, total]) => {
      const location = locations.get(locationId)!
      const orderCount = total.orderIds.size
      return {
        locationId,
        name: location.name,
        region: location.region,
        salesCents: total.salesCents,
        orderCount,
        unitsSold: total.unitsSold,
        averageOrderCents: orderCount === 0 ? null : total.salesCents / orderCount
      }
    })
    .sort((a, b) => b.salesCents - a.salesCents || a.name.localeCompare(b.name) || a.locationId.localeCompare(b.locationId))
}

/** Top albums by sales or units, descending; ties broken by title then album id. */
export const topAlbums = (orders: SelectedOrder[], measure: AlbumMeasure, limit = 10): TopAlbumEntry[] => {
  const totals = new Map<number, TopAlbumEntry>()
  for (const order of orders) {
    for (const line of order.lines) {
      const entry = totals.get(line.product.id) ?? {
        albumId: line.product.id,
        title: line.product.title,
        artist: line.product.artist,
        salesCents: 0,
        unitsSold: 0
      }
      entry.salesCents += lineSalesCents(line)
      entry.unitsSold += line.quantity
      totals.set(line.product.id, entry)
    }
  }
  const value = (entry: TopAlbumEntry) => (measure === 'sales' ? entry.salesCents : entry.unitsSold)
  return [...totals.values()]
    .sort((a, b) => value(b) - value(a) || a.title.localeCompare(b.title) || a.albumId - b.albumId)
    .slice(0, Math.max(0, limit))
}

/** Comparison is only offered for exactly 2025-01-01..2025-12-31. */
export const isYearComparisonEligible = (filters: Pick<SalesFilters, 'startDate' | 'endDate'>): boolean =>
  filters.startDate === `${DEFAULT_YEAR}-01-01` && filters.endDate === `${DEFAULT_YEAR}-12-31`

/** Same business filters, with the period moved to 2024. */
export const createPreviousYearFilters = (filters: SalesFilters): SalesFilters => {
  if (!isYearComparisonEligible(filters)) {
    throw new Error('Year comparison requires the period 2025-01-01 to 2025-12-31.')
  }
  return { ...filters, startDate: `${COMPARISON_PREVIOUS_YEAR}-01-01`, endDate: `${COMPARISON_PREVIOUS_YEAR}-12-31` }
}

/** (current - previous) / previous; null when either value is missing or the base is zero. */
export const calculateChange = (current: number | null, previous: number | null): number | null => {
  if (current === null || previous === null || previous === 0) return null
  return (current - previous) / previous
}

export const compareKpis = (current: SalesKpis, previous: SalesKpis): KpiComparisons => {
  const keys: KpiKey[] = ['grossSalesCents', 'orderCount', 'unitsSold', 'averageOrderCents', 'activeCustomers']
  const result = {} as KpiComparisons
  for (const key of keys) {
    const change = calculateChange(current[key], previous[key])
    const comparison: KpiComparison = { current: current[key], previous: previous[key], change, calculable: change !== null }
    result[key] = comparison
  }
  return result
}
