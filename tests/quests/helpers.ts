import dd from './fixture/dd.json'
import type { FactPlayer, GameFacts } from '../../src/renderer/src/engine/postgame'
import type { Role } from '../../src/renderer/src/engine/role'
import type { QuestChamp, QuestData, QuestItem } from '../../src/renderer/src/quests/metrics'

// Données de test : champions et objets de Data Dragon 16.23.1 (extrait), parties synthétiques.

const champs = new Map<number, QuestChamp>(dd.champions.map((c) => [c.key, c]))
const byId = new Map<string, QuestChamp>(dd.champions.map((c) => [c.id, c]))
const items = new Map<number, QuestItem & { name: string }>(
  dd.items.map((i) => [
    i.id,
    {
      name: i.name,
      boots: i.boots,
      legendary: i.legendary,
      stats: i.stats as Record<string, number>
    }
  ])
)

export const DATA: QuestData = {
  champ: (k) => champs.get(k),
  champById: (id) => byId.get(id),
  item: (id) => items.get(id)
}

export const CHAMP_IDS = new Set(dd.champions.map((c) => c.id))
export const ALL_CHAMPS = dd.champions.map((c) => c.key)

export function key(id: string): number {
  const c = byId.get(id)
  if (!c) throw new Error(`champion inconnu ${id}`)
  return c.key
}

export function itemId(name: string): number {
  for (const [id, it] of items) if (it.name === name) return id
  throw new Error(`objet inconnu ${name}`)
}

const ROLES: Role[] = ['top', 'jungle', 'mid', 'bot', 'support']
const DEFAULT_CHAMPS = [
  'Garen',
  'Warwick',
  'Ahri',
  'Jinx',
  'Leona',
  'Darius',
  'LeeSin',
  'Zed',
  'Caitlyn',
  'Thresh'
]

export interface GameOpts {
  /** Heure de la partie (ms). */
  at?: number
  /** Durée (min). */
  min?: number
  champ?: string
  role?: Role
  win?: boolean
  me?: Partial<FactPlayer>
  /** Champions des 10 joueurs (identifiants), dans l'ordre des pid. */
  champs?: string[]
  kills?: GameFacts['kills']
  killPos?: GameFacts['killPos']
  monsters?: GameFacts['monsters']
  buildings?: GameFacts['buildings']
  live?: GameFacts['live']
  items?: GameFacts['items']
  itemSource?: GameFacts['itemSource']
  gameId?: number
  /** Or total de chaque joueur à chaque minute (sinon croissance régulière). */
  goldOf?: (pid: number, minute: number) => number
  csOf?: (pid: number, minute: number) => number
}

let nextId = 1000

/**
 * Partie synthétique : le joueur local est le pid 2 (équipe bleue, 100) au poste choisi. Les autres
 * joueurs ont des statistiques moyennes.
 */
export function game(o: GameOpts = {}): GameFacts {
  const role = o.role ?? 'jungle'
  const meIdx = ROLES.indexOf(role)
  const list = [...(o.champs ?? DEFAULT_CHAMPS)]
  if (o.champ) list[meIdx] = o.champ
  const minutes = o.min ?? 30
  const win = o.win ?? true
  const players: FactPlayer[] = list.map((id, i) => {
    const team = i < 5 ? 100 : 200
    return {
      pid: i + 1,
      team,
      champ: key(id),
      role: ROLES[i % 5],
      smite: ROLES[i % 5] === 'jungle',
      win: team === 100 ? win : !win,
      k: 4,
      d: 4,
      a: 6,
      cs: 150,
      jcs: 10,
      gold: 11000,
      level: 15,
      items: [],
      phys: 8000,
      magic: 6000,
      heal: 3000,
      cc: 15,
      vision: 20,
      wards: 8,
      controlWards: 1,
      spells: [4, ROLES[i % 5] === 'jungle' ? 11 : 14]
    }
  })
  const me = players[meIdx]
  Object.assign(me, o.me ?? {})
  const frames: number[][][] = []
  for (let m = 0; m <= minutes; m++)
    frames.push(
      players.map((p) => [
        o.goldOf ? o.goldOf(p.pid, m) : 500 + 350 * m,
        300,
        o.csOf ? o.csOf(p.pid, m) : 6 * m,
        Math.min(18, 1 + Math.floor(m / 2))
      ])
    )
  return {
    v: 1,
    gameId: o.gameId ?? nextId++,
    createdAt: o.at ?? Date.UTC(2026, 11, 10, 18, 0),
    duration: minutes * 60,
    queueId: 420,
    version: '16.24.1',
    me: me.pid,
    role,
    perks: null,
    players,
    frames,
    items: o.items ?? [],
    kills: o.kills ?? [],
    monsters: o.monsters ?? [],
    ...(o.itemSource ? { itemSource: o.itemSource } : {}),
    ...(o.killPos ? { killPos: o.killPos } : {}),
    ...(o.buildings ? { buildings: o.buildings } : {}),
    ...(o.live ? { live: o.live } : {})
  }
}

/** Heure (ms, heure locale) d'un jour et d'une heure. */
export const at = (y: number, mo: number, d: number, h = 18, mi = 0): number =>
  new Date(y, mo - 1, d, h, mi).getTime()
