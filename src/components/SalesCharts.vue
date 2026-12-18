<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import HorizontalBarChart from './HorizontalBarChart.vue'
import type {
  AlbumMeasure,
  AlbumRankingRow,
  BarRow,
  ChannelSalesDatum,
  StoreRankingRow,
  TrendGranularity,
  TrendSeries,
} from '../types/salesCharts'

const props = defineProps<{
  trendSeries: TrendSeries[]
  trendGranularity: TrendGranularity
  comparisonActive: boolean
  channels: ChannelSalesDatum[]
  stores: StoreRankingRow[]
  onlineOnly: boolean
  albums: AlbumRankingRow[]
  albumMeasure: AlbumMeasure
}>()

const emit = defineEmits<{
  'update:trendGranularity': [value: TrendGranularity]
  'update:albumMeasure': [value: AlbumMeasure]
}>()

const usd = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD', currencyDisplay: 'code' })
const usdRound = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD', currencyDisplay: 'code', maximumFractionDigits: 0 })
const int = new Intl.NumberFormat('fr-FR')
const pct = new Intl.NumberFormat('fr-FR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const money = (cents: number) => usd.format(cents / 100)

// ---- Trend ----
const W = 720
const H = 320
const M = { top: 20, right: 70, bottom: 56, left: 78 }
const plotW = W - M.left - M.right
const plotH = H - M.top - M.bottom
const dashes = ['', '8 5', '2 4', '10 4 2 4']
const colors = ['#4b3fb5', '#b45309', '#0f766e', '#9d174d']
const markers = ['circle', 'square', 'diamond', 'triangle'] as const

const series = computed(() => props.trendSeries.filter((s) => s.points.length > 0))
const slotCount = computed(() => Math.max(0, ...series.value.map((s) => s.points.length)))
const hasTrend = computed(() => slotCount.value > 0)
const dayDisabled = computed(() => props.comparisonActive)

const niceMax = computed(() => {
  const raw = Math.max(0, ...series.value.flatMap((s) => s.points.map((p) => p.amountCents)))
  if (raw <= 0) return 100
  const pow = 10 ** Math.floor(Math.log10(raw))
  const n = raw / pow
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow
})
const yTicks = computed(() => [0, 1, 2, 3, 4].map((i) => (niceMax.value * i) / 4))
const x = (i: number) => M.left + (slotCount.value <= 1 ? plotW / 2 : (i / (slotCount.value - 1)) * plotW)
const y = (v: number) => M.top + plotH - (v / niceMax.value) * plotH

const labelStep = computed(() => Math.max(1, Math.ceil(slotCount.value / 8)))
const xLabelIdx = computed(() => Array.from({ length: slotCount.value }, (_, i) => i).filter((i) => i % labelStep.value === 0))
const slotLabel = (i: number) => series.value.map((s) => s.points[i]).find(Boolean)?.label ?? ''
const slotShort = (i: number) => {
  const p = series.value.map((s) => s.points[i]).find(Boolean)
  return p?.shortLabel ?? p?.label ?? ''
}

const pathFor = (s: TrendSeries) => s.points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.amountCents).toFixed(1)}`).join(' ')

const active = ref<number | null>(null)
watch(slotCount, () => (active.value = null))
watch(() => props.trendGranularity, () => (active.value = null))

const activeValues = computed(() =>
  active.value === null
    ? []
    : series.value.map((s, si) => ({ s, si, p: s.points[active.value as number] })).filter((v) => v.p),
)
const readout = computed(() =>
  active.value === null
    ? 'Survolez la courbe ou utilisez le curseur (flèches, Début, Fin) pour lire les valeurs exactes.'
    : `${slotLabel(active.value)} : ` + activeValues.value.map((v) => `${v.s.label} ${money(v.p.amountCents)}`).join(' ; '),
)

function onPointer(e: PointerEvent) {
  const svg = e.currentTarget as SVGSVGElement
  const rect = svg.getBoundingClientRect()
  if (!rect.width || !slotCount.value) return
  const vx = ((e.clientX - rect.left) / rect.width) * W
  const ratio = slotCount.value <= 1 ? 0 : (vx - M.left) / plotW
  active.value = Math.min(slotCount.value - 1, Math.max(0, Math.round(ratio * (slotCount.value - 1))))
}
function onRange(e: Event) {
  active.value = Number((e.target as HTMLInputElement).value)
}

// ---- Channels ----
const channelTotal = computed(() => props.channels.reduce((sum, c) => sum + c.amountCents, 0))
const channelRows = computed<BarRow[]>(() =>
  props.channels.map((c) => ({
    id: c.id,
    label: c.label,
    value: c.amountCents,
    valueText: money(c.amountCents),
    detailText: channelTotal.value > 0 ? `part : ${pct.format(c.amountCents / channelTotal.value)}` : 'part : non calculable',
  })),
)

// ---- Stores ----
const rankedStores = computed(() =>
  [...props.stores].sort(
    (a, b) => b.amountCents - a.amountCents || a.name.localeCompare(b.name, 'fr') || a.id.localeCompare(b.id),
  ),
)
const storeMax = computed(() => Math.max(0, ...rankedStores.value.map((s) => s.amountCents)))
const average = (s: StoreRankingRow) => (s.orderCount > 0 ? money(Math.round(s.amountCents / s.orderCount)) : '—')

// ---- Albums ----
const topAlbums = computed(() => props.albums.slice(0, 10))
const albumRows = computed<BarRow[]>(() =>
  topAlbums.value.map((a, i) => {
    const isAmount = props.albumMeasure === 'amount'
    return {
      id: a.id,
      label: `${i + 1}. ${a.title}`,
      sublabel: a.artist,
      value: isAmount ? a.amountCents : a.units,
      valueText: isAmount ? money(a.amountCents) : `${int.format(a.units)} unité${a.units > 1 ? 's' : ''}`,
      detailText: isAmount ? `${int.format(a.units)} unité${a.units > 1 ? 's' : ''}` : money(a.amountCents),
    }
  }),
)
const albumMaxText = (v: number) => (props.albumMeasure === 'amount' ? usdRound.format(v / 100) : `${int.format(v)} unités`)
</script>

<template>
  <div class="charts">
    <section class="chart" aria-labelledby="chart-trend-title">
      <h3 id="chart-trend-title">Évolution des ventes (USD)</h3>
      <div class="chart__controls" role="group" aria-label="Granularité de la courbe">
        <label>
          <input
            type="radio"
            name="trend-granularity"
            value="month"
            :checked="trendGranularity === 'month'"
            @change="emit('update:trendGranularity', 'month')"
          />
          Par mois
        </label>
        <label>
          <input
            type="radio"
            name="trend-granularity"
            value="day"
            :checked="trendGranularity === 'day'"
            :disabled="dayDisabled"
            @change="emit('update:trendGranularity', 'day')"
          />
          Par jour
        </label>
        <span v-if="dayDisabled" class="chart__hint">La comparaison 2025 / 2024 est mensuelle uniquement.</span>
      </div>

      <p v-if="!hasTrend" class="chart__empty">Aucune donnée à afficher pour cette sélection.</p>
      <template v-else>
        <ul class="legend" aria-label="Légende des séries">
          <li v-for="(s, si) in series" :key="s.id">
            <svg width="44" height="14" aria-hidden="true" focusable="false">
              <line x1="2" y1="7" x2="42" y2="7" :stroke="colors[si % 4]" stroke-width="3" :stroke-dasharray="dashes[si % 4]" />
            </svg>
            {{ s.label }}
          </li>
        </ul>
        <svg
          class="trend"
          :viewBox="`0 0 ${W} ${H}`"
          role="img"
          :aria-label="`Courbe des ventes en dollars américains, ${slotCount} points, série(s) : ${series.map((s) => s.label).join(', ')}. Valeurs exactes dans le tableau ci-dessous.`"
          @pointermove="onPointer"
          @pointerleave="active = null"
        >
          <g class="axis">
            <template v-for="t in yTicks" :key="t">
              <line :x1="M.left" :x2="W - M.right" :y1="y(t)" :y2="y(t)" class="grid" />
              <text :x="M.left - 8" :y="y(t) + 4" text-anchor="end">{{ usdRound.format(t / 100) }}</text>
            </template>
            <text v-for="i in xLabelIdx" :key="i" :x="x(i)" :y="H - M.bottom + 18" text-anchor="middle">{{ slotShort(i) }}</text>
            <text :x="M.left + plotW / 2" :y="H - 8" text-anchor="middle" class="axis-title">
              {{ trendGranularity === 'month' ? 'Mois' : 'Jour' }}
            </text>
            <text :transform="`translate(14 ${M.top + plotH / 2}) rotate(-90)`" text-anchor="middle" class="axis-title">
              Ventes (USD)
            </text>
          </g>
          <g v-for="(s, si) in series" :key="s.id">
            <path :d="pathFor(s)" fill="none" :stroke="colors[si % 4]" stroke-width="2.5" :stroke-dasharray="dashes[si % 4]" />
            <text
              :x="x(s.points.length - 1) + 6"
              :y="y(s.points[s.points.length - 1].amountCents) + 4"
              :fill="colors[si % 4]"
              class="end-label"
            >{{ s.label }}</text>
            <template v-if="active !== null && s.points[active]">
              <circle v-if="markers[si % 4] === 'circle'" :cx="x(active)" :cy="y(s.points[active].amountCents)" r="6" :fill="colors[si % 4]" stroke="#fff" stroke-width="2" />
              <rect v-else-if="markers[si % 4] === 'square'" :x="x(active) - 6" :y="y(s.points[active].amountCents) - 6" width="12" height="12" :fill="colors[si % 4]" stroke="#fff" stroke-width="2" />
              <polygon v-else :points="`${x(active)},${y(s.points[active].amountCents) - 8} ${x(active) + 7},${y(s.points[active].amountCents) + 6} ${x(active) - 7},${y(s.points[active].amountCents) + 6}`" :fill="colors[si % 4]" stroke="#fff" stroke-width="2" />
            </template>
          </g>
          <line v-if="active !== null" :x1="x(active)" :x2="x(active)" :y1="M.top" :y2="M.top + plotH" class="cursor" />
        </svg>
        <label class="slider">
          <span>Parcourir les points au clavier</span>
          <input
            type="range"
            min="0"
            :max="slotCount - 1"
            step="1"
            :value="active ?? 0"
            :aria-valuetext="active === null ? slotLabel(0) : readout"
            @input="onRange"
            @focus="active ??= 0"
          />
        </label>
        <p class="readout" aria-live="polite">{{ readout }}</p>
        <p class="note">
          Les valeurs à zéro avant la mise en vente d'un album ou d'un magasin reflètent l'absence de ventes possibles, pas une mauvaise performance.
        </p>
        <details>
          <summary>Valeurs exactes (tableau)</summary>
          <div class="table-wrap">
            <table>
              <caption>Ventes par période, en USD</caption>
              <thead>
                <tr>
                  <th scope="col">Période</th>
                  <th v-for="s in series" :key="s.id" scope="col">{{ s.label }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="i in slotCount" :key="i">
                  <th scope="row">{{ slotLabel(i - 1) }}</th>
                  <td v-for="s in series" :key="s.id">{{ s.points[i - 1] ? money(s.points[i - 1].amountCents) : '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      </template>
    </section>

    <section class="chart" aria-labelledby="chart-channel-title">
      <h3 id="chart-channel-title">Répartition des ventes par canal (USD)</h3>
      <p class="note">Les parts sont calculées sur la sélection de filtres active.</p>
      <p v-if="!channels.length" class="chart__empty">Aucune donnée à afficher pour cette sélection.</p>
      <template v-else>
        <HorizontalBarChart :rows="channelRows" axis-title="Ventes (USD)" :max-text="(v) => usdRound.format(v / 100)" />
        <p v-if="channelTotal === 0" class="note">Ventes totales nulles : les parts ne sont pas calculables.</p>
      </template>
    </section>

    <section class="chart" aria-labelledby="chart-stores-title">
      <h3 id="chart-stores-title">Classement des magasins physiques</h3>
      <p v-if="!rankedStores.length" class="chart__empty">
        {{ onlineOnly
          ? 'La sélection porte uniquement sur la boutique en ligne : le classement ne concerne que les magasins physiques.'
          : 'Aucun magasin physique avec des ventes pour cette sélection.' }}
      </p>
      <div v-else class="table-wrap">
        <table>
          <caption>Magasins physiques triés par ventes décroissantes (boutique en ligne exclue)</caption>
          <thead>
            <tr>
              <th scope="col">Rang</th>
              <th scope="col">Magasin</th>
              <th scope="col">Ventes (USD)</th>
              <th scope="col">Commandes</th>
              <th scope="col">Montant moyen par commande (USD)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(s, i) in rankedStores" :key="s.id">
              <td>{{ i + 1 }}</td>
              <th scope="row">
                {{ s.name }}<span v-if="s.region" class="sub"> — {{ s.region }}</span>
                <svg class="inline-bar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <rect width="100" height="6" class="track" />
                  <rect :width="storeMax > 0 ? (s.amountCents / storeMax) * 100 : 0" height="6" class="fill" />
                </svg>
              </th>
              <td>{{ money(s.amountCents) }}</td>
              <td>{{ int.format(s.orderCount) }}</td>
              <td>{{ average(s) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="chart" aria-labelledby="chart-albums-title">
      <h3 id="chart-albums-title">Top 10 des albums</h3>
      <div class="chart__controls" role="group" aria-label="Mesure du classement des albums">
        <label>
          <input type="radio" name="album-measure" value="amount" :checked="albumMeasure === 'amount'" @change="emit('update:albumMeasure', 'amount')" />
          Ventes (USD)
        </label>
        <label>
          <input type="radio" name="album-measure" value="units" :checked="albumMeasure === 'units'" @change="emit('update:albumMeasure', 'units')" />
          Quantités
        </label>
      </div>
      <p v-if="!topAlbums.length" class="chart__empty">Aucun album vendu pour cette sélection.</p>
      <HorizontalBarChart
        v-else
        :rows="albumRows"
        :axis-title="albumMeasure === 'amount' ? 'Ventes (USD)' : 'Quantités vendues (unités)'"
        :max-text="albumMaxText"
      />
    </section>
  </div>
</template>

<style scoped>
.charts { display: grid; gap: 1.25rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); }
.chart { background: #fff; border: 1px solid #d9d5ee; border-radius: 0.6rem; padding: 1rem; min-width: 0; }
.chart:first-child { grid-column: 1 / -1; }
h3 { margin: 0 0 0.5rem; font-size: 1.05rem; }
.chart__controls { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; margin-bottom: 0.5rem; }
.chart__hint, .note { font-size: 0.85em; color: #444; }
.chart__empty { padding: 1rem; background: #f4f2fb; border-radius: 0.4rem; }
.legend { list-style: none; display: flex; gap: 1rem; padding: 0; margin: 0 0 0.25rem; flex-wrap: wrap; }
.legend li { display: flex; align-items: center; gap: 0.4rem; font-weight: 600; }
.trend { width: 100%; height: auto; touch-action: pan-y; }
.axis text { font-size: 11px; fill: #333; }
.axis .axis-title { font-size: 12px; font-weight: 600; }
.grid { stroke: #e0ddf0; }
.cursor { stroke: #666; stroke-dasharray: 3 3; }
.end-label { font-size: 12px; font-weight: 700; }
.slider { display: grid; gap: 0.25rem; font-size: 0.85em; }
.slider input { width: 100%; }
.readout { min-height: 1.5em; font-variant-numeric: tabular-nums; font-weight: 600; }
.table-wrap { overflow-x: auto; max-height: 24rem; overflow-y: auto; }
table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
caption { text-align: left; font-size: 0.85em; color: #444; padding-bottom: 0.4rem; }
th, td { border-bottom: 1px solid #e0ddf0; padding: 0.35rem 0.5rem; text-align: left; }
thead th { position: sticky; top: 0; background: #f4f2fb; }
.sub { font-weight: 400; color: #555; }
.inline-bar { display: block; width: 100%; height: 0.4rem; margin-top: 0.2rem; }
.inline-bar .track { fill: #e6e3f2; }
.inline-bar .fill { fill: #4b3fb5; }
</style>
