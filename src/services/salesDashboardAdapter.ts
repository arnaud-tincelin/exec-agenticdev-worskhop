import { calculateKpis } from './salesAnalytics'
import type { TableOrder } from './salesOrdersTable'
import type { SalesDataset } from '../types/sales'
import type { SalesKpis, SelectedOrder } from '../types/salesDashboard'

export const presentKpis = (kpis: SalesKpis) => ({
  salesCents: kpis.grossSalesCents,
  orders: kpis.orderCount,
  units: kpis.unitsSold,
  averageCents: kpis.averageOrderCents,
  customers: kpis.activeCustomers
})

export const adaptSelectedOrders = (dataset: SalesDataset, orders: SelectedOrder[]): TableOrder[] => {
  const locations = new Map(dataset.locations.map(location => [location.id, location]))
  return orders.map(order => {
    const location = locations.get(order.locationId)
    if (!location) throw new Error(`Unknown location "${order.locationId}" for order ${order.id}.`)
    const totals = calculateKpis([order])
    return {
      id: order.id,
      date: order.date,
      customerId: order.customerId,
      locationName: location.name,
      channel: location.channel,
      lines: order.lines,
      salesCents: totals.grossSalesCents,
      units: totals.unitsSold
    }
  })
}
