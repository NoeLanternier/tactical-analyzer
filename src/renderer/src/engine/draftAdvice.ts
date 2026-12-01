import type { ChampionPool, DraftState } from '../../../shared/types'
import type { Catalog, JunglerStat } from './catalog'
import type { ChampInfo, GameData } from './gameData'
import { analyzeThreat, profileOf } from './threat'
import { CONTEXT_LABEL, contextWeights } from './variants'
import type { SituationContext } from '../data/junglers'
import { fmtNumber, fmtPct, tr } from '../../../shared/i18n'
import { tw } from './tuning'
import { DEFAULT_PRIORS, clamp, logit, shrunk as bayes, sigmoid } from './stats'
import { isMode, type Role } from './role'
import { MODES, type ModeKey } from '../../../shared/modes'

// Conseils de pick et de ban pour le poste joué, à partir des statistiques du patch :
// - taux de victoire de chaque champion à ce poste ;
// - affrontement avec l'adversaire direct, s'il est connu ;
// - taux de victoire avec chaque allié et contre chaque adversaire déjà choisis ;
// - composition adverse, risque d'être contré quand l'adversaire direct n'est pas encore choisi ;
// - équilibre de la composition, maîtrise du joueur et ses propres résultats (bilans).
//
// Chaque écart est lissé avec la force mesurée par la collecte pour ce type de statistique (voir
// stats.ts) : un affrontement à 44 % sur 60 parties ne vaut pas −6 points mais environ −0,4. Les
// synergies entre deux champions précis, que les données ne permettent pas de distinguer du hasard
// à ce volume de parties, ne pèsent presque rien tant que cela reste vrai.

/** Effet d'un critère sur le taux de victoire estimé d'un pick, en points (0,01 = 1 point). */
export interface PickFactor {
  kind:
    | 'meta'
    | 'vs'
    | 'allies'
    | 'enemies'
    | 'comp'
    | 'blind'
    | 'team'
    | 'mastery'
    | 'personal'
    | 'data'
  points: number
}

export interface PickAdvice {
  champ: ChampInfo
  /** Taux de victoire estimé dans cette draft (lissé). */
  winRate: number
  score: number
  /** Raisons, la première étant le taux de victoire global du champion. */
  reasons: string[]
  inPool: boolean
  /** Jungler adverse inconnu : sûr ou risqué de le choisir maintenant (null = rien à signaler). */
  blind: 'safe' | 'risky' | null
  /** Moins de 200 parties ce patch : estimation peu fiable. */
  lowData: boolean
  /** Effet de chaque critère. */
  factors: PickFactor[]
  /** Parties du patch et part des parties jungle. */
  games: number
  pickRate: number
  /** Rang dans le classement complet (1 = meilleur). */
  rank: number
  /** Modes tirés au hasard : champion sur le banc (à prendre), ou ton champion actuel. */
  bench?: boolean
  current?: boolean
}

export interface BanAdvice {
  champ: ChampInfo
  /** Gain de taux de victoire attendu du ban (0,001 = 0,1 point) : chance × cost. */
  score: number
  /** Probabilité que l'adversaire le prenne (à ton poste, ou ailleurs si c'est ce qui compte). */
  chance: number
  /** Ce qu'il te coûte quand l'adversaire le prend (0,01 = 1 point de taux de victoire). */
  cost: number
  reasons: string[]
  banRate: number | null
  winRate: number
}

export interface DraftAdvice {
  /** Sélection : tes champions et les meilleurs choix hors de tes champions. */
  picks: PickAdvice[]
  /** Classement complet des junglers jouables dans cette draft. */
  ranking: PickAdvice[]
  bans: BanAdvice[]
  banRanking: BanAdvice[]
  /** Ton champion survolé ou choisi, et son rang (null si aucun). */
  myPick: PickAdvice | null
  /** Jungler adverse supposé parmi les choix adverses (null tant qu'il n'est pas choisi). */
  enemyJungler: ChampInfo | null
  /** Nombre d'alliés (sur 4) et d'adversaires (sur 5) déjà choisis. */
  known: { allies: number; enemies: number }
  /** Mode de la partie (null : Faille de l'invocateur). */
  mode: ModeKey | null
  /**
   * Modes tirés au hasard : ce que vaut une relance en moyenne (champion tiré parmi les tiens), et
   * le gain par rapport à ton champion actuel (null : pas de relance possible).
   */
  reroll: { winRate: number; gain: number } | null
}

/** Résultats du joueur par champion (bilans d'après-partie). */
export type PersonalRecord = Map<string, { games: number; wins: number }>

const pct = (x: number): string => fmtPct(x, 1)
const pts = (x: number): string => `${x > 0 ? '+' : '−'}${fmtNumber(Math.abs(x) * 100, 1)}`

/**
 * Lissage du taux de victoire d'un champion à ce poste (bayésien empirique) : les écarts réels entre
 * champions sont petits (≈ 1,5 point d'écart-type) face au hasard de quelques dizaines de parties.
 * Le nombre de parties « a priori » est mesuré sur la méta (méthode des moments), borné ici.
 */
