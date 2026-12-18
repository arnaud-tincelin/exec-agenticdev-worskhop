import { buildSalesSeries, rankStores, summarizeChannels, topAlbums } from './salesAnalytics'
import type { SalesDataset } from '../types/sales'
import type { SalesFilters, SelectedOrder, SalesSeriesPoint } from '../types/salesDashboard'
import type {
  AlbumMeasure, AlbumRankingRow, ChannelSalesDatum, StoreRankingRow,
  TrendGranularity, TrendPoint, TrendSeries
} from '../types/salesCharts'

const monthLabel = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayLabel = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const shortMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' })
const shortDay = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })

function points(series: SalesSeriesPoint[], granularity: TrendGranularity, comparison: boolean): TrendPoint[] {
  return series.map(({ key, salesCents }) => {
    const date = new Date(`${key}${granularity === 'month' ? '-01' : ''}T00:00:00Z`)
    return {
      key,
      label: granularity === 'month' ? monthLabel.format(date) : dayLabel.format(date),
      shortLabel: granularity === 'month'
        ? comparison ? shortMonth.format(date) : monthLabel.format(date)
        : shortDay.format(date),
      amountCents: salesCents
    }
  })
}

export function chartTrendSeries(
  selected: SelectedOrder[],
  previous: SelectedOrder[] | null,
  filters: SalesFilters,
  granularity: TrendGranularity
): TrendSeries[] {
  const comparison = previous !== null
  const period = comparison ? 'month' : granularity
  const current = buildSalesSeries(selected, filters.startDate, filters.endDate, period)
  const series: TrendSeries[] = [{
    id: 'current',
    label: comparison ? '2025' : 'Sélection',
    points: points(current, period, comparison)
  }]
  if (previous !== null) {
    series.push({
      id: 'previous',
      label: '2024',
      points: points(buildSalesSeries(previous, '2024-01-01', '2024-12-31', 'month'), 'month', true)
    })
  }
  return series
}

export function chartChannels(data: SalesDataset, selected: SelectedOrder[]): ChannelSalesDatum[] {
  return summarizeChannels(data, selected).map(channel => ({
    id: channel.channel,
    label: channel.channel === 'store' ? 'Magasins physiques' : 'Boutique en ligne',
    amountCents: channel.salesCents
  }))
}

export function chartStores(data: SalesDataset, selected: SelectedOrder[]): StoreRankingRow[] {
  return rankStores(data, selected).map(store => ({
    id: store.locationId,
    name: store.name,
    region: store.region,
    amountCents: store.salesCents,
    orderCount: store.orderCount
  }))
}

export function chartAlbums(selected: SelectedOrder[], measure: AlbumMeasure): AlbumRankingRow[] {
  return topAlbums(selected, measure === 'amount' ? 'sales' : 'units').map(album => ({
    id: String(album.albumId),
    title: album.title,
    artist: album.artist,
    amountCents: album.salesCents,
    units: album.unitsSold
  }))
}
