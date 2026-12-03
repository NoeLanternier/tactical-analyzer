// Parties prises en charge : la Faille de l'invocateur aux règles des classées.
//
// Depuis le 3 décembre 2026, l'app ne sert plus que la ranked : les parties classées et les
// normales (mêmes règles, mêmes statistiques) sont conseillées, analysées et comptées ensemble.
// L'ARAM, ARAM Mayhem, Swiftplay et les modes temporaires ne le sont plus : leurs chiffres ne
// disent rien de la ranked. Les files (identifiants de queue) viennent des données du client
// (queues.json) ; le mode du jeu (« CLASSIC »…) sert de secours quand la file est inconnue
// (application lancée en pleine partie sans le client).

/**
 * Files de la Faille de l'invocateur. Classées : solo/duo, flexible, 5s. Normales (mêmes règles que
 * les classées) : draft, Clash, et les anciennes « blind » et « rapide ».
 */
const RANKED_QUEUES = new Set([420, 421, 422, 440, 441, 442, 710])
const NORMAL_QUEUES = new Set([400, 401, 402, 403, 430, 431, 432, 433, 490, 700, 701])

const isBotsQueue = (q: number): boolean =>
  (q >= 800 && q < 900) || (q >= 4200 && q < 4300) || q === 4320 || q === 4321
/** Personnalisées (0, 3100 à 3299 dont l'outil d'entraînement) et tutoriels (2000 à 2099). */
const isCustomQueue = (q: number): boolean =>
  q === 0 || (q >= 3100 && q < 3300) || (q >= 2000 && q < 2100)

/**
 * Nature de la file : classée, normale, contre l'IA ou personnalisée sur la Faille (conseils
 * actifs, jamais comptées), ou autre (ARAM, Swiftplay, modes, Arène… : pas prise en charge).
 */
export type QueueKind = 'ranked' | 'normal' | 'bots' | 'custom' | 'other'

export function queueKind(queueId: number | null | undefined, gameType?: string | null): QueueKind {
  const q = Number(queueId) || 0
  if (RANKED_QUEUES.has(q)) return 'ranked'
  if (NORMAL_QUEUES.has(q)) return 'normal'
  if (isBotsQueue(q)) return 'bots'
  if (String(gameType ?? '').toUpperCase() === 'CUSTOM_GAME' || isCustomQueue(q)) return 'custom'
  return 'other'
}

/**
 * La partie se joue-t-elle sur la Faille aux règles des classées (classée, normale, contre l'IA,
 * personnalisée ou outil d'entraînement) ? Sinon (ARAM, Swiftplay, modes, Arène…), l'app ne
 * conseille pas. La file prime ; le mode du jeu et la carte servent de secours.
 */
export function riftGame(
  queueId: number | null | undefined,
  gameMode?: string | null,
  mapId?: number | null
): boolean {
  const q = Number(queueId) || 0
  const map = Number(mapId) || 0
  if (q > 0) {
    const k = queueKind(q)
    if (k === 'ranked' || k === 'normal') return true
    if (k === 'bots' || k === 'custom') return map === 0 || map === 11
    return false
  }
  const g = String(gameMode ?? '').toUpperCase()
  if (g) return (g === 'CLASSIC' || g === 'PRACTICETOOL') && (map === 0 || map === 11)
  return map === 0 || map === 11
}

/**
 * Type de partie pour les statistiques (bilans, apprentissage, « L'app t'aide-t-elle ? ») :
 * classée ou normale, qui comptent ensemble. Null : partie jamais comptée (contre l'IA,
 * personnalisée, ARAM, Swiftplay, mode…).
 */
export type GameType = 'ranked' | 'normal'

export function gameTypeOf(
  queueId: number | null | undefined,
  gameType?: string | null
): GameType | null {
  const k = queueKind(queueId, gameType)
  return k === 'ranked' || k === 'normal' ? k : null
}

const TYPE_NAMES: Record<GameType, [string, string]> = {
  ranked: ['Classées', 'Ranked'],
  normal: ['Normales', 'Normal']
}

/** Nom d'un type de partie (au pluriel : « Classées », « Normales »). */
export function gameTypeName(t: GameType, lang: 'fr' | 'en'): string {
  return TYPE_NAMES[t][lang === 'en' ? 1 : 0]
}

const QUEUE_NAMES: Record<number, [string, string]> = {
  420: ['Classée solo/duo', 'Ranked Solo/Duo'],
  440: ['Classée flexible', 'Ranked Flex'],
  710: ['Classée 5s', 'Ranked 5s'],
  400: ['Normale (draft)', 'Normal Draft'],
  430: ['Normale (aveugle)', 'Normal Blind'],
  490: ['Partie rapide', 'Quickplay'],
  700: ['Clash', 'Clash']
}

const TYPE_SINGULAR: Record<GameType, [string, string]> = {
  ranked: ['Classée', 'Ranked'],
  normal: ['Normale', 'Normal']
}

/** Nom de la file d'une partie (« Classée solo/duo », « Clash »…), sinon celui du type. */
export function queueName(queueId: number, type: GameType | null, lang: 'fr' | 'en'): string {
  const i = lang === 'en' ? 1 : 0
  const q = QUEUE_NAMES[queueId]
  if (q) return q[i]
  return type ? TYPE_SINGULAR[type][i] : '?'
}
