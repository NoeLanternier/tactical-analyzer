import type { Catalog } from './catalog'
import type { ChampInfo } from './gameData'
import { ROLES, type Lane } from './role'
import { DEFAULT_POSITIONS, DEFAULT_POSITION_ROLES } from '../data/positions'

// Postes des deux équipes (depuis le 28 décembre 2026). Les cinq postes d'une équipe sont attribués
// ensemble, pas champion par champion : Trundle (31 % de ses parties en jungle) est le jungler d'une
// équipe où Yorick joue top, même si aucun des deux n'est « un jungler habituel ». Ce qui est sûr
// prime : poste attribué en sélection (alliés), poste donné par l'API en jeu, Châtiment. Pour le
// reste, la part des parties de chaque champion à chaque poste (meta.positions, mesurée par la
// collecte), à défaut les parts intégrées à l'app (data/positions, patch 16.24), et pour un
// champion absent une estimation tirée du poste de la méta chargée et des rôles du champion.

/** Joueur d'une équipe pour l'attribution des postes. */
export interface RoleMember {
  /** null : pas encore choisi (sélection des champions). */
  champ: ChampInfo | null
  /** Poste sûr : attribué en sélection (alliés) ou donné par l'API en jeu. */
  position?: Lane | null
  /** Châtiment : true ou false si les sorts sont connus, undefined sinon. */
  smite?: boolean
}

export type RoleSource = 'mesure' | 'repere' | 'estimation'

export interface RoleAssignment {
  /** Poste retenu de chaque membre (même ordre), null pour un membre pas encore choisi. */
  roles: (Lane | null)[]
  /** Probabilité de chaque poste pour chaque membre, sur toutes les attributions possibles. */
  probs: Record<Lane, number>[]
  /** Postes connus de façon sûre (poste donné, ou Châtiment pour la jungle). */
  sure: boolean[]
  /**
   * Source des parts de postes : mesurées par la collecte (méta), intégrées à l'app (repère), ou
   * estimées (au moins un champion inconnu).
   */
  source: RoleSource
}

/**
 * Châtiment chez un autre joueur que le jungler, poste donné faux (échange de postes en sélection) :
 * rares, jamais impossibles. Le Châtiment prime sur le poste donné (un jungler a toujours le
 * Châtiment, un poste échangé reste celui attribué), le poste donné sur les parts de postes du
 * champion (changer un poste en fait changer au moins deux).
 */
const SMITE_OFF = 1e-5
const POSITION_OFF = 1e-4
/** Lissage des parts de postes mesurées (parties ajoutées à chaque poste). */
const SMOOTH = 1
/** Parties minimales d'un champion pour utiliser ses parts mesurées. */
const MIN_GAMES = 20

/** Parts de postes approximatives selon les rôles Data Dragon (repli sans mesure). */
const TAG_PRIOR: Record<string, Record<Lane, number>> = {
  Marksman: { top: 0.06, jungle: 0.03, mid: 0.1, bot: 0.76, support: 0.05 },
  Support: { top: 0.04, jungle: 0.03, mid: 0.13, bot: 0.05, support: 0.75 },
  Mage: { top: 0.06, jungle: 0.06, mid: 0.6, bot: 0.06, support: 0.22 },
  Assassin: { top: 0.15, jungle: 0.3, mid: 0.5, bot: 0.02, support: 0.03 },
  Fighter: { top: 0.55, jungle: 0.32, mid: 0.08, bot: 0.01, support: 0.04 },
  Tank: { top: 0.38, jungle: 0.3, mid: 0.04, bot: 0.01, support: 0.27 }
}
const UNIFORM: Record<Lane, number> = { top: 0.2, jungle: 0.2, mid: 0.2, bot: 0.2, support: 0.2 }

const normalize = (p: Record<Lane, number>): Record<Lane, number> => {
  const total = ROLES.reduce((s, r) => s + p[r], 0)
  return Object.fromEntries(ROLES.map((r) => [r, total > 0 ? p[r] / total : 0.2])) as Record<
    Lane,
    number
  >
}

/**
 * Part des parties d'un champion à chaque poste : mesurée par la collecte (meta.positions) ; sinon
 * part au poste de la méta chargée (parties à ce poste / toutes ses parties), le reste réparti
 * selon ses rôles Data Dragon.
 */
export function championRoles(
  catalog: Catalog | null,
  champ: ChampInfo,
  /** Poste de la méta chargée (ses statistiques de champions sont celles de ce poste). */
  catalogRole: Lane | null = null
): { probs: Record<Lane, number>; source: RoleSource } {
  const fromGames = (games: Partial<Record<Lane, number>>): Record<Lane, number> | null => {
    const known = ROLES.filter((r) => games[r] !== undefined)
    const total = known.reduce((s, r) => s + (games[r] ?? 0), 0)
    if (known.length !== ROLES.length || total < MIN_GAMES) return null
    return normalize(
      Object.fromEntries(ROLES.map((r) => [r, (games[r] ?? 0) + SMOOTH])) as Record<Lane, number>
    )
  }
  const measured = catalog?.positions?.[champ.id]
  const fromMeta = measured ? fromGames(measured) : null
  if (fromMeta) return { probs: fromMeta, source: 'mesure' }
  const builtin = DEFAULT_POSITIONS[champ.id]
  const fromApp = builtin
    ? fromGames(Object.fromEntries(DEFAULT_POSITION_ROLES.map((r, i) => [r, builtin[i]])))
    : null
  if (fromApp) return { probs: fromApp, source: 'repere' }
  // Repli : rôles Data Dragon (moyenne), puis la part mesurée au poste de la méta chargée.
  const tags = champ.tags.filter((t) => TAG_PRIOR[t])
  const prior = tags.length
    ? normalize(
        Object.fromEntries(
          ROLES.map((r) => [r, tags.reduce((s, t) => s + TAG_PRIOR[t][r], 0) / tags.length])
        ) as Record<Lane, number>
      )
    : UNIFORM
  const role = catalogRole ?? catalog?.role ?? null
  const inRole = catalog?.junglerStats?.[champ.id]?.games ?? 0
  const all = catalog?.profiles?.[champ.id]?.games ?? 0
  if (!role || all < 50) return { probs: prior, source: 'estimation' }
  const share = Math.min(0.995, Math.max(0.002, inRole / all))
  const rest = ROLES.filter((r) => r !== role).reduce((s, r) => s + prior[r], 0) || 1
  return {
    probs: Object.fromEntries(
      ROLES.map((r) => [r, r === role ? share : ((1 - share) * prior[r]) / rest])
    ) as Record<Lane, number>,
    source: 'estimation'
  }
}

