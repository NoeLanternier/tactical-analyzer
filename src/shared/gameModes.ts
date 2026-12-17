import type { GameQueue } from './types'

// Modes de jeu hors Faille classée (édition personnelle) : ARAM, ARAM Mayhem, Arène, URF et
// modes temporaires. Pas d'analyse de l'app pour eux : le build vient des sites de statistiques
// (U.GG et OP.GG), mis en commun et corrigé (voir engine/modeBuild.ts). Les files (identifiants de
// queue) viennent du client ; le mode du jeu (« ARAM », « KIWI »…) sert de secours quand la file
// est inconnue (app lancée en pleine partie).

export type ModeKey =
  'aram' | 'mayhem' | 'mayhem-classic' | 'arena' | 'arurf' | 'urf' | 'ofa' | 'nexus'

export interface GameModeInfo {
  key: ModeKey
  /** Nom affiché [français, anglais]. */
  name: [string, string]
  queues: number[]
  /** Modes du jeu (API en jeu et client, champ gameMode). */
  gameModes: string[]
  /** Carte : 12 Abîme hurlant, 11 Faille, 30 Arène, 21 Nexus Blitz. */
  map: number
  /** Nom du mode chez U.GG (statistiques des objets, runes, sorts et compétences). */
  ugg: string | null
  /** Nom du mode chez OP.GG (accès officiel), s'il le couvre. */
  opgg: string | null
  /** Pages de runes utilisées dans ce mode. */
  runes: boolean
  /** Augments : ceux d'ARAM Mayhem (classement U.GG par champion) ou de l'Arène. */
  augments: 'mayhem' | 'arena' | null
}

export const GAME_MODES: Record<ModeKey, GameModeInfo> = {
  aram: {
    key: 'aram',
    name: ['ARAM', 'ARAM'],
    queues: [450, 451, 452, 930, 931, 720, 721, 860, 861, 62, 63, 64, 65, 3200, 3210, 3220, 3230],
    gameModes: ['ARAM'],
    map: 12,
    ugg: 'normal_aram',
    opgg: 'aram',
    runes: true,
    augments: null
  },
  mayhem: {
    key: 'mayhem',
    name: ['ARAM Mayhem', 'ARAM: Mayhem'],
    queues: [2400, 2401, 2403, 2405, 2410, 3240, 3270],
    gameModes: ['KIWI'],
    map: 12,
    // Même carte et mêmes objets que l'ARAM : U.GG s'en sert aussi pour ce mode.
    ugg: 'normal_aram',
    opgg: 'aram',
    // Runes désactivées en ARAM Mayhem (vérifié en partie et dans l'historique).
    runes: false,
    augments: 'mayhem'
  },
  'mayhem-classic': {
    key: 'mayhem-classic',
    name: ['ARAM Mayhem « classique »', 'ARAM: Mayhem Classic-ish'],
    queues: [2450, 3280],
    gameModes: ['KIWI_JADE'],
    map: 12,
    ugg: 'normal_aram',
    opgg: 'aram',
    runes: true,
    augments: 'mayhem'
  },
  arena: {
    key: 'arena',
    name: ['Arène', 'Arena'],
    queues: [1700, 1701, 1710, 1750],
    gameModes: ['CHERRY'],
    map: 30,
    ugg: 'arena',
    opgg: null,
    runes: false,
    augments: 'arena'
  },
  arurf: {
    key: 'arurf',
    name: ['ARURF', 'ARURF'],
    queues: [900, 1010, 1011, 1012],
    gameModes: ['ARURF', 'SNOWURF'],
    map: 11,
    ugg: 'urf',
    opgg: 'urf',
    runes: true,
    augments: null
  },
  urf: {
    key: 'urf',
    name: ['URF', 'URF'],
    queues: [1900],
    gameModes: ['URF'],
    map: 11,
    ugg: 'pick_urf',
    opgg: 'urf',
    runes: true,
    augments: null
  },
  ofa: {
    key: 'ofa',
    name: ['Un pour tous', 'One for All'],
    queues: [1020],
    gameModes: ['ONEFORALL'],
    map: 11,
    ugg: 'one_for_all',
    opgg: null,
    runes: true,
    augments: null
  },
  nexus: {
    key: 'nexus',
    name: ['Nexus Blitz', 'Nexus Blitz'],
    queues: [1300],
    gameModes: ['NEXUSBLITZ'],
    map: 21,
    ugg: 'nexus_blitz',
    opgg: 'nexus_blitz',
    runes: true,
    augments: null
  }
}

/**
 * Champions à formes (identifiant Data Dragon) et numéros de leurs formes dans les parties Riot
 * (championTransform) : seul Kayn (1 Rhaast, 2 Assassin de l'ombre). U.GG publie le build de
 * chaque forme à part (« ct-overview », champion n° forme × 100 000 + clé du champion).
 */
export const FORM_TRANSFORMS: Record<string, number[]> = { Kayn: [1, 2] }

export const MODE_KEYS = Object.keys(GAME_MODES) as ModeKey[]

export const isModeKey = (x: unknown): x is ModeKey =>
  typeof x === 'string' && (MODE_KEYS as string[]).includes(x)

/**
 * Mode de la partie : d'après la file du client, sinon le mode du jeu (client ou API en jeu).
 * Null : Faille classée ou normale, ou mode sans build (Swiftplay, Mêlée, entraînement…).
 */
export function modeOf(
  queue: Partial<GameQueue> | null,
  liveGameMode?: string | null
): ModeKey | null {
  const q = Number(queue?.queueId) || 0
  if (q > 0) {
    const byQueue = MODE_KEYS.find((k) => GAME_MODES[k].queues.includes(q))
    if (byQueue) return byQueue
  }
  const g = String(queue?.gameMode || liveGameMode || '').toUpperCase()
  if (!g) return null
  return MODE_KEYS.find((k) => GAME_MODES[k].gameModes.includes(g)) ?? null
}

/** Patch des sites de statistiques (« 16_24 ») d'après une version du jeu (« 16.24.1 »). */
export function statsPatch(version: string): string | null {
  const m = /^(\d+)\.(\d+)/.exec(version)
  return m ? `${m[1]}_${m[2]}` : null
}

/** Patch précédent (« 16_24 » → « 16_23 », « 17_1 » → « 16_24 »). */
export function previousPatch(patch: string): string | null {
  const m = /^(\d+)_(\d+)$/.exec(patch)
  if (!m) return null
  const major = Number(m[1])
  const minor = Number(m[2])
  return minor > 1 ? `${major}_${minor - 1}` : `${major - 1}_24`
}
