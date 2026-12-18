<script setup lang="ts">
import { computed } from 'vue'
import { calculateChange } from '../services/salesAnalytics'

interface KpiValues {
  salesCents: number
  orders: number
  units: number
  averageCents: number | null
  customers: number
}

const props = defineProps<{
  current: KpiValues
  baseline?: KpiValues | null
  productFiltered: boolean
}>()

const currency = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD', currencyDisplay: 'code' })
const integer = new Intl.NumberFormat('fr-FR')
const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', signDisplay: 'always', minimumFractionDigits: 1, maximumFractionDigits: 1 })

function variation(value: number | null, base: number | null): string {
  const change = calculateChange(value, base)
  return change === null ? 'Non calculable' : percent.format(change)
}

const cards = computed(() => [
  {
    label: 'Ventes brutes',
    value: currency.format(props.current.salesCents / 100),
    description: 'Somme des quantités multipliées par les prix unitaires historiques des lignes retenues ; ni marge ni bénéfice.',
    comparison: variation(props.current.salesCents, props.baseline?.salesCents ?? null)
  },
  {
    label: 'Commandes',
    value: integer.format(props.current.orders),
    description: 'Nombre de commandes distinctes comportant au moins une ligne retenue.',
    comparison: variation(props.current.orders, props.baseline?.orders ?? null)
  },
  {
    label: 'Albums vendus',
    value: integer.format(props.current.units),
    description: 'Somme des quantités vendues, et non nombre de références différentes.',
    comparison: variation(props.current.units, props.baseline?.units ?? null)
  },
  {
    label: props.productFiltered ? 'Montant sélectionné par commande' : 'Panier moyen',
    value: props.current.averageCents === null ? '—' : currency.format(props.current.averageCents / 100),
    description: props.current.averageCents === null
      ? 'Aucune commande : la moyenne ne peut pas être calculée.'
      : props.productFiltered
        ? 'Ventes des lignes de genre ou d’album retenues divisées par les commandes correspondantes ; ce n’est pas le panier complet.'
        : 'Ventes brutes divisées par le nombre de commandes distinctes.',
    comparison: variation(props.current.averageCents, props.baseline?.averageCents ?? null)
  },
  {
    label: 'Clients actifs',
    value: integer.format(props.current.customers),
    description: 'Nombre de clients distincts ayant acheté au moins une ligne retenue.',
    comparison: variation(props.current.customers, props.baseline?.customers ?? null)
  }
])
</script>

<template>
  <section class="kpis" aria-labelledby="kpis-heading">
    <h2 id="kpis-heading">Chiffres clés</h2>
    <p v-if="baseline" class="comparison-note">Variations de la sélection 2025 par rapport à la même sélection en 2024.</p>
    <div class="cards">
      <article v-for="card in cards" :key="card.label" class="card">
        <h3>{{ card.label }}</h3>
        <strong class="value">{{ card.value }}</strong>
        <p>{{ card.description }}</p>
        <p v-if="baseline" class="variation">Évolution 2025 / 2024 : <strong>{{ card.comparison }}</strong></p>
      </article>
    </div>
  </section>
</template>

<style scoped>
.kpis { color: #242135; }
h2 { margin: 0 0 .5rem; }
.comparison-note { margin: 0 0 1rem; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 205px), 1fr)); gap: 1rem; }
.card { min-width: 0; padding: 1.25rem; border-radius: 15px; background: white; box-shadow: 0 6px 24px #25185a1a; }
h3 { margin: 0 0 .75rem; font-size: 1rem; }
.value { display: block; font-size: clamp(1.3rem, 2.5vw, 2rem); overflow-wrap: anywhere; color: #563581; }
p { line-height: 1.5; }
.card > p { margin: .75rem 0 0; font-size: .9rem; }
.variation { padding-top: .75rem; border-top: 1px solid #ded5eb; }
</style>
