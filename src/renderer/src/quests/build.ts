import type { Role } from '../engine/role'
import type { Cond, Op, PlaylistId, Quest, Scope, Tier, Txt } from './types'

// Écriture compacte des quêtes : conditions sous forme de texte (« k>=10 d<=3 win »), vérifiées
// par les tests (mesures existantes, seuils plausibles).

const OPS: Op[] = ['>=', '<=', '!=', '=']

/** « k>=10 d<=3 win » → conditions. « win » / « loss » : victoire / défaite. */
export function parseConds(text: string): Cond[] {
  const out: Cond[] = []
  for (const tok of text.trim().split(/\s+/).filter(Boolean)) {
    if (tok === 'win') {
      out.push(['win', '=', 1])
      continue
    }
    if (tok === 'loss') {
      out.push(['win', '=', 0])
      continue
    }
    const op = OPS.find((o) => tok.includes(o))
    if (!op) throw new Error(`Condition illisible : ${tok}`)
    const [m, v] = tok.split(op)
    const value = Number(v)
    if (!m || !Number.isFinite(value)) throw new Error(`Condition illisible : ${tok}`)
    out.push([m, op, value])
  }
  return out
}

export interface QuestOpts {
  /** Nombre de parties (portée « game »). */
  n?: number
  streak?: number
  day?: number
  sum?: [string, number]
  distinct?: ['champ' | 'tag' | 'role' | 'ks', number]
  quests?: [PlaylistId, number]
  champ?: string | string[]
  notChamp?: string | string[]
  tag?: string | string[]
  role?: Role | Role[]
  cursed?: boolean
  secret?: boolean
  after?: string
  title?: Txt
}

const list = <T>(x: T | T[] | undefined): T[] | undefined =>
  x === undefined ? undefined : Array.isArray(x) ? x : [x]

export function q(
  id: string,
  pl: PlaylistId,
  tier: Tier,
  name: Txt,
  lore: Txt,
  conds: string,
  o: QuestOpts = {}
): Quest {
  const scope: Scope = o.streak
    ? { kind: 'streak', n: o.streak }
    : o.day
      ? { kind: 'day', n: o.day }
      : o.sum
        ? { kind: 'sum', metric: o.sum[0], n: o.sum[1] }
        : o.distinct
          ? { kind: 'distinct', of: o.distinct[0], n: o.distinct[1] }
          : o.quests
            ? { kind: 'quests', pl: o.quests[0], n: o.quests[1] }
            : { kind: 'game', n: o.n ?? 1 }
  const quest: Quest = { id, pl, tier, name, lore, conds: parseConds(conds), scope }
  const champs = list(o.champ)
  const notChamps = list(o.notChamp)
  const tags = list(o.tag)
  const roles = list(o.role)
  if (champs) quest.champs = champs
  if (notChamps) quest.notChamps = notChamps
  if (tags) quest.tags = tags
  if (roles) quest.roles = roles
  if (o.cursed) quest.cursed = true
  if (o.secret) quest.secret = true
  if (o.after) quest.after = o.after
  if (o.title) quest.title = o.title
  return quest
}

/** Défi signature d'un champion. */
export function sig(
  id: string,
  champ: string | string[],
  tier: Tier,
  name: Txt,
  lore: Txt,
  conds: string,
  o: QuestOpts = {}
): Quest {
  return q(`sig_${id}`, 'signature', tier, name, lore, conds, { ...o, champ })
}
