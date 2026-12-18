import type { SalesChannel, SalesOrder } from './sales'

export type ChannelFilter = 'all' | SalesChannel
export type TimeGranularity = 'day' | 'month'
export type AlbumMeasure = 'sales' | 'units'

export interface SalesFilters {
  /** Inclusive UTC dates, YYYY-MM-DD. */
  startDate: string
  endDate: string
  channel: ChannelFilter
  /** Physical or online location region (location.region, never customer.region). Empty = all. */
  region: string
  /** Empty = all. */
  locationId: string
  /** Empty = all. */
  genre: string
  albumId: number | null
}

export interface DateRangeValidation {
  valid: boolean
  /** Human-readable messages (English); empty when valid. */
  errors: string[]
}

/** Orders kept by the filters, restricted to the matching lines. */
export type SelectedOrder = SalesOrder

export interface SalesKpis {
  grossSalesCents: number
  orderCount: number
  unitsSold: number
  /** grossSalesCents / orderCount, in (fractional) cents; null when there is no order. */
  averageOrderCents: number | null
  activeCustomers: number
}

export interface SalesSeriesPoint {
  /** YYYY-MM-DD for days, YYYY-MM for months. */
  key: string
  salesCents: number
  orderCount: number
  unitsSold: number
}

export interface ChannelSummary {
  channel: SalesChannel
  salesCents: number
  orderCount: number
  unitsSold: number
  /** Share of total selected sales in [0, 1]; null when total sales are zero. */
  share: number | null
}

export interface StoreRankingEntry {
  locationId: string
  name: string
  region: string
  salesCents: number
  orderCount: number
  unitsSold: number
  averageOrderCents: number | null
}

export interface TopAlbumEntry {
  albumId: number
  title: string
  artist: string
  salesCents: number
  unitsSold: number
}

export type KpiKey = keyof SalesKpis

export interface KpiComparison {
  current: number | null
  previous: number | null
  /** (current - previous) / previous; null when not calculable. */
  change: number | null
  calculable: boolean
}

export type KpiComparisons = Record<KpiKey, KpiComparison>
