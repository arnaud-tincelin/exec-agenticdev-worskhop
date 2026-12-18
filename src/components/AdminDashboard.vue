<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { createDemoSales } from '../data/sales'
import {
  calculateKpis, createDefaultFilters, createPreviousYearFilters,
  isYearComparisonEligible, selectOrders, validateDateRange
} from '../services/salesAnalytics'
import { adaptSelectedOrders, presentKpis } from '../services/salesDashboardAdapter'
import { chartAlbums, chartChannels, chartStores, chartTrendSeries } from '../services/salesChartsAdapter'
import type { SalesDataset } from '../types/sales'
import type { SalesFilters } from '../types/salesDashboard'
import type { AlbumMeasure, TrendGranularity } from '../types/salesCharts'
import AdminDataView from './AdminDataView.vue'
import SalesCharts from './SalesCharts.vue'
import SalesFiltersPanel from './SalesFilters.vue'
import SalesKpisPanel from './SalesKpis.vue'
import SalesOrdersTable from './SalesOrdersTable.vue'

const data = shallowRef<SalesDataset | null>(null)
const loadError = ref('')
try {
  data.value = createDemoSales()
} catch (error) {
  console.error('Erreur de chargement des ventes fictives :', error)
  loadError.value = `Impossible de charger les données de ventes : ${error instanceof Error ? error.message : String(error)}`
}

const filters = ref<SalesFilters>(createDefaultFilters())
const showRaw = ref(false)
const compare = ref(false)
const trendGranularity = ref<TrendGranularity>('month')
const albumMeasure = ref<AlbumMeasure>('amount')
const comparisonEligible = computed(() => isYearComparisonEligible(filters.value))
watch(comparisonEligible, eligible => { if (!eligible) compare.value = false }, { flush: 'sync' })
watch(compare, enabled => { if (enabled) trendGranularity.value = 'month' }, { flush: 'sync' })
const productFiltered = computed(() => !!filters.value.genre || filters.value.albumId !== null)
const dateError = computed(() => {
  const { startDate, endDate } = filters.value
  if (validateDateRange(startDate, endDate, data.value?.metadata).valid) return ''
  return `Saisissez deux dates valides, ordonnées et comprises entre ${data.value?.metadata.startDate ?? 'la première date'} et ${data.value?.metadata.endDate ?? 'la dernière date'} du jeu de données.`
})

const result = computed(() => {
  if (!data.value || dateError.value) return null
  try {
    const selected = selectOrders(data.value, filters.value)
    const previous = compare.value && comparisonEligible.value
      ? selectOrders(data.value, createPreviousYearFilters(filters.value))
      : null
    return {
      current: presentKpis(calculateKpis(selected)),
      baseline: previous === null ? null : presentKpis(calculateKpis(previous)),
      selected,
      previous,
      rows: adaptSelectedOrders(data.value, selected),
      error: ''
    }
  } catch (error) {
    console.error('Erreur de calcul des ventes :', error)
    return { current: null, baseline: null, selected: [], previous: null, rows: [], error: `Impossible de calculer les ventes : ${error instanceof Error ? error.message : String(error)}` }
  }
})

const charts = computed(() => {
  if (!data.value || !result.value?.current) return null
  try {
    return {
      trend: chartTrendSeries(result.value.selected, result.value.previous, filters.value, trendGranularity.value),
      channels: chartChannels(data.value, result.value.selected),
      stores: chartStores(data.value, result.value.selected),
      albums: chartAlbums(result.value.selected, albumMeasure.value),
      error: ''
    }
  } catch (error) {
    console.error('Erreur de calcul des graphiques :', error)
    return { trend: [], channels: [], stores: [], albums: [], error: `Impossible de calculer les graphiques : ${error instanceof Error ? error.message : String(error)}` }
  }
})

function resetFilters() {
  filters.value = createDefaultFilters()
  compare.value = false
  trendGranularity.value = 'month'
  albumMeasure.value = 'amount'
}
</script>

