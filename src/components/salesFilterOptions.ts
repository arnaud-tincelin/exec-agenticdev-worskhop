export interface SalesFilterValues {
  startDate: string
  endDate: string
  channel: 'all' | 'store' | 'online'
  region: string
  locationId: string
  genre: string
  albumId: number | null
}

export interface FilterLocation {
  id: string
  name: string
  channel: 'store' | 'online'
  region: string
}

export interface FilterAlbum {
  id: number
  title: string
  artist: string
  genre: string
}

export const regionLabel = (region: string): string =>
  region === 'All regions' ? 'Toutes les régions (en ligne)' : region

export const availableLocations = (
  locations: FilterLocation[],
  channel: SalesFilterValues['channel'],
  region: string
): FilterLocation[] => locations.filter(location =>
  (channel === 'all' || location.channel === channel) &&
  (!region || location.region === region)
)

export const availableRegions = (locations: FilterLocation[], channel: SalesFilterValues['channel']): string[] =>
  [...new Set(availableLocations(locations, channel, '').map(location => location.region))]
    .sort((a, b) => a.localeCompare(b, 'fr'))

export const matchingAlbums = (albums: FilterAlbum[], genre: string, search: string, selectedId: number | null): FilterAlbum[] => {
  const query = search.trim().toLocaleLowerCase('fr')
  return albums.filter(album =>
    (!genre || album.genre === genre) &&
    (album.id === selectedId || !query ||
      `${album.title} ${album.artist}`.toLocaleLowerCase('fr').includes(query))
  ).sort((a, b) => a.title.localeCompare(b.title, 'fr') || a.id - b.id)
}

export const updateFilterValues = (
  current: SalesFilterValues,
  changes: Partial<SalesFilterValues>,
  locations: FilterLocation[],
  albums: FilterAlbum[]
): { filters: SalesFilterValues; notices: string[] } => {
  const filters = { ...current, ...changes }
  const notices: string[] = []
  if (filters.region && !availableRegions(locations, filters.channel).includes(filters.region)) {
    filters.region = ''
    notices.push('La région sélectionnée a été retirée car elle ne correspond plus au canal.')
  }
  if (filters.locationId && !availableLocations(locations, filters.channel, filters.region)
    .some(location => location.id === filters.locationId)) {
    filters.locationId = ''
    notices.push('Le point de vente sélectionné a été retiré car il ne correspond plus aux filtres.')
  }
  if (filters.albumId !== null && !albums.some(album => album.id === filters.albumId &&
    (!filters.genre || album.genre === filters.genre))) {
    filters.albumId = null
    notices.push("L'album sélectionné a été retiré car il ne correspond plus au genre.")
  }
  return { filters, notices }
}
