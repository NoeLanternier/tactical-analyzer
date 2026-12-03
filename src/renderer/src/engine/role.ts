import type { Archetype } from '../data/items'
import { tr } from '../../../shared/i18n'

// Poste joué sur la Faille (jungle, top, milieu, tireur, support). Chacun a sa méta (meta.json pour
// la jungle, meta-top.json…), ses builds, ses statistiques de sélection et ses repères.

export type Lane = 'top' | 'jungle' | 'mid' | 'bot' | 'support'
/** Poste joué (les modes de jeu ne sont plus pris en charge depuis le 3 décembre 2026). */
export type Role = Lane
/** Postes de la Faille. */
export const ROLES: Lane[] = ['top', 'jungle', 'mid', 'bot', 'support']

export const isLane = (r: string | null | undefined): r is Lane =>
  !!r && (ROLES as string[]).includes(r)

const ROLE_NAMES: Record<Lane, [string, string]> = {
  top: ['Top', 'Top'],
  jungle: ['Jungle', 'Jungle'],
  mid: ['Milieu', 'Mid'],
  bot: ['Tireur', 'Bot'],
  support: ['Support', 'Support']
}
export const roleLabel = (r: Role): string => tr(...ROLE_NAMES[r])

/** Poste du client (« middle », « utility »…) ou de l'API en jeu (« MIDDLE »…). */
export function roleFromPosition(pos: string | null | undefined): Lane | null {
  switch ((pos ?? '').toLowerCase()) {
    case 'top':
      return 'top'
    case 'jungle':
      return 'jungle'
    case 'middle':
    case 'mid':
      return 'mid'
    case 'bottom':
    case 'bot':
    case 'adc':
      return 'bot'
    case 'utility':
    case 'support':
      return 'support'
    default:
      return null
  }
}

/** Poste au sens du client (pour les runes recommandées par Riot). */
export const clientPosition = (r: Role): string =>
  ({ top: 'top', jungle: 'jungle', mid: 'middle', bot: 'bottom', support: 'utility' })[r]

/**
 * Poste joué : réglage, poste attribué en sélection, poste en partie, Châtiment → jungle, et enfin
 * dernier poste connu.
 */
export function detectRole(opts: {
  setting: 'auto' | Lane
  assigned: string
  live: string | null
  hasSmite: boolean
  last: Lane | null
}): Role {
  if (opts.setting !== 'auto') return opts.setting
  return (
    roleFromPosition(opts.assigned) ??
    roleFromPosition(opts.live) ??
    (opts.hasSmite ? 'jungle' : null) ??
    opts.last ??
    'jungle'
  )
}

/** URL de la méta d'un poste, à côté de meta.json (null pour une URL personnalisée). */
export function roleMetaUrl(metaUrl: string, role: Role, gold: boolean): string | null {
  if (!/\/meta\.json$/.test(metaUrl)) return role === 'jungle' && !gold ? metaUrl : null
  const name = `meta${gold ? '-gold' : ''}${role === 'jungle' ? '' : `-${role}`}.json`
  return metaUrl.replace(/meta\.json$/, name)
}

/** Objets de départ habituels quand la méta n'en donne pas (hors jungle). */
export function defaultStart(archetype: Archetype, role: Role): string[] {
  if (role === 'support') return ['World Atlas', 'Health Potion']
  if (archetype === 'TANK') return ["Doran's Shield", 'Health Potion']
  if (archetype === 'AP_BURST' || archetype === 'AP_FIGHTER' || archetype === 'ENCHANTER')
    return ["Doran's Ring", 'Health Potion', 'Health Potion']
  return ["Doran's Blade", 'Health Potion']
}

/** Poste de la Faille mémorisé (dernier connu), pour choisir la méta dès le démarrage. */
const ROLE_KEY = 'tactique-role'
export function readRole(): Lane | null {
  try {
    const r = localStorage.getItem(ROLE_KEY)
    return r && (ROLES as string[]).includes(r) ? (r as Lane) : null
  } catch {
    return null
  }
}
export function saveRole(r: Role): void {
  try {
    localStorage.setItem(ROLE_KEY, r)
  } catch {
    // Facultatif.
  }
}
