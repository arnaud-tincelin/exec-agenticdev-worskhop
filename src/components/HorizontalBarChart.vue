<script setup lang="ts">
import { computed } from 'vue'
import type { BarRow } from '../types/salesCharts'

export interface BarRow {
  id: string
  label: string
  sublabel?: string
  value: number
  valueText: string
  detailText?: string
}

const props = defineProps<{
  rows: BarRow[]
  axisTitle: string
  maxText: (max: number) => string
}>()

const max = computed(() => Math.max(0, ...props.rows.map((row) => row.value)))
const percent = (value: number) => (max.value > 0 ? (value / max.value) * 100 : 0)
</script>

<template>
  <div class="hbar">
    <ol class="hbar__list">
      <li v-for="row in rows" :key="row.id" class="hbar__row">
        <div class="hbar__label">
          <span class="hbar__name">{{ row.label }}</span>
          <span v-if="row.sublabel" class="hbar__sub">{{ row.sublabel }}</span>
        </div>
        <svg class="hbar__svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <rect x="0" y="0" width="100" height="10" class="hbar__track" />
          <rect x="0" y="0" :width="percent(row.value)" height="10" class="hbar__fill" />
        </svg>
        <span class="hbar__value">
          <strong>{{ row.valueText }}</strong>
          <span v-if="row.detailText"> · {{ row.detailText }}</span>
        </span>
      </li>
    </ol>
    <p class="hbar__axis">{{ axisTitle }} — échelle de 0 à {{ maxText(max) }}</p>
  </div>
</template>

<style scoped>
.hbar__list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
.hbar__row { display: grid; gap: 0.2rem; }
.hbar__label { display: flex; flex-wrap: wrap; gap: 0.1rem 0.5rem; align-items: baseline; }
.hbar__name { font-weight: 600; overflow-wrap: anywhere; }
.hbar__sub { color: #555; font-size: 0.85em; }
.hbar__svg { width: 100%; height: 0.9rem; display: block; }
.hbar__track { fill: #e6e3f2; }
.hbar__fill { fill: #4b3fb5; stroke: #1c1370; stroke-width: 0.6; vector-effect: non-scaling-stroke; }
.hbar__value { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.hbar__axis { margin: 0.5rem 0 0; font-size: 0.8em; color: #555; }
</style>