/** Toutes les façons de donner un poste différent à chacun des cinq joueurs (120). */
const PERMUTATIONS: Lane[][] = (() => {
  const out: Lane[][] = []
  const go = (left: Lane[], acc: Lane[]): void => {
    if (!left.length) out.push(acc)
    for (const r of left)
      go(
        left.filter((x) => x !== r),
        [...acc, r]
      )
  }
  go([...ROLES], [])
  return out
})()

/**
 * Postes d'une équipe (jusqu'à cinq joueurs) : la répartition la plus probable des cinq postes,
 * et pour chaque joueur la probabilité de chaque poste. Les joueurs pas encore choisis prennent
 * n'importe quel poste libre.
 */
export function assignTeamRoles(
  catalog: Catalog | null,
  members: RoleMember[],
  catalogRole: Lane | null = null
): RoleAssignment {
  const team = members.slice(0, 5)
  // (la source la moins sûre des champions de l'équipe)
  let source: RoleSource = 'mesure'
  const rank: Record<RoleSource, number> = { mesure: 0, repere: 1, estimation: 2 }
  const weights = team.map((m) => {
    let p: Record<Lane, number> = UNIFORM
    if (m.champ) {
      const c = championRoles(catalog, m.champ, catalogRole)
      p = c.probs
      if (rank[c.source] > rank[source]) source = c.source
    }
    const w = { ...p }
    if (m.position) for (const r of ROLES) w[r] = r === m.position ? 1 : POSITION_OFF
    if (m.smite === true) for (const r of ROLES) if (r !== 'jungle') w[r] *= SMITE_OFF
    if (m.smite === false) w.jungle *= SMITE_OFF
    return w
  })
  while (weights.length < 5) weights.push({ ...UNIFORM })
  let best = -1
  let bestPerm = PERMUTATIONS[0]
  let total = 0
  const marg = weights.map(
    () => Object.fromEntries(ROLES.map((r) => [r, 0])) as Record<Lane, number>
  )
  for (const perm of PERMUTATIONS) {
    let w = 1
    for (let i = 0; i < 5; i++) w *= weights[i][perm[i]]
    total += w
    for (let i = 0; i < 5; i++) marg[i][perm[i]] += w
    if (w > best) {
      best = w
      bestPerm = perm
    }
  }
  const probs = marg
    .slice(0, team.length)
    .map(
      (m) =>
        Object.fromEntries(ROLES.map((r) => [r, total > 0 ? m[r] / total : 0.2])) as Record<
          Lane,
          number
        >
    )
  return {
    roles: team.map((m, i) => (m.champ ? bestPerm[i] : null)),
    probs,
    sure: team.map((m, i) => !!m.position || (m.smite === true && bestPerm[i] === 'jungle')),
    source
  }
}

/**
 * Adversaire au poste donné : celui de la répartition la plus probable. Équipe incomplète
 * (sélection) : seulement s'il est probable à au moins 50 % (sinon il n'est sans doute pas encore
 * choisi) ; équipe complète : toujours.
 */
export function playerAt(
  assignment: RoleAssignment,
  members: RoleMember[],
  role: Lane
): { champ: ChampInfo; prob: number; sure: boolean } | null {
  const i = assignment.roles.indexOf(role)
  const champ = i >= 0 ? members[i]?.champ : null
  if (!champ) return null
  const complete = members.filter((m) => m.champ).length >= 5
  const prob = assignment.probs[i][role]
  if (!complete && prob < 0.5) return null
  return { champ, prob, sure: assignment.sure[i] }
}

/** Postes d'une équipe tels que l'app les affiche et les utilise. */
export interface TeamSide {
  players: { champ: ChampInfo | null; role: Lane | null; prob: number; sure: boolean }[]
  source: RoleAssignment['source']
  /** Joueur de cette équipe au poste donné (voir playerAt). */
  opponent: (role: Lane) => ChampInfo | null
}
export interface TeamRoles {
  allies: TeamSide
  enemies: TeamSide
}

export function describeTeam(
  catalog: Catalog | null,
  members: RoleMember[],
  catalogRole: Lane | null = null
): TeamSide {
  const a = assignTeamRoles(catalog, members, catalogRole)
  return {
    players: members.map((m, i) => {
      const role = a.roles[i]
      return { champ: m.champ, role, prob: role ? a.probs[i][role] : 0, sure: a.sure[i] }
    }),
    source: a.source,
    opponent: (r) => playerAt(a, members, r)?.champ ?? null
  }
}
