// Plain DTOs for SalesCharts.vue. Independent from the analytics engine; amounts are integer USD cents.

export type TrendGranularity = 'month' | 'day'
export type AlbumMeasure = 'amount' | 'units'

export interface TrendPoint {
  /** Stable key, e.g. "2025-03" or "2025-03-14". */
  key: string
  /** French label shown on axis/hover, e.g. "mars 2025" or "14 mars 2025". */
  label: string
  /** Short axis label, e.g. "mars" or "14/03". Falls back to label. */
  shortLabel?: string
  amountCents: number
}

export interface TrendSeries {
  id: string
  /** Legend/direct label, e.g. "2025". */
  label: string
  /** Zero periods must already be included by the parent. In comparison mode all series share the same length/slots (index-aligned). */
  points: TrendPoint[]
}

export interface ChannelSalesDatum {
  id: string
  label: string
  amountCents: number
}

export interface StoreRankingRow {
  id: string
  name: string
  region?: string
  amountCents: number
  orderCount: number
}

export interface AlbumRankingRow {
  id: string
  title: string
  artist: string
  amountCents: number
  units: number
}

export interface BarRow {
  id: string
  label: string
  sublabel?: string
  value: number
  valueText: string
  detailText?: string
}
