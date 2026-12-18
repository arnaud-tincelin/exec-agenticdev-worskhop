<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  selectTableOrders,
  type OrderSort,
  type SortDirection,
  type TableOrder
} from '../services/salesOrdersTable'

const props = defineProps<{ rows: TableOrder[]; productFiltered: boolean }>()
const query = ref('')
const sort = ref<OrderSort>('date')
const direction = ref<SortDirection>('desc')
const page = ref(1)

watch([query, sort, direction, () => props.rows], () => { page.value = 1 })

const result = computed(() => selectTableOrders(props.rows, query.value, sort.value, direction.value, page.value))
const money = (cents: number) => `${new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
}).format(cents / 100)} USD`
const dateLabel = (date: string) => new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC'
}).format(new Date(`${date}T00:00:00Z`))

function changeSort(field: OrderSort) {
  if (sort.value === field) {
    direction.value = direction.value === 'desc' ? 'asc' : 'desc'
  } else {
    sort.value = field
    direction.value = 'desc'
  }
}
</script>

<template>
  <section class="orders-panel" aria-label="Commandes sélectionnées">
    <h2>Commandes</h2>
    <label class="search-label" for="orders-search">Rechercher dans les commandes</label>
    <input id="orders-search" v-model="query" type="search" autocomplete="off"
      placeholder="Commande, client, titre ou artiste">
    <p class="hint">Cette recherche concerne uniquement ce tableau, pas les indicateurs ni les graphiques. Elle porte sur les lignes retenues par les filtres.</p>
    <p v-if="productFiltered" class="filter-note">Filtre produit actif : seuls les albums retenus et leurs montants sont affichés, pas le panier complet.</p>
    <p class="result-count" role="status" aria-live="polite">{{ result.total }} commande{{ result.total > 1 ? 's' : '' }} trouvée{{ result.total > 1 ? 's' : '' }}.</p>

    <div class="table-scroll" role="region" aria-label="Tableau des commandes, défilement horizontal possible" tabindex="0">
      <table>
        <thead>
          <tr>
            <th scope="col" :aria-sort="sort === 'date' ? (direction === 'desc' ? 'descending' : 'ascending') : 'none'">
              <button type="button" @click="changeSort('date')">Date <span aria-hidden="true">{{ sort === 'date' ? (direction === 'desc' ? '↓' : '↑') : '↕' }}</span></button>
            </th>
            <th scope="col">Commande et lignes</th>
            <th scope="col">Client</th>
            <th scope="col">Point de vente</th>
            <th scope="col">Canal</th>
            <th scope="col" class="numeric">Quantités</th>
            <th scope="col" class="numeric" :aria-sort="sort === 'amount' ? (direction === 'desc' ? 'descending' : 'ascending') : 'none'">
              <button type="button" @click="changeSort('amount')">Montant sélectionné <span aria-hidden="true">{{ sort === 'amount' ? (direction === 'desc' ? '↓' : '↑') : '↕' }}</span></button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in result.rows" :key="order.id">
            <td>{{ dateLabel(order.date) }}</td>
            <td>
              <span class="order-id">{{ order.id }}</span>
              <details>
                <summary>Voir les lignes de {{ order.id }}</summary>
                <ul>
                  <li v-for="(line, index) in order.lines" :key="`${line.product.id}-${index}`">
                    <strong>{{ line.product.title }}</strong> — {{ line.product.artist }} :
                    {{ line.quantity }} × {{ money(line.unitPriceCents) }} = {{ money(line.quantity * line.unitPriceCents) }}
                  </li>
                </ul>
              </details>
            </td>
            <td>{{ order.customerId }}</td>
            <td>{{ order.locationName }}</td>
            <td>{{ order.channel === 'online' ? 'En ligne' : 'Magasin' }}</td>
            <td class="numeric">{{ order.units }}</td>
            <td class="numeric">{{ money(order.salesCents) }}</td>
          </tr>
          <tr v-if="result.total === 0"><td colspan="7">Aucune commande ne correspond aux filtres et à la recherche.</td></tr>
        </tbody>
      </table>
    </div>

    <nav class="pagination" aria-label="Pagination des commandes">
      <span>Page {{ result.page }} sur {{ result.pageCount }}</span>
      <button type="button" :disabled="result.page === 1" @click="page = result.page - 1">Précédente</button>
      <button type="button" :disabled="result.page === result.pageCount" @click="page = result.page + 1">Suivante</button>
    </nav>
  </section>
</template>

<style scoped>
.orders-panel {
  box-sizing: border-box;
  width: 100%;
  padding: clamp(1rem, 3vw, 1.5rem);
  border-radius: 16px;
  background: #fff;
  color: #25233a;
  box-shadow: 0 8px 24px rgba(37, 35, 58, 0.12);
}
h2 { margin: 0 0 1rem; color: #493271; }
.search-label { display: block; margin-bottom: .4rem; font-weight: 700; }
input {
  box-sizing: border-box;
  width: min(100%, 28rem);
  padding: .65rem .8rem;
  border: 1px solid #8271aa;
  border-radius: 8px;
  color: inherit;
  background: white;
  font: inherit;
}
.hint, .filter-note { margin: .55rem 0; color: #4b4662; }
.filter-note { padding: .6rem .8rem; border-left: 4px solid #667eea; background: #f0f2ff; }
.result-count { margin: 1rem 0 .5rem; font-weight: 700; }
.table-scroll { overflow-x: auto; }
table { width: 100%; min-width: 860px; border-collapse: collapse; text-align: left; }
th, td { padding: .8rem .65rem; border-bottom: 1px solid #e6e2ef; vertical-align: top; }
th { background: #f5f2fb; color: #38285a; white-space: nowrap; }
.numeric { text-align: right; white-space: nowrap; }
th button { padding: .2rem; border: 0; color: inherit; background: none; font: inherit; font-weight: 700; cursor: pointer; }
.order-id { font-weight: 700; }
summary { margin-top: .3rem; color: #50358a; cursor: pointer; }
ul { min-width: 18rem; margin: .6rem 0 0; padding-left: 1.2rem; }
li + li { margin-top: .35rem; }
.pagination { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; margin-top: 1rem; }
.pagination button {
  padding: .5rem .85rem;
  border: 0;
  border-radius: 8px;
  color: white;
  background: #634198;
  font: inherit;
  cursor: pointer;
}
.pagination button:disabled { opacity: .5; cursor: not-allowed; }
.pagination button:hover:not(:disabled) { background: #4b2f7b; }
:focus-visible { outline: 3px solid #3b52c0; outline-offset: 3px; }
</style>
