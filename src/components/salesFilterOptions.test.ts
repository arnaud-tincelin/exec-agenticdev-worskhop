import { describe, expect, it } from 'vitest'
import {
  availableLocations, availableRegions, matchingAlbums, regionLabel, updateFilterValues
} from './salesFilterOptions'
import type { FilterAlbum, FilterLocation, SalesFilterValues } from './salesFilterOptions'

const locations: FilterLocation[] = [
  { id: 'web', name: 'Internet', channel: 'online', region: 'All regions' },
  { id: 'paris', name: 'Paris', channel: 'store', region: 'Île-de-France' },
  { id: 'lyon', name: 'Lyon', channel: 'store', region: 'Auvergne-Rhône-Alpes' }
]
const albums: FilterAlbum[] = [
  { id: 1, title: 'Été doux', artist: 'Camille', genre: 'Jazz' },
  { id: 2, title: 'Lumière', artist: 'Alice', genre: 'Pop' }
]
const filters: SalesFilterValues = {
  startDate: '2025-01-01', endDate: '2025-12-31', channel: 'all',
  region: 'All regions', locationId: 'web', genre: 'Jazz', albumId: 1
}

describe('sales filter options', () => {
  it('distinguishes the online region from an unfiltered region and scopes locations to their channel', () => {
    expect(regionLabel('All regions')).toBe('Toutes les régions (en ligne)')
    expect(availableRegions(locations, 'store')).not.toContain('All regions')
    expect(availableLocations(locations, 'all', 'All regions').map(location => location.id)).toEqual(['web'])
    expect(availableLocations(locations, 'online', '').map(location => location.id)).toEqual(['web'])
  })

  it('notifies when a channel change invalidates both region and location', () => {
    expect(updateFilterValues(filters, { channel: 'store' }, locations, albums)).toEqual({
      filters: { ...filters, channel: 'store', region: '', locationId: '' },
      notices: [
        'La région sélectionnée a été retirée car elle ne correspond plus au canal.',
        'Le point de vente sélectionné a été retiré car il ne correspond plus aux filtres.'
      ]
    })
  })

  it('removes an incompatible location or album without losing other filters', () => {
    expect(updateFilterValues({ ...filters, region: '', locationId: 'paris' },
      { region: 'All regions' }, locations, albums).filters.locationId).toBe('')
    const result = updateFilterValues(filters, { genre: 'Pop' }, locations, albums)
    expect(result.filters).toEqual({ ...filters, genre: 'Pop', albumId: null })
    expect(result.notices).toEqual(["L'album sélectionné a été retiré car il ne correspond plus au genre."])
  })

  it('finds titles and artists ignoring case while retaining a selected album excluded by search', () => {
    expect(matchingAlbums(albums, '', 'ALICE', null).map(album => album.id)).toEqual([2])
    expect(matchingAlbums(albums, '', 'lumiÈre', 1).map(album => album.id)).toEqual([1, 2])
    expect(matchingAlbums(albums, 'Jazz', 'alice', 1).map(album => album.id)).toEqual([1])
  })
})
