<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  availableLocations, availableRegions, matchingAlbums, regionLabel, updateFilterValues
} from './salesFilterOptions'
import type { FilterAlbum, FilterLocation, SalesFilterValues } from './salesFilterOptions'

const props = defineProps<{
  filters: SalesFilterValues
  locations: FilterLocation[]
  albums: FilterAlbum[]
  startDate: string
  endDate: string
}>()
const emit = defineEmits<{
  'update:filters': [filters: SalesFilterValues]
  reset: []
}>()

const albumSearch = ref('')
const notices = ref<string[]>([])
const regions = computed(() => availableRegions(props.locations, props.filters.channel))
const locations = computed(() => availableLocations(props.locations, props.filters.channel, props.filters.region))
const genres = computed(() => [...new Set(props.albums.map(album => album.genre))].sort((a, b) => a.localeCompare(b, 'fr')))
const albums = computed(() => matchingAlbums(props.albums, props.filters.genre, albumSearch.value, props.filters.albumId))
const selectedLocation = computed(() => props.locations.find(location => location.id === props.filters.locationId))
const selectedAlbum = computed(() => props.albums.find(album => album.id === props.filters.albumId))
const channelLabel = computed(() => ({
  all: 'Tous les canaux',
  store: 'Magasins physiques',
  online: 'Boutique en ligne'
})[props.filters.channel])
const activeSummary = computed(() => [
  `Période UTC : ${props.filters.startDate || 'date non renseignée'} au ${props.filters.endDate || 'date non renseignée'}`,
  `Canal : ${channelLabel.value}`,
  `Région du point de vente : ${props.filters.region ? regionLabel(props.filters.region) : 'Toutes les régions (sans filtre)'}`,
  `Point de vente : ${selectedLocation.value?.name ?? 'Tous les points de vente'}`,
  `Genre : ${props.filters.genre || 'Tous les genres'}`,
  `Album : ${selectedAlbum.value ? `${selectedAlbum.value.title} — ${selectedAlbum.value.artist}` : 'Tous les albums'}`
])

function change(changes: Partial<SalesFilterValues>): void {
  const result = updateFilterValues(props.filters, changes, props.locations, props.albums)
  notices.value = result.notices
  emit('update:filters', result.filters)
}

function yearDates(year: number): { startDate: string; endDate: string } {
  return { startDate: `${year}-01-01`, endDate: `${year}-12-31` }
}

function hasYear(year: number): boolean {
  const range = yearDates(year)
  return props.startDate <= range.startDate && props.endDate >= range.endDate
}

function reset(): void {
  notices.value = []
  albumSearch.value = ''
  emit('reset')
}
</script>

<template>
  <section class="filters-panel" aria-labelledby="filters-heading">
    <h2 id="filters-heading">Filtres des ventes</h2>
    <p>Les dates sont incluses et interprétées en UTC. Les régions désignent les points de vente, pas les clients.</p>
    <div class="shortcuts" role="group" aria-label="Périodes prédéfinies">
      <button type="button" :disabled="!hasYear(2024)" @click="change(yearDates(2024))">2024</button>
      <button type="button" :disabled="!hasYear(2025)" @click="change(yearDates(2025))">2025</button>
      <button type="button" @click="change({ startDate, endDate })">Toute la période</button>
    </div>
    <div class="filter-grid">
      <label>Début
        <input type="date" :value="filters.startDate" :min="startDate" :max="endDate"
          @input="change({ startDate: ($event.target as HTMLInputElement).value })">
      </label>
      <label>Fin
        <input type="date" :value="filters.endDate" :min="startDate" :max="endDate"
          @input="change({ endDate: ($event.target as HTMLInputElement).value })">
      </label>
      <label>Canal
        <select :value="filters.channel" @change="change({ channel: ($event.target as HTMLSelectElement).value as SalesFilterValues['channel'] })">
          <option value="all">Tous les canaux</option>
          <option value="store">Magasins physiques</option>
          <option value="online">Boutique en ligne</option>
        </select>
      </label>
      <label>Région du point de vente
        <select :value="filters.region" @change="change({ region: ($event.target as HTMLSelectElement).value })">
          <option value="">Toutes les régions (sans filtre)</option>
          <option v-for="region in regions" :key="region" :value="region">{{ regionLabel(region) }}</option>
        </select>
      </label>
      <label>Point de vente
        <select :value="filters.locationId" @change="change({ locationId: ($event.target as HTMLSelectElement).value })">
          <option value="">Tous les points de vente</option>
          <option v-for="location in locations" :key="location.id" :value="location.id">{{ location.name }}</option>
        </select>
      </label>
      <label>Genre
        <select :value="filters.genre" @change="change({ genre: ($event.target as HTMLSelectElement).value })">
          <option value="">Tous les genres</option>
          <option v-for="genre in genres" :key="genre" :value="genre">{{ genre }}</option>
        </select>
      </label>
      <label>Rechercher un album (titre ou artiste)
        <input v-model="albumSearch" type="search" autocomplete="off" placeholder="Saisir un titre ou un artiste">
      </label>
      <label>Album
        <select :value="filters.albumId ?? ''" @change="change({ albumId: ($event.target as HTMLSelectElement).value ? Number(($event.target as HTMLSelectElement).value) : null })">
          <option value="">Tous les albums</option>
          <option v-for="album in albums" :key="album.id" :value="album.id">{{ album.title }} — {{ album.artist }}</option>
        </select>
      </label>
    </div>
    <button class="reset-button" type="button" @click="reset">Réinitialiser les filtres</button>
    <div v-if="notices.length" class="notices" role="status" aria-live="polite">
      <p v-for="notice in notices" :key="notice">{{ notice }}</p>
    </div>
    <div class="summary" aria-label="Filtres actifs">
      <h3>Filtres actifs</h3>
      <ul>
        <li v-for="item in activeSummary" :key="item">{{ item }}</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.filters-panel {
  padding: 1.5rem;
  border-radius: 15px;
  background: #fff;
  color: #242135;
  box-shadow: 0 6px 24px #25185a1a;
}
h2 { margin: 0 0 .5rem; }
h3 { margin: 0 0 .5rem; font-size: 1rem; }
p { margin: .5rem 0 1rem; }
.shortcuts { display: flex; flex-wrap: wrap; gap: .5rem; margin: 1rem 0; }
.filter-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 1rem; }
label { display: flex; flex-direction: column; gap: .4rem; font-weight: 600; }
input, select, button { font: inherit; }
input, select {
  box-sizing: border-box;
  width: 100%;
  min-height: 2.75rem;
  padding: .5rem;
  border: 1px solid #8672aa;
  border-radius: 8px;
  background: white;
  color: #242135;
}
button { padding: .6rem .9rem; border: 1px solid #604589; border-radius: 8px; background: #604589; color: white; cursor: pointer; }
button:hover:not(:disabled) { background: #4a336c; }
button:disabled { opacity: .55; cursor: not-allowed; }
.reset-button { margin-top: 1.25rem; }
.notices { margin-top: 1rem; padding: .5rem 1rem; border-left: 4px solid #654196; background: #f5f0ff; }
.notices p { margin: .35rem 0; }
.summary { margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid #ded5eb; }
.summary ul { display: flex; flex-wrap: wrap; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.summary li { padding: .35rem .65rem; border-radius: 8px; background: #f0ebf8; }
:focus-visible { outline: 3px solid #604589; outline-offset: 3px; }
@media (max-width: 600px) { .filters-panel { padding: 1rem; } }
</style>