export function shrinkPrior(stats: Record<string, JunglerStat>): { mean: number; k: number } {
  const rows = Object.values(stats).filter((s) => s.games >= 100)
  const total = rows.reduce((t, s) => t + s.games, 0)
  if (rows.length < 10 || total === 0) return { mean: 0.5, k: 600 }
  const mean = rows.reduce((t, s) => t + s.games * s.winRate, 0) / total
  const observed = rows.reduce((t, s) => t + s.games * (s.winRate - mean) ** 2, 0) / total
  const noise = (rows.length * mean * (1 - mean)) / total
  const between = Math.max(observed - noise, 0.0001)
  return { mean, k: clamp((mean * (1 - mean)) / between, 200, 2500) }
}

/**
 * Effet de la maîtrise sur le taux de victoire, en points : un champion jamais joué coûte environ
 * 2 points, un champion très joué en rapporte jusqu'à 1,5 (règle générale, non mesurée ici : les
 * parties collectées ne donnent pas la maîtrise des joueurs).
 */
export function masteryEffect(points: number): number {
  if (points <= 0) return -0.02
  return clamp(0.0075 * Math.log10(points / 10000), -0.02, 0.015)
}
/** Force du lissage de tes propres résultats sur un champion (parties a priori). */
const PERSONAL_K = 120
/** En dessous : estimation peu fiable, pick moins sûr. */
const LOW_DATA_GAMES = 200
/** Effet maximal de la composition adverse (toute l'équipe connue), en points. */
const COMP_CAP = 0.025
/** Effet cumulé maximal des alliés et adversaires, en points de taux de victoire. */
const PAIR_CAP = 0.06
/** Effet maximal de l'équilibre de l'équipe (dégâts, ligne de front), en points. */
const FIT_CAP = 0.02
/** Part de la valeur d'un ban hors de ton poste (un coéquipier aurait pu prendre ce champion). */
const OTHER_ROLE_BAN = 0.25
/** Part des parties où l'adversaire choisit un contre quand on se dévoile tôt. */
const COUNTER_PICK_RATE = 0.35

/** Part des parties d'un champion jouées en jungle (null si inconnue). */
function jungleShare(catalog: Catalog, c: ChampInfo): number | null {
  const jungle = catalog.junglerStats?.[c.id]?.games ?? 0
  const all = catalog.profiles?.[c.id]?.games ?? 0
  if (all < 50) return null
  return Math.min(1, jungle / all)
}

/**
 * Jungler adverse parmi les champions adverses visibles : celui qui joue le plus souvent jungle.
 * Tant qu'aucun d'eux n'est un jungler habituel, il est considéré comme pas encore choisi.
 */
export function findEnemyJungler(catalog: Catalog, enemies: ChampInfo[]): ChampInfo | null {
  const stats = catalog.junglerStats ?? {}
  const candidates = enemies.filter((c) => (stats[c.id]?.games ?? 0) >= 100)
  if (!candidates.length) return null
  const shares = candidates.map((c) => ({ c, share: jungleShare(catalog, c) }))
  if (shares.some((x) => x.share !== null)) {
    const best = shares
      .filter((x) => x.share !== null && x.share >= 0.35)
      .sort((a, b) => b.share! - a.share!)[0]
    return best?.c ?? null
  }
  return candidates.sort((a, b) => (stats[b.id]?.games ?? 0) - (stats[a.id]?.games ?? 0))[0]
}

interface PairEffect {
  champ: ChampInfo
  ally: boolean
  /** Écart propre à ce champion (lissé, en points), effet général du partenaire retiré. */
  delta: number
  games: number
}

/**
 * Écart propre d'une paire [parties, taux] : ce qui reste du taux observé une fois retirés le
 * niveau du champion et l'effet général du partenaire, lissé selon le nombre de parties (points).
 */
function interaction(
  pair: [number, number] | undefined,
  base: number,
  general: number,
  k: number
): number {
  if (!pair) return 0
  return (pair[0] / (pair[0] + k)) * (pair[1] - base - general)
}

