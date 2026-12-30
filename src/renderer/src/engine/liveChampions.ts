import type { LiveGameData } from '../../../shared/types'

// Champion de chaque joueur pendant une partie. L'API en jeu donne parfois un autre champion que
// celui choisi : Neeko déguisée apparaît sous le champion qu'elle imite (un de ses alliés), Viego
// sous celui qu'il possède, et parfois sous un nom que l'app ne reconnaît pas. Les équipes
// affichées et le conseil montraient alors un champion en double ou en moins (30/12/2026).
// On garde donc, pour chaque joueur, le champion vu au premier relevé de la partie.

export interface ChampPins {
  gameTime: number
  byPlayer: Map<string, { championName: string; rawChampionName: string }>
}

export const emptyPins = (): ChampPins => ({ gameTime: 0, byPlayer: new Map() })

/** Nom stable d'un joueur pendant la partie (sans nom : pas de suivi possible). */
const nameOf = (p: { team: string; riotId: string; summonerName: string }): string | null => {
  const name = p.riotId || p.summonerName
  return name ? `${p.team}:${name}` : null
}

/**
 * Relevé de l'API en jeu avec, pour chaque joueur, le champion de son premier relevé dans la
 * partie. `pins` est mis à jour (et vidé à chaque nouvelle partie).
 */
export function pinLiveChampions(live: LiveGameData | null, pins: ChampPins): LiveGameData | null {
  if (!live) {
    pins.byPlayer.clear()
    pins.gameTime = 0
    return live
  }
  // Nouvelle partie : temps de jeu revenu en arrière, ou aucun joueur déjà connu.
  const names = live.allPlayers.map(nameOf)
  if (
    live.gameTime + 5 < pins.gameTime ||
    (pins.byPlayer.size && !names.some((n) => n && pins.byPlayer.has(n)))
  )
    pins.byPlayer.clear()
  pins.gameTime = live.gameTime
  let changed = false
  const allPlayers = live.allPlayers.map((p, i) => {
    const name = names[i]
    if (!name) return p
    const pin = pins.byPlayer.get(name)
    if (!pin) {
      if (p.rawChampionName || p.championName)
        pins.byPlayer.set(name, {
          championName: p.championName,
          rawChampionName: p.rawChampionName
        })
      return p
    }
    if (pin.rawChampionName === p.rawChampionName && pin.championName === p.championName) return p
    changed = true
    return { ...p, championName: pin.championName, rawChampionName: pin.rawChampionName }
  })
  return changed ? { ...live, allPlayers } : live
}