<template>
  <main class="dashboard" lang="fr">
    <header class="dashboard-header">
      <h1>Dashboard des ventes</h1>
      <p>Données fictives et locales en USD. Mode administrateur simulé, sans authentification réelle ; le rechargement ferme la session.</p>
    </header>
    <p v-if="loadError" class="message error" role="alert">{{ loadError }}</p>
    <template v-if="data">
      <nav class="view-switch" aria-label="Vue administrateur">
        <button type="button" :aria-pressed="!showRaw" @click="showRaw = false">Dashboard</button>
        <button type="button" :aria-pressed="showRaw" @click="showRaw = true">Données brutes</button>
      </nav>
      <AdminDataView v-if="showRaw" :data="data" />
      <div v-else class="dashboard-content">
        <SalesFiltersPanel :filters="filters" :locations="data.locations" :albums="data.albums"
          :start-date="data.metadata.startDate" :end-date="data.metadata.endDate"
          @update:filters="filters = $event" @reset="resetFilters" />
        <div class="comparison">
          <label v-if="comparisonEligible">
            <input v-model="compare" type="checkbox">
            Comparer 2025 à 2024
          </label>
          <p v-if="!comparisonEligible">La comparaison est disponible uniquement pour l'année 2025 complète.</p>
        </div>
        <p v-if="dateError" class="message error" role="alert">{{ dateError }}</p>
        <p v-else-if="result?.error" class="message error" role="alert">{{ result.error }} Les données brutes restent accessibles.</p>
        <template v-else-if="result?.current">
          <p v-if="result.current.orders === 0" class="message" role="status">Aucune vente ne correspond à ces filtres. Modifiez la période ou les filtres pour élargir la sélection.</p>
          <SalesKpisPanel :current="result.current" :baseline="result.baseline" :product-filtered="productFiltered" />
          <p v-if="charts?.error" class="message error" role="alert">{{ charts.error }}</p>
          <SalesCharts v-else-if="charts" :trend-series="charts.trend" v-model:trend-granularity="trendGranularity"
            :comparison-active="compare" :channels="charts.channels" :stores="charts.stores"
            :online-only="filters.channel === 'online' || data.locations.some(location => location.channel === 'online' && (location.id === filters.locationId || !!filters.region && location.region === filters.region))"
            :albums="charts.albums" v-model:album-measure="albumMeasure" />
          <SalesOrdersTable :rows="result.rows" :product-filtered="productFiltered" />
        </template>
      </div>
    </template>
  </main>
</template>

<style scoped>
.dashboard { min-height: calc(100vh - 72px); padding: 2rem; box-sizing: border-box; }
.dashboard-header { max-width: 1200px; margin: 0 auto 1.5rem; color: white; }
.dashboard-header h1 { margin: 0 0 .5rem; }
.dashboard-header p { line-height: 1.5; }
.view-switch, .dashboard-content { max-width: 1200px; margin: 0 auto; }
.dashboard-content { grid-template-columns: minmax(0, 1fr); }
.view-switch { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1rem; }
.view-switch button { padding: .65rem 1rem; border: 2px solid white; border-radius: 8px; background: transparent; color: white; font: inherit; cursor: pointer; }
.view-switch button[aria-pressed="true"] { background: white; color: #493271; font-weight: 700; }
.dashboard-content { display: grid; gap: 1rem; }
.comparison, .message { margin: 0; padding: 1rem; border-radius: 12px; background: #fff; color: #242135; }
.comparison label { display: flex; align-items: center; gap: .5rem; font-weight: 700; }
.comparison p { margin: .5rem 0 0; }
.error { border-left: 5px solid #a52727; }
:focus-visible { outline: 3px solid #ffdc72; outline-offset: 3px; }
@media (max-width: 768px) { .dashboard { padding: 1rem; } }
</style>