export function computeDraftAdvice(
  gd: GameData,
  catalog: Catalog,
  draft: DraftState,
  pool: ChampionPool | null,
  personal: PersonalRecord | null = null,
  /** Poste ou mode joué (modes : pas de voie, et champions tirés au hasard en ARAM). */
  role: Role | null = null
): DraftAdvice {
  const stats = catalog.junglerStats ?? {}
  const mode = isMode(role) ? role : null
  const allRandom = !!mode && MODES[mode].allRandom
  const taken = new Set([...draft.allyIds, ...draft.enemyIds, ...draft.bannedIds])
  const owned = new Set(pool?.owned ?? [])
  const masteryOf = new Map((pool?.mastery ?? []).map((m) => [m.championId, m.points]))
  const totalGames = Object.values(stats).reduce((s, j) => s + j.games, 0) || 1

  // Champions du poste : statistiques du patch (un champion sans statistiques à ce poste n'est pas
  // classé), sinon base de builds (méta absente).
  const statIds = Object.keys(stats)
  const jungleIds = new Set(statIds.length >= 20 ? statIds : [...statIds, ...catalog.builds.keys()])
  const junglers = [...jungleIds]
    .map((id) => gd.championsById.get(id))
    .filter((c): c is ChampInfo => !!c)

  const toChamps = (ids: number[]): ChampInfo[] =>
    ids.map((k) => gd.champions.get(k)).filter((c): c is ChampInfo => !!c)
  const enemies = toChamps(draft.enemyIds)
  const allies = toChamps(draft.allyIds)
  // Modes : pas d'adversaire direct (pas de voie).
  const enemyJungler = mode ? null : findEnemyJungler(catalog, enemies)
  const otherEnemies = enemies.filter((c) => c !== enemyJungler)

  // Équilibre de dégâts et ligne de front de l'équipe alliée.
  const allyProfiles = allies.map((c) => profileOf(c, catalog.profiles))
  const allyAp = allyProfiles.length
    ? allyProfiles.reduce((s, p) => s + p.ap, 0) / allyProfiles.length
    : 0.5
  const allyFront = allyProfiles.reduce((s, p) => s + p.tank, 0)
  // Profils mesurés bruts (part de dégâts magiques, rang de résistance…), tels que publiés.
  const measuredOf = (c: ChampInfo): { ap: number; tank: number } | null => {
    const m = catalog.profiles?.[c.id]
    return m && m.games >= 30 ? m : null
  }
  const allyMeasured = allies.map(measuredOf).filter((m): m is NonNullable<typeof m> => !!m)

  // Junglers adverses encore possibles (ni choisis ni bannis), avec leur fréquence.
  const openEnemyJunglers =
    mode || enemyJungler || enemies.length >= 5
      ? []
      : junglers.filter((c) => !taken.has(c.key) && (stats[c.id]?.games ?? 0) >= 150)

  // Effet « général » d'un allié ou d'un adversaire, commun à tous les champions du poste (un
  // champion fort fait gagner son équipe et perdre ses adversaires, quel que soit ton pick) : il
  // ne distingue aucun pick. On le retire pour ne garder que l'écart propre à chaque champion
  // (synergie, affrontement) : c'est le seul qui se retrouve sur les parties suivantes.
  const prior = shrinkPrior(stats)
  const P = catalog.priors ?? DEFAULT_PRIORS
  const baseOf = (j: JunglerStat): number => bayes(j.games, j.winRate, prior.mean, prior.k)
  const generalCache = new Map<string, number>()
  const general = (champ: ChampInfo, side: 'vs' | 'with' | 'against'): number => {
    const key = `${side}:${champ.id}`
    const cached = generalCache.get(key)
    if (cached !== undefined) return cached
    let weight = 0
    let sum = 0
    for (const j of Object.values(stats)) {
      const pair = j[side][champ.id]
      if (!pair) continue
      weight += pair[0]
      sum += pair[0] * (pair[1] - baseOf(j))
    }
    const value = weight > 0 ? sum / weight : 0
    generalCache.set(key, value)
    return value
  }

  // Pool du joueur : ses junglers les plus maîtrisés. Modes tirés au hasard : seulement ton
  // champion et ceux du banc (on peut les prendre sans les posséder).
  const options = new Set(allRandom ? [draft.localChampId, ...draft.benchIds] : [])
  const playable = allRandom
    ? [...options].map((k) => gd.champions.get(k)).filter((c): c is ChampInfo => !!c)
    : junglers.filter((c) => (owned.size === 0 || owned.has(c.key)) && !taken.has(c.key))
  const byMastery = junglers
    .filter((c) => (masteryOf.get(c.key) ?? 0) > 0)
    .sort((a, b) => (masteryOf.get(b.key) ?? 0) - (masteryOf.get(a.key) ?? 0))
    .slice(0, 8)
  const poolIds = new Set(byMastery.map((c) => c.key))

  // Composition adverse visible (profils mesurés) : poids des contextes « équipe très AP, très AD,
  // soins, résistante, contrôles » pour le taux de victoire de chaque jungler dans ces contextes.
  const knownEnemies = otherEnemies.length + (enemyJungler ? 1 : 0)
  const ctxWeights =
    knownEnemies >= 2
      ? contextWeights(analyzeThreat(gd, draft.enemyIds, [], null, null, catalog.profiles))
      : {}
  // Écart moyen de tous les champions dans chaque contexte : certains contextes sont liés à l'issue
  // de la partie (une équipe adverse qui soigne beaucoup est souvent une équipe qui gagne), et tous
  // les champions y ont un taux bas. Seul l'écart propre au champion compte.
  const ctxMean: Partial<Record<SituationContext, number>> = {}
  for (const ctx of Object.keys(ctxWeights) as SituationContext[]) {
    let w = 0
    let sum = 0
    for (const j of Object.values(stats)) {
      const cell = j.contexts?.[ctx]
      if (!cell) continue
      w += cell[0]
      sum += cell[0] * (cell[1] - baseOf(j))
    }
    ctxMean[ctx] = w > 0 ? sum / w : 0
  }
  const compShift = (s: JunglerStat, base: number): { shift: number; best: string | null } => {
    let sum = 0
    let weightSum = 0
    let best: { label: string; value: number } | null = null
    for (const [ctx, w] of Object.entries(ctxWeights) as [SituationContext, number][]) {
      const cell = s.contexts?.[ctx]
      if (!cell || w <= 0) continue
      const own = interaction(cell, base, ctxMean[ctx] ?? 0, P.comp)
      sum += w * own
      weightSum += w
      const label = CONTEXT_LABEL[ctx]
      if (label && Math.abs(w * own) > (best ? Math.abs(best.value) : 0.008))
        best = { label: `${tr(label[0], label[1])} (${pts(own)} pts)`, value: w * own }
    }
    // Équipe adverse incomplète : effet proportionnel aux adversaires connus.
    const shift = (sum / Math.max(1, weightSum)) * Math.min(1, knownEnemies / 5)
    return { shift: clamp(shift, -COMP_CAP, COMP_CAP), best: best?.label ?? null }
  }

  // Risque d'être contré quand l'adversaire direct n'est pas encore choisi : perte moyenne face à
  // ses trois pires affrontements connus (écart propre au champion), et part des adversaires
  // possibles dont l'affrontement est connu. Un champion peu joué n'a presque aucun affrontement mesuré : il prend le risque moyen du
  // poste plutôt qu'aucun risque.
  const blindOf = (
    c: ChampInfo,
    s: JunglerStat | undefined,
    base: number
  ): { loss: number; coverage: number; counters: ChampInfo[] } => {
    if (!openEnemyJunglers.length) return { loss: 0, coverage: 1, counters: [] }
    const known = s
      ? openEnemyJunglers
          .filter((e) => e.id !== c.id && (s.vs[e.id]?.[0] ?? 0) >= 15)
          .map((e) => ({ e, wr: base + interaction(s.vs[e.id], base, general(e, 'vs'), P.vs) }))
      : []
    const coverage =
      known.reduce((t, x) => t + (stats[x.e.id]?.games ?? 0), 0) /
      Math.max(
        1,
        openEnemyJunglers.reduce((t, e) => t + (stats[e.id]?.games ?? 0), 0)
      )
    const counters = known.filter((x) => x.wr <= base - 0.008).sort((a, b) => a.wr - b.wr)
    const worst = counters.slice(0, 3)
    const loss = worst.length ? base - worst.reduce((t, x) => t + x.wr, 0) / worst.length : 0
    return { loss, coverage, counters: counters.map((x) => x.e) }
  }
  const covered = openEnemyJunglers.length
    ? junglers
        .map((c) => {
          const s = stats[c.id]
          return s && s.games >= 300 ? blindOf(c, s, baseOf(s)) : null
        })
        .filter((x): x is NonNullable<typeof x> => !!x && x.coverage >= 0.6)
    : []
  const meanBlindLoss = covered.length
    ? covered.reduce((t, x) => t + x.loss, 0) / covered.length
    : 0

  const scorePick = (c: ChampInfo): PickAdvice => {
    const s: JunglerStat | undefined = stats[c.id]
    const reasons: string[] = []
    const factors: PickFactor[] = []
    const base = s ? baseOf(s) : prior.mean
    // Force du champion : taux du patch ramené vers la moyenne selon le nombre de parties (lissage
    // bayésien empirique, comme la collecte), puis multiplié par son coefficient mesuré chaque nuit
    // sur les parties du lendemain (tactique-meta, src/tuning.mjs) : selon le poste, l'écart de
    // force prédit plus ou moins la victoire (support : nettement moins que son écart).
    let z = logit(clamp(prior.mean + tw(catalog.tuning, 'pick') * (base - prior.mean), 0.05, 0.95))
    // Chaque critère est noté par son effet en points de taux de victoire.
    let last = sigmoid(z)
    const factor = (kind: PickFactor['kind']): void => {
      const now = sigmoid(z)
      if (Math.abs(now - last) >= 0.002) factors.push({ kind, points: now - last })
      last = now
    }
    if (Math.abs(last - prior.mean) >= 0.002)
      factors.push({ kind: 'meta', points: last - prior.mean })
    last = sigmoid(z)
    reasons.push(
      s
        ? tr(
            `${pct(s.winRate)} sur ${fmtNumber(s.games)} parties`,
            `${pct(s.winRate)} over ${fmtNumber(s.games)} games`
          )
        : tr('pas de statistiques ce patch', 'no stats this patch')
    )

    // Adversaire direct connu : écart propre à ce champion face à lui (sa force générale, la même
    // pour tous les picks, n'entre pas dans le classement).
    if (s && enemyJungler && s.vs[enemyJungler.id]) {
      const [g, vsWr] = s.vs[enemyJungler.id]
      const before = sigmoid(z)
      const own = interaction(s.vs[enemyJungler.id], base, general(enemyJungler, 'vs'), P.vs)
      z = logit(clamp(before + tw(catalog.tuning, 'vs') * own, 0.05, 0.95))
      factor('vs')
      // L'effet retenu (lissé) et le taux observé qui le fonde.
      const effect = sigmoid(z) - before
      if (g >= 20 && Math.abs(effect) >= 0.003)
        reasons.push(
          tr(
            `contre ${enemyJungler.label} : ${pts(effect)} pt par rapport aux autres champions (${pct(vsWr)} sur ${g} parties)`,
            `vs ${enemyJungler.label}: ${pts(effect)} pt relative to other champions (${pct(vsWr)} over ${g} games)`
          )
        )
    }

    // Alliés et adversaires déjà choisis.
    let blind: PickAdvice['blind'] = null
    if (s) {
      const effects: PairEffect[] = []
      const effect = (champ: ChampInfo, side: 'with' | 'against'): void => {
        const pair = s[side][champ.id]
        if (!pair) return
        const delta = interaction(pair, base, general(champ, side), P[side])
        effects.push({ champ, ally: side === 'with', delta, games: pair[0] })
      }
      for (const a of allies) effect(a, 'with')
      for (const e of otherEnemies) effect(e, 'against')
      const withSum = effects.filter((x) => x.ally).reduce((t, x) => t + x.delta, 0)
      const againstSum = effects.filter((x) => !x.ally).reduce((t, x) => t + x.delta, 0)
      // Effet cumulé plafonné, réparti entre alliés et adversaires.
      const sum = withSum + againstSum
      const capped = clamp(sum, -PAIR_CAP, PAIR_CAP)
      const scale = (sum !== 0 ? capped / sum : 0) * tw(catalog.tuning, 'pairs')
      z = logit(clamp(sigmoid(z) + withSum * scale, 0.05, 0.95))
      factor('allies')
      z = logit(clamp(sigmoid(z) + againstSum * scale, 0.05, 0.95))
      factor('enemies')
      const notable = effects
        .map((x) => ({ ...x, points: x.delta }))
        .filter((x) => x.games >= 30 && Math.abs(x.points) >= 0.005)
        .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
        .slice(0, 3)
      for (const x of notable) {
        const p = pts(x.points)
        reasons.push(
          x.ally
            ? x.points > 0
              ? tr(`bon avec ${x.champ.label} (${p} pts)`, `good with ${x.champ.label} (${p} pts)`)
              : tr(
                  `moins bon avec ${x.champ.label} (${p} pts)`,
                  `weaker with ${x.champ.label} (${p} pts)`
                )
            : x.points > 0
              ? tr(
                  `fort contre ${x.champ.label} (${p} pts)`,
                  `strong vs ${x.champ.label} (${p} pts)`
                )
              : tr(
                  `souffre contre ${x.champ.label} (${p} pts)`,
                  `struggles vs ${x.champ.label} (${p} pts)`
                )
        )
      }

      // Composition adverse : taux de victoire mesuré face à ce type d'équipe.
      // (coefficient mesuré chaque nuit, comme les autres critères.)
      const comp = compShift(s, base)
      const compShiftW = tw(catalog.tuning, 'comp') * comp.shift
      if (compShiftW !== 0) {
        z = logit(clamp(sigmoid(z) + compShiftW, 0.05, 0.95))
        factor('comp')
        if (comp.best && Math.abs(compShiftW) >= 0.006) reasons.push(comp.best)
      }
    }

    // Adversaire direct pas encore choisi : risque qu'il prenne un contre (risque moyen du poste
    // pour la part des affrontements inconnus).
    if (openEnemyJunglers.length) {
      const risk = blindOf(c, s, base)
      const cov = Math.min(1, risk.coverage / 0.6)
      // (affrontements : même coefficient mesuré que l'adversaire direct.)
      const loss = tw(catalog.tuning, 'vs') * (cov * risk.loss + (1 - cov) * meanBlindLoss)
      if (loss > 0) {
        z = logit(clamp(sigmoid(z) - COUNTER_PICK_RATE * loss, 0.05, 0.95))
        factor('blind')
      }
      if (risk.counters.length && risk.loss >= 0.012) {
        blind = 'risky'
        const names = risk.counters
          .slice(0, 2)
          .map((x) => x.label)
          .join(', ')
        reasons.push(tr(`contré par ${names}`, `countered by ${names}`))
      } else if (risk.coverage >= 0.6 && risk.loss < 0.004) {
        blind = 'safe'
        reasons.push(tr('peu de contres', 'few counters'))
      }
    }

    // Composition de l'équipe (dégâts, ligne de front).
    let fit = 0
    const p = profileOf(c, catalog.profiles)
    const F = catalog.fit
    if (F) {
      // Mesuré par la collecte sur les paires d'alliés : ressembler à ses alliés coûte (une équipe
      // tout magique ou tout physique, une deuxième ligne de front), les compléter rapporte.
      // (profils mesurés bruts, ceux sur lesquels la collecte a mesuré l'effet.)
      const mine = measuredOf(c)
      let apPart = 0
      let tankPart = 0
      for (const a of mine ? allyMeasured : []) {
        apPart += F.ap * (mine!.ap - F.center.ap[0]) * (a.ap - F.center.ap[1])
        tankPart += F.tank * (mine!.tank - F.center.tank[0]) * (a.tank - F.center.tank[1])
      }
      fit = clamp(apPart + tankPart, -FIT_CAP, FIT_CAP) * tw(catalog.tuning, 'fit')
      const magic = !!mine && mine.ap >= F.center.ap[0]
      if (apPart >= 0.005)
        reasons.push(
          magic
            ? tr('apporte les dégâts magiques qui manquent', 'adds the missing magic damage')
            : tr('apporte les dégâts physiques qui manquent', 'adds the missing physical damage')
        )
      else if (apPart <= -0.005)
        reasons.push(
          magic
            ? tr('équipe déjà très magique', 'team already heavy on magic damage')
            : tr('équipe déjà très physique', 'team already heavy on physical damage')
        )
      if (tankPart >= 0.004 && mine && mine.tank >= F.center.tank[0])
        reasons.push(tr('ligne de front pour l’équipe', 'frontline for the team'))
    } else if (allies.length >= 2) {
      // Méta sans mesure de l'équilibre : règle générale.
      if (allyAp < 0.3 && p.ap >= 0.6) {
        fit += 0.012
        reasons.push(
          tr('apporte les dégâts magiques qui manquent', 'adds the missing magic damage')
        )
      } else if (allyAp > 0.7 && p.ap <= 0.4) {
        fit += 0.012
        reasons.push(
          tr('apporte les dégâts physiques qui manquent', 'adds the missing physical damage')
        )
      } else if ((allyAp < 0.3 && p.ap <= 0.3) || (allyAp > 0.7 && p.ap >= 0.7)) {
        fit -= 0.008
      }
      if (allyFront < 0.6 && p.tank >= 0.6) {
        fit += 0.008
        reasons.push(tr('ligne de front pour l’équipe', 'frontline for the team'))
      }
    }

    // Tes propres résultats sur ce champion à ce poste, lissés : 10 victoires sur 16 parties valent
    // environ +1,5 point, pas +12.
    let mine = 0
    const rec = personal?.get(c.id)
    if (rec && rec.games >= 3) {
      const est = sigmoid(z)
      mine = bayes(rec.games, rec.wins / rec.games, est, PERSONAL_K) - est
      if (rec.games >= 5)
        reasons.push(
          tr(
            `tes parties : ${rec.wins} V – ${rec.games - rec.wins} D`,
            `your games: ${rec.wins} W – ${rec.games - rec.wins} L`
          )
        )
    }

    // Maîtrise : seulement si celle du joueur est connue (client connecté).
    const mastery = masteryOf.get(c.key) ?? 0
    const comfort = masteryOf.size > 0 ? masteryEffect(mastery) : 0
    if (mastery >= 50000)
      reasons.push(
        tr(
          `${Math.round(mastery / 1000)} k points de maîtrise`,
          `${Math.round(mastery / 1000)}k mastery points`
        )
      )
    const winRate = sigmoid(z)
    // Peu de parties à ce poste : signalé (lowData), sans malus. Le lissage ramène déjà le taux d'un
    // champion peu joué vers la moyenne, et le réglage mesure ce poids ; le malus d'avant (jusqu'à
    // −1 point sous 200 parties, règle écrite à la main) pénalisait deux fois.
    const games = s?.games ?? 0
    if (Math.abs(fit) >= 0.002) factors.push({ kind: 'team', points: fit })
    if (Math.abs(comfort) >= 0.002) factors.push({ kind: 'mastery', points: comfort })
    if (Math.abs(mine) >= 0.002) factors.push({ kind: 'personal', points: mine })
    return {
      champ: c,
      winRate,
      score: winRate + fit + comfort + mine,
      reasons,
      factors,
      inPool: poolIds.has(c.key),
      blind,
      lowData: games < LOW_DATA_GAMES,
      games: s?.games ?? 0,
      pickRate: s ? s.games / totalGames : 0,
      rank: 0
    }
  }

  // Classement complet des junglers jouables dans cette draft.
  const ranking = playable
    .map(scorePick)
    .sort((a, b) => b.score - a.score)
    .map((x, i) => ({ ...x, rank: i + 1 }))
  // Sélection : tes champions (jusqu'à 5), puis les meilleurs choix de la draft hors de tes
  // champions s'ils dépassent ton meilleur choix (jusqu'à 3).
  // (comparés sur le score, qui tient compte de ta maîtrise : un champion que tu ne joues pas doit
  // être nettement meilleur pour être proposé.)
  if (allRandom)
    for (const x of ranking) {
      x.current = x.champ.key === draft.localChampId
      x.bench = !x.current
    }
  const fromPool = ranking.filter((x) => x.inPool).slice(0, 5)
  const bestMine = fromPool[0]?.score ?? 0
  const outside = ranking
    .filter((x) => !x.inPool && x.games >= 150 && x.score - bestMine >= 0.005)
    .slice(0, 3)
  const picks = allRandom
    ? ranking
    : fromPool.length
      ? [...fromPool, ...outside].sort((a, b) => b.score - a.score)
      : ranking.slice(0, 8)

  // Relance : un champion tiré parmi les tiens (possédés), en moyenne. Le champion actuel part
  // alors sur le banc (un allié peut le prendre).
  let reroll: DraftAdvice['reroll'] = null
  if (allRandom && draft.rerolls > 0) {
    const current = ranking.find((x) => x.current)
    const drawable = junglers.filter(
      (c) => (owned.size === 0 || owned.has(c.key)) && !taken.has(c.key) && !options.has(c.key)
    )
    if (current && drawable.length >= 10) {
      const scores = drawable.map((c) => scorePick(c).score)
      const mean = scores.reduce((t, x) => t + x, 0) / scores.length
      reroll = { winRate: mean, gain: mean - current.score }
    }
  }

  // Bans. Bannir un champion le retire aux deux équipes : le ban ne rapporte que si l'adversaire
  // l'aurait pris et pas ton équipe. D'où :
  // - à ton poste (c'est toi qui joues ce poste dans ton équipe, et tu ne le prendras pas) : les
  //   champions souvent joués, forts, et surtout ceux qui battent ton champion ou tes champions
  //   principaux ;
  // - aux autres postes : les champions très présents et forts, comptés pour une part seulement
  //   (un coéquipier aurait pu le prendre aussi).
  // La valeur d'un ban est le gain de taux de victoire attendu : probabilité que l'adversaire le
  // prenne × ce qu'il te coûte. On ne propose jamais de bannir un de tes propres champions.
  const myPick = draft.localChampId ? gd.champions.get(draft.localChampId) : undefined
  const myTop = byMastery.filter((c) => c.key !== myPick?.key).slice(0, 3)
  const targets: { champ: ChampInfo; weight: number }[] = [
    ...(myPick ? [{ champ: myPick, weight: 1 }] : []),
    ...myTop.map((champ, rank) => ({ champ, weight: [0.5, 0.3, 0.2][rank] * (myPick ? 0.4 : 1) }))
  ]
  const targetWeight = targets.reduce((t, x) => t + x.weight, 0) || 1
  const threats = catalog.threats ?? {}
  const threatGames = catalog.threatGames ?? 0
  const banCandidates = new Set([
    ...junglers.filter((c) => (stats[c.id]?.games ?? 0) >= 50).map((c) => c.id),
    ...Object.keys(threats)
  ])
  const banRanking: BanAdvice[] = [...banCandidates]
    .map((id) => gd.championsById.get(id))
    .filter((c): c is ChampInfo => !!c)
    .filter((c) => !taken.has(c.key) && !poolIds.has(c.key) && c.key !== myPick?.key)
    .map((c) => {
      const s: JunglerStat | undefined = stats[c.id]
      const threat = threats[c.id]
      const reasons: string[] = []
      const banRate = threat?.[2] ?? s?.banRate ?? null
      // Champion souvent banni par les autres : quand il passe, il est pris plus souvent.
      const open = 1 / (1 - Math.min(0.6, banRate ?? 0))

      // À ton poste : probabilité de l'affronter, sa force, et ce qu'il fait à tes champions.
      let laneValue = 0
      let laneCost = 0
      const laneShare = s && s.games >= 50 ? Math.min(0.6, (s.games / totalGames) * open) : 0
      if (s && laneShare > 0) {
        // (force et affrontement avec leurs coefficients mesurés, comme pour les picks.)
        const strength = tw(catalog.tuning, 'pick') * (baseOf(s) - prior.mean)
        let matchup = 0
        let worst: { mine: ChampInfo; effect: number; cell: [number, number] } | null = null
        for (const { champ: mine, weight } of targets) {
          // Affrontement vu de ton champion, sinon vu de l'adversaire (inversé).
          const theirs = s.vs[mine.id]
          const mineStat = stats[mine.id]
          const cell: [number, number] | undefined =
            mineStat?.vs[c.id] ?? (theirs ? [theirs[0], 1 - theirs[1]] : undefined)
          if (!cell) continue
          const mineBase = mineStat ? baseOf(mineStat) : prior.mean
          // Ce que cet adversaire coûte à ton champion, au-delà de sa force habituelle (écart
          // propre à l'affrontement, lissé).
          const effect = -interaction(cell, mineBase, general(c, 'vs'), P.vs)
          matchup += (weight / targetWeight) * effect
          if (cell[0] >= 20 && effect >= 0.004 && (!worst || effect > worst.effect))
            worst = { mine, effect, cell }
        }
        laneCost = Math.max(0, strength + tw(catalog.tuning, 'vs') * matchup)
        laneValue = laneShare * laneCost
        if (laneShare >= 0.03 || strength >= 0.01)
          reasons.push(
            tr(
              `${pct(s.games / totalGames)} des parties à ton poste · ${pct(baseOf(s))} estimé`,
              `${pct(s.games / totalGames)} of games in your role · ${pct(baseOf(s))} estimated`
            )
          )
        const w = worst as { mine: ChampInfo; effect: number; cell: [number, number] } | null
        if (w)
          reasons.push(
            tr(
              `bat ${w.mine.label} : ${pts(-w.effect)} pt (${pct(w.cell[1])} pour toi sur ${w.cell[0]} parties)`,
              `beats ${w.mine.label}: ${pts(-w.effect)} pt (${pct(w.cell[1])} for you over ${w.cell[0]} games)`
            )
          )
      }

      // Tous postes : présence dans l'équipe adverse et force (hors ton poste, déjà compté).
      let otherValue = 0
      let otherChance = 0
      let otherCost = 0
      if (threat && threatGames > 0) {
        const presence = Math.min(0.8, (threat[0] / threatGames) * open)
        const strength = bayes(threat[0], threat[1], 0.5, prior.k) - 0.5
        const elsewhere = Math.max(0, presence - laneShare)
        otherChance = elsewhere
        otherCost = Math.max(0, strength)
        otherValue = OTHER_ROLE_BAN * otherChance * otherCost
        if (elsewhere >= 0.05 && strength >= 0.008)
          reasons.push(
            tr(
              `dans ${pct(threat[0] / threatGames)} des équipes adverses, tous postes · ${pct(0.5 + strength)}`,
              `in ${pct(threat[0] / threatGames)} of enemy teams, all roles · ${pct(0.5 + strength)}`
            )
          )
      }
      if (banRate !== null && banRate >= 0.1)
        reasons.push(
          tr(`banni dans ${pct(banRate)} des parties`, `banned in ${pct(banRate)} of games`)
        )
      const winRate = s && s.games >= 50 ? baseOf(s) : threat ? threat[1] : prior.mean
      // À valeur égale (ou nulle), les champions les plus joués à ton poste d'abord.
      const tieBreak = 1e-4 * (s && s.games >= 50 ? s.games / totalGames : 0)
      const lane = laneValue >= otherValue
      return {
        champ: c,
        score: laneValue + otherValue + tieBreak,
        chance: lane ? laneShare : otherChance,
        cost: lane ? laneCost : otherCost,
        reasons,
        banRate,
        winRate
      }
    })
    .filter((b) => b.score > 0)
    .sort((a, b) => b.score - a.score)
  // Modes tirés au hasard : pas de bannissement.
  if (allRandom) banRanking.length = 0
  const bans = banRanking.slice(0, 5)

  return {
    picks,
    ranking,
    bans,
    banRanking,
    myPick: myPick ? (ranking.find((x) => x.champ.key === myPick.key) ?? null) : null,
    enemyJungler,
    known: { allies: Math.min(4, allies.length), enemies: Math.min(5, enemies.length) },
    mode,
    reroll
  }
}

