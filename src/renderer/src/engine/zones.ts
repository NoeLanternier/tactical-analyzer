// Zones de la carte de la Faille (coordonnées de la chronologie : 0 à 14 870 sur chaque axe,
// base bleue en bas à gauche).

/** Zone de la carte : voie du haut, du milieu, du bas, jungle (null : base). */
export type Zone = 'top' | 'mid' | 'bot' | 'jungle'

export function zoneOf(x: number, y: number): Zone | null {
  if (x + y < 5200 || x + y > 24400) return null
  if (x < 2600 || y > 12400) return 'top'
  if (y < 2600 || x > 12400) return 'bot'
  if (Math.abs(x - y) < 1700) return 'mid'
  return 'jungle'
}