/** Avis sur le champion survolé, comparé aux autres choix possibles dans cette draft. */
export interface PickVerdict {
  champ: ChampInfo
  /** Évaluation du champion dans cette draft (null : pas de statistiques à ce poste). */
  pick: PickAdvice | null
  /**
   * best : parmi les meilleurs choix ; good : proche du meilleur ; ok : jouable ; bad : nettement
   * moins bon que d'autres choix ; unknown : champion (presque) jamais joué à ce poste.
   */
  level: 'best' | 'good' | 'ok' | 'bad' | 'unknown'
  /** Écart avec le meilleur choix (points de taux de victoire estimé, ≥ 0). */
  gap: number
  /** Meilleur choix de la draft. */
  best: PickAdvice | null
  /** Choix nettement meilleurs, tes champions d'abord (3 au plus). */
  better: PickAdvice[]
  total: number
}

/** Écarts (en points de taux de victoire estimé) qui séparent les niveaux d'avis. */
export const VERDICT_GAPS = { best: 0.005, good: 0.015, ok: 0.03 }

export function pickVerdict(advice: DraftAdvice, champ: ChampInfo): PickVerdict {
  const pick = advice.ranking.find((x) => x.champ.key === champ.key) ?? null
  // Référence : le meilleur choix assez joué (un champion à 40 parties peut être en tête par hasard).
  const best = advice.ranking.find((x) => !x.lowData) ?? advice.ranking[0] ?? null
  const total = advice.ranking.length
  if (!pick || !best) {
    const better = advice.picks.slice(0, 3)
    return { champ, pick: null, level: 'unknown', gap: 0, best, better, total }
  }
  const gap = Math.max(0, best.score - pick.score)
  const level: PickVerdict['level'] =
    gap <= VERDICT_GAPS.best
      ? 'best'
      : gap <= VERDICT_GAPS.good
        ? 'good'
        : gap <= VERDICT_GAPS.ok && pick.winRate >= 0.485
          ? 'ok'
          : 'bad'
  // Alternatives nettement meilleures (≥ 1 point), de préférence parmi tes champions.
  const ahead = advice.ranking.filter((x) => x.score - pick.score >= 0.01 && !x.lowData)
  const better = [...ahead.filter((x) => x.inPool), ...ahead.filter((x) => !x.inPool)].slice(0, 3)
  return { champ, pick, level, gap, best, better, total }
}
