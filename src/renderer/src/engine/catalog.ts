import {
  JUNGLE_BUILDS,
  META_PATCH,
  type BuildChoices,
  type BuildVariant,
  type ChoiceStats,
  type JunglerBuild,
  type NamedChoice,
  type PetChoice,
  type RuneChoice,
  type SkillChoice,
  type StartChoice,
  type BootsTimingChoice,
  type SpellChoice,
  type RuneSpec,
  type SituationContext
} from '../data/junglers'
import type { Archetype } from '../data/items'
import type { ChampInfo, GameData } from './gameData'
import { norm } from './normalize'
import { resolveSpec } from './runes'
import { profileOf, type MeasuredProfiles } from './threat'
import { tr } from '../../../shared/i18n'
import { parseTuning, type EngineTuning } from './tuning'
import { parseFit, parsePriors, type Priors, type TeamFit } from './stats'
import { MODES, isModeKey, type ModeKey } from '../../../shared/modes'
import { parseNext, parseNextModel, type NextModel } from './nextItems'

// Catalogue des builds : base tactique + mise à jour distante éventuelle + build générique pour
// tout champion absent de la base (nouveau champion, pick original...).

/**
 * Statistiques d'un jungler sur le patch (méta distante), en [parties, taux de victoire] :
 * vs = contre chaque jungler adverse, with = avec chaque champion allié, against = contre chaque
 * adversaire hors jungler (with / against absents des méta plus anciennes).
 */
export interface JunglerStat {
  games: number
  winRate: number
  vs: Record<string, [number, number]>
  with: Record<string, [number, number]>
  against: Record<string, [number, number]>
  /** Combats contre chaque jungler adverse ('_all' : tous), par période : [combats, part gagnée]. */
  duels?: Record<string, Partial<Record<DuelPeriod, [number, number]>>>
  /** Début de partie : part des départs côté haut, minute et voies de la première élimination. */
  opening?: {
    games: number
    top: number
    firstMinute: number | null
    firstLanes: Partial<Record<'top' | 'mid' | 'bot' | 'jungle', number>>
  }
  /** Taux de victoire selon la composition adverse : [parties, taux] (équipe très AP, AD…). */
  contexts?: Partial<Record<SituationContext, [number, number]>>
  /** Part des parties où le champion est banni. */
  banRate?: number
}

export type DuelPeriod = 'early' | 'mid' | 'late'
const DUEL_PERIODS: DuelPeriod[] = ['early', 'mid', 'late']

/** Repères d'un jungler Master+ (moyennes du patch, méta distante). */
/**
 * Ce que renforce un augment, d'après son texte (meta-augments.json) : puissance, dégâts
 * d'attaque, attaques de base, vitesse d'attaque, critiques, effets à l'impact, compétences,
 * accélération, ultime, résistances et PV, soins, boucliers, alliés, vol de vie, mana, vitesse,
 * contrôles, or, sorts d'invocateur, corps à corps, distance.
 */
export const AUGMENT_TAGS = [
  'ap',
  'ad',
  'attack',
  'as',
  'crit',
  'onhit',
  'ability',
  'haste',
  'ult',
  'tank',
  'heal',
  'shield',
  'ally',
  'vamp',
  'mana',
  'ms',
  'cc',
  'gold',
  'summoner',
  'melee',
  'ranged'
] as const
export type AugmentTag = (typeof AUGMENT_TAGS)[number]

/** Augment d'ARAM Mayhem (données du jeu, publiées par la collecte). */
export interface AugmentInfo {
  id: number
  name: string
  nameFr: string
  rarity: 'silver' | 'gold' | 'prismatic'
  /** Chemin de l'icône dans les données du jeu (CommunityDragon). */
  icon: string
  /** Description (données du jeu, valeurs remplacées par « x ») ; absente si inconnue. */
  desc?: string
  descFr?: string
  /** Ce que l'augment renforce, de 0 à 1. */
  tags?: Partial<Record<AugmentTag, number>>
  /** Objet amélioré (« Upgrade Infinity Edge » → 'Infinity Edge'). */
  upgrade?: string
  /** Objets finaux cités dans la description (quêtes « Possède … »). */
  items?: string[]
  /** Tous champions confondus : parties, taux de victoire, écart estimé (lissé). */
  games?: number
  winRate?: number
  lift?: number
}

export interface Benchmark {
  games: number
  /** Sbires + monstres à 10 et 15 min. */
  cs10: number
  cs15: number
  /** Or total et niveau à 15 min. */
  gold15: number
  level15: number
  /** Minute de fin du 1er et du 2e objet légendaire. */
  firstItem: number
  secondItem: number
  /** Participation aux éliminations (0..1). */
  kp: number
  visionPerMin: number
  controlWardsPer10: number
  /**
   * Modes sans voie (ARAM…) : or et dégâts aux champions par minute, morts par 10 minutes, part
   * des dégâts de l'équipe (absents des métas de la Faille).
   */
  goldPerMin?: number
  dmgPerMin?: number
  deathsPer10?: number
  dmgShare?: number
}

export interface Catalog {
  patch: string
  builds: Map<string, JunglerBuild>
  /** Source de la base : intégrée ou URL distante. */
  origin: 'intégrée' | 'distante'
  /** Profils mesurés de tous les champions (méta distante). */
  profiles?: MeasuredProfiles
  /** Taux de victoire des junglers et de leurs affrontements (méta distante). */
  junglerStats?: Record<string, JunglerStat>
  /** Repères Master+ par champion (et '_all' pour l'ensemble des junglers). */
  benchmarks?: Record<string, Benchmark>
  /**
   * Objets face aux adversaires (méta distante) : pour chaque objet, écart de taux de victoire
   * [parties, écart] face à un champion ('Zed') ou à un type d'objet adverse ('#pctHp').
   */
  itemCounters?: ItemCounters
  /** Poids des critères du moteur réglés par le pipeline (méta distante). */
  tuning?: EngineTuning
  /** Backtest de la méta (parties jugées avec la méta de la veille). */
  backtest?: BacktestSummary
  /** Objet suivant : poids de la popularité et calibration, réglés par le backtest. */
  nextModel?: NextModel
  /**
   * Défense face à une menace, mesurée à avance égale (adversaire très en avance ou qui te tue,
   * selon ses dégâts ; équipe en retard) : achats défensifs adaptés moins les autres.
   */
  defense?: DefenseProof
  /** Niveau de jeu des statistiques des junglers et des repères (méta distante). */
  statsBracket?: 'master' | 'gold'
  /** Force de lissage de chaque famille de statistiques, mesurée par la collecte. */
  priors?: Priors
  /** Équilibre de l'équipe mesuré par la collecte (absent des métas plus anciennes). */
  fit?: TeamFit
  /**
   * Modes : runes et augments réellement utilisés dans les parties collectées (ARAM Mayhem : pas
   * de runes). Absent : valeurs par défaut du mode.
   */
  features?: { runes: boolean; augments: boolean }
  /** Augments du mode (ARAM Mayhem) : nom, rareté, icône. */
  augmentInfo?: Record<number, AugmentInfo>
  /**
   * Objets qui vont avec chaque augment (tous champions) : écart de part d'achat par rapport aux
   * mêmes champions sans l'augment, et écart de taux de victoire (lissé).
   */
  augmentItems?: Record<number, { item: string; games: number; uplift: number; lift: number }[]>
  /** Augments pris ensemble : [parties, écart de taux de victoire] pour 'a|b' (a < b, en texte). */
  augmentPairs?: Record<string, [number, number]>
  /**
   * Méta empruntée à un autre mode (mode privé : ARAM Mayhem joue avec la méta ARAM, Riot ne
   * publiant pas ses parties).
   */
  borrowedFrom?: ModeKey
  /** Source des repères du bilan quand ce ne sont pas ceux de la méta : [français, anglais]. */
  benchNote?: [string, string]
  /**
   * Champions vus dans l'équipe adverse, tous postes confondus : [parties, taux de victoire de
   * leur équipe, part des parties où ils sont bannis]. `threatGames` : parties de référence.
   */
  threats?: Record<string, [number, number, number?]>
  threatGames?: number
}

export interface BacktestCell {
  games: number
  winRate: number | null
}
export interface BacktestSummary {
  games: number
  /** Famille de build recommandée suivie, ou non. */
  variant: { followed: BacktestCell; other: BacktestCell }
  /** Achats du 4e au 6e objet : parmi les objets conseillés (high) ou non (low), au même rang. */
  items: { high: BacktestCell; low: BacktestCell }
  /** Objet suivant, jugé sur les parties du lendemain à avance égale (absent des métas anciennes). */
  next?: NextBacktest
  /** Échanges en fin de build conseillés, jugés de la même façon. */
  swap?: SwapBacktest
  /** Runes, bottes, départ, compétences… : option conseillée suivie ou non, à champion égal. */
  choices?: Partial<Record<ProvenChoice, ChoiceProof>>
  /** Choix du champion : draft favorable ou non, force du champion forte ou non (backtest.draft). */
  draft?: DraftProof
}

/**
 * Choix du champion jugé sur les parties du lendemain : parties où la draft (adversaire direct,
 * alliés et adversaires, composition, équilibre de l'équipe) le favorisait d'au moins 0,5 point
 * contre celles où elle le défavorisait, en victoires en plus de ce que prévoit sa force ; et de
 * même pour sa force (méta), d'au moins 1 point, à draft égale. `predicted` : écart prévu par le
 * moteur (proche du gain observé : le bon poids).
 */
export type DraftGain = NextGain & { predicted: number }
export interface DraftProof {
  draft?: DraftGain
  meta?: DraftGain
}

/**
 * Échanges en fin de build : parties où un échange était conseillé au 5e objet ; échange conseillé
 * fait, ou rien changé (victoires en plus de l'attente) ; gain = l'un moins l'autre.
 */
export interface SwapBacktest {
  decisions: number
  followed: number
  kept: number
  gain: NextGain | null
}

/** Gain mesuré : victoires en plus des achats conformes au conseil moins celles des autres. */
export interface NextGain {
  followed: number
  other: number
  gain: number
  se: number
}
/** Situations où la défense est mesurée (voir Catalog.defense) ; heal : anti-soins face aux soins. */
export type DefenseKind = 'fedAp' | 'fedAd' | 'behind' | 'heal'
export type DefenseProof = Partial<Record<DefenseKind, NextGain>>
/** Choix de début de partie vérifiés sur les parties du lendemain (backtest.choices). */
export type ProvenChoice = 'runes' | 'boots' | 'start' | 'skills' | 'pet' | 'bootsT' | 'spells'
export const PROVEN_CHOICES: ProvenChoice[] = [
  'runes',
  'boots',
  'start',
  'skills',
  'pet',
  'bootsT',
  'spells'
]
/** Conseil suivi ou non pour un type de choix ; `switched` : quand l'app changeait d'option. */
export type ChoiceProof = NextGain & { switched?: NextGain }

export interface NextBacktest {
  decisions: number
  /** Gain par rang avec le poids retenu ('1' : 2e objet… '5' : 6e objet). */
  ranks?: Record<string, NextGain>
  gammas: (Partial<NextGain> & { gamma: number })[]
  /** Victoires en plus observées par point d'écart prévu (1 : bien calibré). */
  calibration: { slope: number; se: number } | null
  /** Ancien conseil (objets les plus construits selon le contexte), jugé de la même façon. */
  old: NextGain | null
}

export type ItemCounters = Record<string, Record<string, [number, number]>>

export function defaultCatalog(): Catalog {
  return {
    patch: META_PATCH,
    builds: new Map(JUNGLE_BUILDS.map((b) => [b.id, b])),
    origin: 'intégrée'
  }
}

/** Base d'un poste hors jungle : pas de builds intégrés, tout vient de la méta du poste. */
export function roleBaseCatalog(): Catalog {
  return { patch: META_PATCH, builds: new Map(), origin: 'intégrée' }
}

const ARCHETYPES: Archetype[] = [
  'AD_FIGHTER',
  'AD_ASSASSIN',
  'AD_CARRY',
  'AP_FIGHTER',
  'AP_BURST',
  'TANK',
  'ENCHANTER'
]

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Modes sans runes (ARAM Mayhem) : la collecte publie les builds sans page (runes: null). On leur
 * donne la page générique de leur archétype, jamais envoyée au client (runes désactivées).
 */
function withRunes(x: any): any {
  return x && x.runes === null && ARCHETYPES.includes(x.archetype)
    ? { ...x, runes: GENERIC_RUNES[x.archetype as Archetype] }
    : x
}

function isBuild(x: any): x is JunglerBuild {
  return x && typeof x.id === 'string' && isBuildShape(x)
}

/** Champs communs à un build et à une famille de build. */
function isBuildShape(x: any): boolean {
  return (
    x &&
    ARCHETYPES.includes(x.archetype) &&
    (typeof x.pet === 'string' || x.pet === null) &&
    typeof x.boots === 'string' &&
    Array.isArray(x.core) &&
    x.core.length === 3 &&
    Array.isArray(x.options) &&
    x.runes &&
    typeof x.runes.keystone === 'string' &&
    Array.isArray(x.runes.primary) &&
    x.runes.primary.length === 3 &&
    Array.isArray(x.runes.secondary) &&
    x.runes.secondary.length === 2 &&
    Array.isArray(x.runes.shards) &&
    x.runes.shards.length === 3
  )
}

/**
 * Fusionne un JSON distant { patch: "16.22", builds: [...] } (ou directement un tableau) avec la
 * base intégrée. Les entrées invalides sont ignorées.
 */
export function mergeOverride(
  base: Catalog,
  data: unknown
): {
  catalog: Catalog
  accepted: number
  rejected: number
  generatedAt: string | null
  sampleGames: number | null
} {
  const raw: any = data
  const list: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.builds) ? raw.builds : []
  const builds = new Map(base.builds)
  const patch = typeof raw?.patch === 'string' ? raw.patch : base.patch
  const bracket: 'master' | 'gold' = raw?.bracket === 'gold' ? 'gold' : 'master'
  // Méta d'avant les lissages mesurés : ses écarts d'objets, peu lissés, sont réduits, et ses
  // objets face aux adversaires, son réglage et son backtest (anciens calculs) sont ignorés.
  const priors = parsePriors(raw?.priors)
  const legacy = !priors
  const threats = parseThreats(raw?.threats)
  let accepted = 0
  let rejected = 0
  for (const raw0 of list) {
    const b = withRunes(raw0)
    if (isBuild(b)) {
      builds.set(b.id, {
        ...b,
        skills: typeof b.skills === 'string' ? b.skills : '',
        patch: typeof b.patch === 'string' ? b.patch : patch,
        games: typeof b.games === 'number' ? b.games : undefined,
        winRate: typeof b.winRate === 'number' ? b.winRate : undefined,
        start:
          Array.isArray(b.start) && b.start.every((x: unknown) => typeof x === 'string')
            ? b.start
            : undefined,
        startOptions: parseStartOptions(b.startOptions),
        bracket,
        situational: parseSituational(b.situational, legacy),
        variants: parseVariants(Array.isArray(b.variants) ? b.variants.map(withRunes) : b.variants),
        choices: parseChoices(b.choices),
        augments: parseAugmentStats(b.augments),
        next: parseNext(b.next)
      })
      accepted++
    } else rejected++
  }
  const generatedAt = typeof raw?.generatedAt === 'string' ? raw.generatedAt : null
  const sampleGames = typeof raw?.sampleGames === 'number' ? raw.sampleGames : null
  const backtest = parseBacktest(raw?.backtest) ?? base.backtest
  const nextModel = parseNextModel(raw?.nextModel) ?? base.nextModel
  const defense = parseDefense(raw?.defense) ?? base.defense
  // Choix de début de partie mesurés perdants : option la plus jouée, sans changement selon la partie.
  applyChoiceProofs(builds, backtest?.choices)
  return {
    catalog: {
      patch,
      builds,
      origin: accepted > 0 ? 'distante' : base.origin,
      profiles: parseProfiles(raw?.profiles) ?? base.profiles,
      junglerStats: mergeStats(base.junglerStats, parseJunglerStats(raw?.junglers)),
      benchmarks: parseBenchmarks(raw?.benchmarks) ?? base.benchmarks,
      statsBracket: parseJunglerStats(raw?.junglers) ? bracket : base.statsBracket,
      itemCounters: legacy
        ? base.itemCounters
        : mergeCounters(base.itemCounters, parseItemCounters(raw?.itemCounters)),
      tuning: parseTuning(raw?.tuning) ?? base.tuning,
      backtest,
      // Réglages vérifiés sur les parties du lendemain : échanges de fin de build, 2e objet du cœur
      // remplaçable, défense prioritaire face à une menace.
      nextModel: nextModel && {
        ...nextModel,
        swaps: swapsHelp(backtest?.swap),
        second: proven(backtest?.next?.ranks?.['1']),
        defense: defenseTrust(defense),
        defenseGain: defenseGain(defense)
      },
      defense,
      priors: priors ?? base.priors,
      fit: parseFit(raw?.fit) ?? base.fit,
      features: parseFeatures(raw?.features) ?? base.features,
      augmentInfo: parseAugmentInfo(raw?.augmentInfo) ?? base.augmentInfo,
      augmentItems: parseAugmentItems(raw?.augmentItems) ?? base.augmentItems,
      augmentPairs: parseAugmentPairs(raw?.augmentPairs) ?? base.augmentPairs,
      threats: threats ?? base.threats,
      threatGames: threats ? (sampleGames ?? undefined) : base.threatGames
    },
    accepted,
    rejected,
    generatedAt,
    sampleGames
  }
}

/**
 * Statistiques de draft superposées (ex. Or à Émeraude sur Master+) : par champion, celles du
 * niveau superposé s'il a assez de parties (200, ou autant que la base), sinon celles de la base.
 * Un champion absent du niveau superposé garde ainsi ses statistiques de base.
 */
function mergeStats(
  base: Record<string, JunglerStat> | undefined,
  over: Record<string, JunglerStat> | undefined
): Record<string, JunglerStat> | undefined {
  if (!over) return base
  if (!base) return over
  const out: Record<string, JunglerStat> = { ...base }
  for (const [id, o] of Object.entries(over)) {
    const b = base[id]
    if (!b || o.games >= 200 || o.games >= b.games) out[id] = o
  }
  return out
}

function parseStartOptions(raw: any): JunglerBuild['startOptions'] {
  if (!Array.isArray(raw)) return undefined
  const out = raw
    .filter(
      (o: any) =>
        Array.isArray(o?.items) &&
        o.items.length > 0 &&
        o.items.every((x: unknown) => typeof x === 'string') &&
        typeof o.games === 'number' &&
        typeof o.share === 'number' &&
        typeof o.winRate === 'number'
    )
    .map((o: any) => ({ items: o.items, games: o.games, share: o.share, winRate: o.winRate }))
  return out.length ? out : undefined
}

const num = (x: any): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)

const CONTEXT_KEYS: SituationContext[] = [
  'all',
  'ap',
  'ad',
  'heal',
  'tank',
  'cc',
  'allyAp',
  'allyAd',
  'vsRanged',
  'vsMelee',
  'vsAp',
  'vsAd'
]
/** Contextes des objets : composition adverse, et avance ou retard au moment de l'achat. */
const ITEM_CONTEXT_KEYS: SituationContext[] = [...CONTEXT_KEYS, 'ahead', 'behind']

function parseFeatures(raw: any): Catalog['features'] {
  if (!raw || typeof raw !== 'object') return undefined
  if (typeof raw.runes !== 'boolean' || typeof raw.augments !== 'boolean') return undefined
  return { runes: raw.runes, augments: raw.augments }
}

const RARITIES = ['silver', 'gold', 'prismatic'] as const
function parseAugmentInfo(raw: any): Catalog['augmentInfo'] {
  if (!raw || typeof raw !== 'object') return undefined
  const out: Record<number, AugmentInfo> = {}
  for (const [k, a] of Object.entries<any>(raw)) {
    const id = Number(k)
    if (!(id > 0) || typeof a?.name !== 'string' || !RARITIES.includes(a.rarity)) continue
    const tags: Partial<Record<AugmentTag, number>> = {}
    for (const t of AUGMENT_TAGS) {
      const w = num(a.tags?.[t])
      if (w !== null && w > 0) tags[t] = Math.min(1, w)
    }
    const items = Array.isArray(a.items)
      ? a.items.filter((x: unknown): x is string => typeof x === 'string' && !!x).slice(0, 4)
      : []
    out[id] = {
      id,
      name: a.name,
      nameFr: typeof a.nameFr === 'string' && a.nameFr ? a.nameFr : a.name,
      rarity: a.rarity,
      icon: typeof a.icon === 'string' ? a.icon : '',
      ...(typeof a.desc === 'string' && a.desc ? { desc: a.desc } : {}),
      ...(typeof a.descFr === 'string' && a.descFr ? { descFr: a.descFr } : {}),
      ...(Object.keys(tags).length ? { tags } : {}),
      ...(typeof a.upgrade === 'string' && a.upgrade ? { upgrade: a.upgrade } : {}),
      ...(items.length ? { items } : {}),
      ...(num(a.games) !== null && num(a.winRate) !== null && num(a.lift) !== null
        ? { games: a.games, winRate: a.winRate, lift: Math.max(-0.1, Math.min(0.1, a.lift)) }
        : {})
    }
  }
  return Object.keys(out).length ? out : undefined
}

function parseAugmentItems(raw: any): Catalog['augmentItems'] {
  if (!raw || typeof raw !== 'object') return undefined
  const out: NonNullable<Catalog['augmentItems']> = {}
  for (const [k, list] of Object.entries<any>(raw)) {
    const id = Number(k)
    if (!(id > 0) || !Array.isArray(list)) continue
    const rows = list
      .filter(
        (r: any) =>
          typeof r?.item === 'string' &&
          num(r.games) !== null &&
          num(r.uplift) !== null &&
          num(r.lift) !== null
      )
      .map((r: any) => ({
        item: r.item,
        games: r.games,
        uplift: Math.max(-1, Math.min(1, r.uplift)),
        lift: Math.max(-0.1, Math.min(0.1, r.lift))
      }))
    if (rows.length) out[id] = rows
  }
  return Object.keys(out).length ? out : undefined
}

function parseAugmentPairs(raw: any): Catalog['augmentPairs'] {
  if (!raw || typeof raw !== 'object') return undefined
  const out: Record<string, [number, number]> = {}
  for (const [k, v] of Object.entries<any>(raw))
    if (/^\d+\|\d+$/.test(k) && Array.isArray(v) && num(v[0]) !== null && num(v[1]) !== null)
      out[k] = [v[0], Math.max(-0.1, Math.min(0.1, v[1]))]
  return Object.keys(out).length ? out : undefined
}

/**
 * Catalogue adapté au mode joué. Mode privé (ARAM Mayhem) : la méta empruntée (ARAM) avec les
 * runes et augments du mode ; augments du mode (meta-augments.json) : noms, descriptions et ce
 * qu'ils renforcent, en gardant les statistiques de la méta du mode s'il y en a.
 */
export function forMode(catalog: Catalog, role: string, augmentsRaw?: unknown): Catalog {
  if (!isModeKey(role)) return catalog
  const info = MODES[role]
  const file = info.augments ? parseAugmentInfo((augmentsRaw as any)?.augmentInfo) : undefined
  const listed = new Set<number>(
    (info.gameModes.flatMap((g) => (augmentsRaw as any)?.modes?.[g] ?? []) as unknown[])
      .map(Number)
      .filter((x) => x > 0)
  )
  let augmentInfo = catalog.augmentInfo
  if (file) {
    // Augments de ce mode seulement (listes du jeu), avec les statistiques de la méta s'il y en a.
    augmentInfo = {}
    for (const [k, a] of Object.entries(file)) {
      const id = Number(k)
      if (listed.size && !listed.has(id)) continue
      const stats = catalog.augmentInfo?.[id]
      augmentInfo[id] =
        stats?.lift !== undefined
          ? { ...a, games: stats.games, winRate: stats.winRate, lift: stats.lift }
          : a
    }
  }
  const borrowed = !!info.metaFrom
  if (!borrowed && augmentInfo === catalog.augmentInfo) return catalog
  return {
    ...catalog,
    augmentInfo,
    ...(borrowed
      ? {
          borrowedFrom: info.metaFrom,
          features: { runes: info.runes, augments: info.augments },
          benchNote: [
            `joueurs ${MODES[info.metaFrom!].name[0]} du patch (les parties ${info.name[0]} ne sont pas publiées par Riot)`,
            `${MODES[info.metaFrom!].name[1]} players this patch (${info.name[1]} games are not published by Riot)`
          ] as [string, string],
          // Statistiques d'augments d'une autre méta : sans objet.
          augmentItems: undefined,
          augmentPairs: undefined
        }
      : {})
  }
}

function parseAugmentStats(raw: any): JunglerBuild['augments'] {
  if (!Array.isArray(raw)) return undefined
  const out = raw
    .filter(
      (a: any) =>
        Number(a?.id) > 0 &&
        num(a?.games) !== null &&
        num(a?.winRate) !== null &&
        num(a?.lift) !== null
    )
    .map((a: any) => ({
      id: Number(a.id),
      games: a.games,
      winRate: a.winRate,
      lift: Math.max(-0.1, Math.min(0.1, a.lift))
    }))
  return out.length ? out : undefined
}

function parseThreats(raw: any): Catalog['threats'] {
  if (!raw || typeof raw !== 'object') return undefined
  const out: NonNullable<Catalog['threats']> = {}
  for (const [id, v] of Object.entries<any>(raw)) {
    if (!Array.isArray(v) || num(v[0]) === null || num(v[1]) === null) continue
    out[id] = num(v[2]) !== null ? [v[0], v[1], v[2]] : [v[0], v[1]]
  }
  return Object.keys(out).length ? out : undefined
}

function parseSituational(raw: any, legacy = false): JunglerBuild['situational'] {
  if (!raw || typeof raw !== 'object') return undefined
  const out: NonNullable<JunglerBuild['situational']> = {}
  for (const ctx of ITEM_CONTEXT_KEYS) {
    const c = raw[ctx]
    if (!c || !Array.isArray(c.items) || num(c.games) === null) continue
    const items = c.items
      .filter(
        (x: any) => typeof x?.item === 'string' && num(x.share) !== null && num(x.lift) !== null
      )
      .map((x: any) => ({
        item: x.item,
        share: x.share,
        // Ancienne méta : écarts très peu lissés (surtout du hasard), réduits ici.
        lift: legacy ? x.lift * 0.2 : x.lift,
        games: num(x.games) ?? 0,
        ...(num(x.minute) !== null ? { minute: x.minute } : {})
      }))
    if (items.length) out[ctx] = { games: c.games, items }
  }
  return Object.keys(out).length ? out : undefined
}

function parseVariants(raw: any): BuildVariant[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: BuildVariant[] = []
  for (const v of raw) {
    if (!isBuildShape(v) || typeof v.key !== 'string') continue
    if (num(v.games) === null || num(v.winRate) === null || num(v.share) === null) continue
    const contexts: BuildVariant['contexts'] = {}
    for (const ctx of CONTEXT_KEYS) {
      const c = v.contexts?.[ctx]
      if (Array.isArray(c) && num(c[0]) !== null && num(c[1]) !== null) contexts[ctx] = [c[0], c[1]]
    }
    const runeChoices = parseRuneChoices(v.runeChoices)
    const opp = parseOpp(v.opp)
    out.push({
      ...(runeChoices ? { runeChoices } : {}),
      ...(opp ? { opp } : {}),
      key: v.key,
      archetype: v.archetype,
      pet: v.pet,
      boots: v.boots,
      core: v.core,
      options: v.options,
      skills: typeof v.skills === 'string' ? v.skills : '',
      runes: v.runes,
      games: v.games,
      winRate: v.winRate,
      share: v.share,
      contexts
    })
  }
  return out.length >= 2 ? out : undefined
}

/** Écarts face à l'adversaire direct : { champion: [parties, écart] }, écarts bornés à ±5 points. */
function parseOpp(raw: any): Record<string, [number, number]> | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: Record<string, [number, number]> = {}
  for (const [k, v] of Object.entries<any>(raw))
    if (Array.isArray(v) && num(v[0]) !== null && num(v[1]) !== null)
      out[k] = [v[0], Math.max(-0.05, Math.min(0.05, v[1]))]
  return Object.keys(out).length ? out : undefined
}

/** Champs communs d'une option mesurée, ou null si invalide. */
function parseChoiceStats(x: any): ChoiceStats | null {
  if (!x || num(x.games) === null || num(x.winRate) === null || num(x.share) === null) return null
  const contexts: ChoiceStats['contexts'] = {}
  for (const ctx of CONTEXT_KEYS) {
    const c = x.contexts?.[ctx]
    if (Array.isArray(c) && num(c[0]) !== null && num(c[1]) !== null) contexts[ctx] = [c[0], c[1]]
  }
  const opp = parseOpp(x.opp)
  return { games: x.games, winRate: x.winRate, share: x.share, contexts, ...(opp ? { opp } : {}) }
}

const isRuneSpec = (r: any): r is RuneSpec =>
  r &&
  typeof r.keystone === 'string' &&
  Array.isArray(r.primary) &&
  r.primary.length === 3 &&
  typeof r.secondaryTree === 'string' &&
  Array.isArray(r.secondary) &&
  r.secondary.length === 2 &&
  Array.isArray(r.shards) &&
  r.shards.length === 3

function parseRuneChoices(raw: any): RuneChoice[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out = raw.flatMap((x: any) => {
    const st = parseChoiceStats(x)
    return st && isRuneSpec(x.runes) ? [{ ...st, runes: x.runes }] : []
  })
  return out.length >= 2 ? out : undefined
}

function parseChoices(raw: any): BuildChoices | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: BuildChoices = {}
  const runes = parseRuneChoices(raw.runes)
  if (runes) out.runes = runes
  const named = (list: any): NamedChoice[] =>
    Array.isArray(list)
      ? list.flatMap((x: any) => {
          const st = parseChoiceStats(x)
          return st && typeof x.name === 'string' ? [{ ...st, name: x.name }] : []
        })
      : []
  const boots = named(raw.boots)
  if (boots.length >= 2) out.boots = boots
  const pets: PetChoice[] = named(raw.pet).map((p, i) => {
    const vs: Record<string, [number, number]> = {}
    for (const [k, v] of Object.entries<any>(raw.pet[i]?.vs ?? {}))
      if (Array.isArray(v) && num(v[0]) !== null && num(v[1]) !== null) vs[k] = [v[0], v[1]]
    return { ...p, vs }
  })
  if (pets.length >= 2) out.pet = pets
  const skills: SkillChoice[] = Array.isArray(raw.skills)
    ? raw.skills.flatMap((x: any) => {
        const st = parseChoiceStats(x)
        return st && typeof x.value === 'string' ? [{ ...st, value: x.value }] : []
      })
    : []
  if (skills.length >= 2) out.skills = skills
  const start: StartChoice[] = Array.isArray(raw.start)
    ? raw.start.flatMap((x: any) => {
        const st = parseChoiceStats(x)
        return st &&
          Array.isArray(x.items) &&
          x.items.length > 0 &&
          x.items.every((i: unknown) => typeof i === 'string')
          ? [{ ...st, items: x.items }]
          : []
      })
    : []
  if (start.length >= 2) out.start = start
  const bootsT: BootsTimingChoice[] = Array.isArray(raw.bootsT)
    ? raw.bootsT.flatMap((x: any) => {
        const st = parseChoiceStats(x)
        return st && ['early', 'first', 'later'].includes(x.value)
          ? [{ ...st, value: x.value }]
          : []
      })
    : []
  if (bootsT.length >= 2) out.bootsT = bootsT
  const spells: SpellChoice[] = Array.isArray(raw.spells)
    ? raw.spells.flatMap((x: any) => {
        const st = parseChoiceStats(x)
        return st &&
          Array.isArray(x.ids) &&
          x.ids.length === 2 &&
          x.ids.every((i: unknown) => typeof i === 'number' && i > 0)
          ? [{ ...st, ids: [x.ids[0], x.ids[1]] as [number, number] }]
          : []
      })
    : []
  if (spells.length >= 2) out.spells = spells
  return Object.keys(out).length ? out : undefined
}

function parseBacktest(raw: any): BacktestSummary | undefined {
  const cell = (c: any): BacktestCell | null =>
    num(c?.games) !== null ? { games: c.games, winRate: num(c.winRate) } : null
  // Ancien backtest (v absent) : il comparait des parties de longueurs différentes, on l'ignore.
  if (num(raw?.games) === null || raw?.v !== 2) return undefined
  const followed = cell(raw.variant?.followed)
  const other = cell(raw.variant?.other)
  const high = cell(raw.items?.high)
  const low = cell(raw.items?.low)
  if (!followed || !other || !high || !low) return undefined
  return {
    games: raw.games,
    variant: { followed, other },
    items: { high, low },
    ...(parseNextBacktest(raw.next) ? { next: parseNextBacktest(raw.next) } : {}),
    ...(parseSwap(raw.swap) ? { swap: parseSwap(raw.swap) } : {}),
    ...(parseChoiceProofs(raw.choices) ? { choices: parseChoiceProofs(raw.choices) } : {}),
    ...(parseDraftProof(raw.draft) ? { draft: parseDraftProof(raw.draft) } : {})
  }
}

function parseDraftProof(raw: any): DraftProof | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: DraftProof = {}
  for (const part of ['draft', 'meta'] as const) {
    const g = gainOf(raw[part])
    const predicted = num(raw[part]?.predicted)
    if (g && predicted !== null) out[part] = { ...g, predicted }
  }
  return out.draft || out.meta ? out : undefined
}

/** Gain mesuré bien formé, sinon null. */
function gainOf(g: any): NextGain | null {
  return num(g?.followed) !== null &&
    num(g?.other) !== null &&
    num(g?.gain) !== null &&
    num(g?.se) !== null
    ? { followed: g.followed, other: g.other, gain: g.gain, se: g.se }
    : null
}

function parseChoiceProofs(raw: any): Partial<Record<ProvenChoice, ChoiceProof>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: Partial<Record<ProvenChoice, ChoiceProof>> = {}
  for (const kind of PROVEN_CHOICES) {
    const g = gainOf(raw[kind])
    if (!g) continue
    const sw = gainOf(raw[kind].switched)
    out[kind] = sw ? { ...g, switched: sw } : g
  }
  return Object.keys(out).length ? out : undefined
}

function parseDefense(raw: any): DefenseProof | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: DefenseProof = {}
  for (const kind of ['fedAp', 'fedAd', 'behind', 'heal'] as DefenseKind[]) {
    const g = gainOf(raw[kind])
    if (g) out[kind] = g
  }
  return Object.keys(out).length ? out : undefined
}

/** Nettement gagnant : gain moins deux erreurs types au-dessus de 0, sur assez de cas de chaque côté. */
export const proven = (g: NextGain | null | undefined, min = 300): boolean =>
  !!g && g.followed >= min && g.other >= min && g.gain - 2 * g.se > 0
/** Nettement perdant : gain plus deux erreurs types sous 0. */
export const harmful = (g: NextGain | null | undefined, min = 300): boolean =>
  !!g && g.followed >= min && g.other >= min && g.gain + 2 * g.se < 0

/**
 * Défense prioritaire dans les règles seulement là où la collecte l'a mesurée gagnante (1), sinon
 * pas (0). Méta sans cette mesure (ancienne) : comme avant (1 partout).
 */
export function defenseTrust(d?: DefenseProof): NonNullable<NextModel['defense']> {
  if (!d) return { fedAp: 1, fedAd: 1, behind: 1, heal: 1 }
  return {
    fedAp: proven(d.fedAp, 100) ? 1 : 0,
    fedAd: proven(d.fedAd, 100) ? 1 : 0,
    behind: proven(d.behind, 100) ? 1 : 0,
    // (anti-soins pas encore mesuré par la collecte : règle d'avant, pour les champions sans mesure.)
    heal: !d.heal || proven(d.heal, 100) ? 1 : 0
  }
}

/** Gain mesuré de la défense face à une menace, là où il est nettement positif (sinon 0). */
export function defenseGain(d?: DefenseProof): NonNullable<NextModel['defenseGain']> {
  const g = (x?: NextGain): number => (x && proven(x, 100) ? x.gain : 0)
  return { fedAp: g(d?.fedAp), fedAd: g(d?.fedAd), behind: g(d?.behind), heal: g(d?.heal) }
}

/**
 * Choix de début de partie mesurés perdants sur les parties du lendemain : option du build
 * nettement perdante → l'option la plus jouée la remplace ; changement d'option selon le contexte
 * nettement perdant → l'app ne change plus d'option pour ce choix (build.choiceLock).
 */
function applyChoiceProofs(
  builds: Map<string, JunglerBuild>,
  proofs?: Partial<Record<ProvenChoice, ChoiceProof>>
): void {
  if (!proofs) return
  const usualBad = PROVEN_CHOICES.filter((k) => harmful(proofs[k], 1000))
  const lock = PROVEN_CHOICES.filter(
    (k) => usualBad.includes(k) || harmful(proofs[k]?.switched, 100)
  )
  if (!lock.length) return
  for (const [id, b] of builds) {
    const next: JunglerBuild = { ...b, choiceLock: lock }
    const top = <T extends { share: number }>(list?: T[]): T | undefined =>
      list && list.length ? [...list].sort((x, y) => y.share - x.share)[0] : undefined
    const c = b.choices
    for (const k of usualBad) {
      if (k === 'runes' && top(c?.runes)) next.runes = top(c?.runes)!.runes
      if (k === 'boots' && top(c?.boots)) next.boots = top(c?.boots)!.name
      if (k === 'start' && top(c?.start)) next.start = top(c?.start)!.items
      if (k === 'skills' && top(c?.skills)) next.skills = top(c?.skills)!.value
      if (k === 'pet' && top(c?.pet)) next.pet = top(c?.pet)!.name as JunglerBuild['pet']
      if (k === 'bootsT' && top(c?.bootsT)) next.bootsTiming = top(c?.bootsT)!.value
      if (k === 'spells' && top(c?.spells)) next.spells = top(c?.spells)!.ids
    }
    builds.set(id, next)
  }
}

/** Échanges conseillés et suivis nécessaires avant de croire leur gain. */
export const SWAP_MIN_FOLLOWED = 100

/**
 * Échanges de fin de build proposés seulement s'ils font nettement gagner, mesuré sur les parties
 * du lendemain. Novembre 2026 : −5,9 points sur la Faille pour les échanges conseillés et suivis,
 * −8 à −10 pour les autres échanges, +1 pour rien changer : vendre va avec la défaite (on vend
 * quand la partie tourne mal), et rien ne montre qu'un échange fasse gagner.
 */
export function swapsHelp(sw?: SwapBacktest): boolean {
  return !!sw?.gain && sw.followed >= SWAP_MIN_FOLLOWED && sw.gain.gain - 2 * sw.gain.se > 0
}

function parseSwap(raw: any): SwapBacktest | undefined {
  if (num(raw?.decisions) === null) return undefined
  const g = raw.gain
  return {
    decisions: raw.decisions,
    followed: num(raw.suggested?.followed?.n) ?? 0,
    kept: num(raw.suggested?.kept?.n) ?? 0,
    gain:
      num(g?.followed) !== null &&
      num(g?.other) !== null &&
      num(g?.gain) !== null &&
      num(g?.se) !== null
        ? { followed: g.followed, other: g.other, gain: g.gain, se: g.se }
        : null
  }
}

function parseNextBacktest(raw: any): NextBacktest | undefined {
  if (num(raw?.decisions) === null || !Array.isArray(raw.gammas)) return undefined
  const gain = (g: any): NextGain | null =>
    num(g?.followed) !== null &&
    num(g?.other) !== null &&
    num(g?.gain) !== null &&
    num(g?.se) !== null
      ? { followed: g.followed, other: g.other, gain: g.gain, se: g.se }
      : null
  return {
    decisions: raw.decisions,
    gammas: raw.gammas
      .filter((g: any) => num(g?.gamma) !== null)
      .map((g: any) => ({ gamma: g.gamma, ...(gain(g) ?? {}) })),
    calibration:
      num(raw.calibration?.slope) !== null && num(raw.calibration?.se) !== null
        ? { slope: raw.calibration.slope, se: raw.calibration.se }
        : null,
    old: gain(raw.old),
    ...(() => {
      const ranks: Record<string, NextGain> = {}
      for (const [k, g] of Object.entries<any>(raw.ranks ?? {})) {
        const v = gain(g)
        if (v) ranks[k] = v
      }
      return Object.keys(ranks).length ? { ranks } : {}
    })()
  }
}

/**
 * Objets face aux adversaires : ceux de la méta par-dessus ceux de la base. En Or à Émeraude, la
 * méta du niveau en mesure peu (moins de parties ; novembre 2026 : 0 à 72 contre 600 à 1 000 en
 * Master+) : ceux mesurés en Or remplacent ceux de Master+, qui restent pour tout le reste.
 */
function mergeCounters(base?: ItemCounters, over?: ItemCounters): ItemCounters | undefined {
  if (!base) return over
  if (!over) return base
  const out: ItemCounters = { ...base }
  for (const [item, row] of Object.entries(over)) out[item] = { ...(base[item] ?? {}), ...row }
  return out
}

function parseItemCounters(raw: any): ItemCounters | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: ItemCounters = {}
  for (const [item, row] of Object.entries<any>(raw)) {
    if (!row || typeof row !== 'object') continue
    const r: Record<string, [number, number]> = {}
    for (const [foe, v] of Object.entries<any>(row))
      if (Array.isArray(v) && num(v[0]) !== null && num(v[1]) !== null) r[foe] = [v[0], v[1]]
    if (Object.keys(r).length) out[item] = r
  }
  return Object.keys(out).length ? out : undefined
}

function parseProfiles(raw: any): MeasuredProfiles | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: MeasuredProfiles = {}
  for (const [id, p] of Object.entries<any>(raw)) {
    const keys = ['ap', 'tank', 'cc', 'heal', 'shield', 'crit', 'aa', 'games'] as const
    if (keys.every((k) => num(p?.[k]) !== null)) {
      out[id] = {
        ap: p.ap,
        tank: p.tank,
        cc: p.cc,
        heal: p.heal,
        shield: p.shield,
        crit: p.crit,
        aa: p.aa,
        ...(num(p.itemAp) !== null ? { itemAp: Math.max(0, Math.min(1, p.itemAp)) } : {}),
        games: p.games
      }
    }
  }
  return Object.keys(out).length ? out : undefined
}

function parseJunglerStats(raw: any): Record<string, JunglerStat> | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: Record<string, JunglerStat> = {}
  for (const [id, j] of Object.entries<any>(raw)) {
    if (num(j?.games) === null || num(j?.winRate) === null) continue
    const pairs = (m: any): Record<string, [number, number]> => {
      const r: Record<string, [number, number]> = {}
      for (const [k, v] of Object.entries<any>(m ?? {})) {
        if (Array.isArray(v) && num(v[0]) !== null && num(v[1]) !== null) r[k] = [v[0], v[1]]
      }
      return r
    }
    out[id] = {
      games: j.games,
      winRate: j.winRate,
      vs: pairs(j.vs),
      with: pairs(j.with),
      against: pairs(j.against)
    }
    const contexts = pairs(j.contexts) as NonNullable<JunglerStat['contexts']>
    if (Object.keys(contexts).length) out[id].contexts = contexts
    if (num(j.banRate) !== null) out[id].banRate = j.banRate
    if (j.duels && typeof j.duels === 'object') {
      const duels: NonNullable<JunglerStat['duels']> = {}
      for (const [enemy, row] of Object.entries<any>(j.duels)) {
        const r: Partial<Record<DuelPeriod, [number, number]>> = {}
        for (const p of DUEL_PERIODS) {
          const v = row?.[p]
          if (Array.isArray(v) && num(v[0]) !== null && num(v[1]) !== null) r[p] = [v[0], v[1]]
        }
        if (Object.keys(r).length) duels[enemy] = r
      }
      if (Object.keys(duels).length) out[id].duels = duels
    }
    const o = j.opening
    if (o && num(o.games) !== null && num(o.top) !== null) {
      const lanes: NonNullable<JunglerStat['opening']>['firstLanes'] = {}
      for (const lane of ['top', 'mid', 'bot', 'jungle'] as const)
        if (num(o.firstLanes?.[lane]) !== null) lanes[lane] = o.firstLanes[lane]
      out[id].opening = {
        games: o.games,
        top: o.top,
        firstMinute: num(o.firstMinute),
        firstLanes: lanes
      }
    }
  }
  return Object.keys(out).length ? out : undefined
}

const MODE_BENCH_KEYS = ['goldPerMin', 'dmgPerMin', 'deathsPer10', 'dmgShare'] as const
const BENCH_KEYS = [
  'games',
  'cs10',
  'cs15',
  'gold15',
  'level15',
  'firstItem',
  'secondItem',
  'kp',
  'visionPerMin',
  'controlWardsPer10'
] as const

function parseBenchmarks(raw: any): Record<string, Benchmark> | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: Record<string, Benchmark> = {}
  for (const [id, b] of Object.entries<any>(raw)) {
    if (!BENCH_KEYS.every((k) => num(b?.[k]) !== null)) continue
    // Valeurs aberrantes (trop peu de parties, bug) : ignorées.
    if (b.cs10 <= 0 || b.firstItem <= 0 || b.secondItem <= b.firstItem || b.kp <= 0) continue
    out[id] = Object.fromEntries(BENCH_KEYS.map((k) => [k, b[k]])) as unknown as Benchmark
    for (const k of MODE_BENCH_KEYS) if ((num(b[k]) ?? 0) > 0) out[id][k] = b[k]
  }
  return Object.keys(out).length ? out : undefined
}

const GENERIC_RUNES: Record<Archetype, RuneSpec> = {
  AD_FIGHTER: {
    keystone: 'Conqueror',
    primary: ['Triumph', 'Legend: Alacrity', 'Last Stand'],
    secondaryTree: 'Inspiration',
    secondary: ['Magical Footwear', 'Cosmic Insight'],
    shards: ['AS', 'AF', 'HS']
  },
  AD_ASSASSIN: {
    keystone: 'Electrocute',
    primary: ['Sudden Impact', 'Grisly Mementos', 'Treasure Hunter'],
    secondaryTree: 'Precision',
    secondary: ['Triumph', 'Coup de Grace'],
    shards: ['AF', 'AF', 'HS']
  },
  AD_CARRY: {
    keystone: 'Lethal Tempo',
    primary: ['Triumph', 'Legend: Alacrity', 'Coup de Grace'],
    secondaryTree: 'Domination',
    secondary: ['Sudden Impact', 'Treasure Hunter'],
    shards: ['AS', 'AF', 'HS']
  },
  AP_FIGHTER: {
    keystone: 'Conqueror',
    primary: ['Triumph', 'Legend: Haste', 'Last Stand'],
    secondaryTree: 'Inspiration',
    secondary: ['Magical Footwear', 'Cosmic Insight'],
    shards: ['AF', 'AF', 'HS']
  },
  AP_BURST: {
    keystone: 'Dark Harvest',
    primary: ['Sudden Impact', 'Grisly Mementos', 'Treasure Hunter'],
    secondaryTree: 'Sorcery',
    secondary: ['Transcendence', 'Waterwalking'],
    shards: ['AF', 'AF', 'HS']
  },
  TANK: {
    keystone: 'Aftershock',
    primary: ['Font of Life', 'Conditioning', 'Overgrowth'],
    secondaryTree: 'Precision',
    secondary: ['Triumph', 'Legend: Alacrity'],
    shards: ['AS', 'HS', 'HS']
  },
  ENCHANTER: {
    keystone: 'Summon Aery',
    primary: ['Nimbus Cloak', 'Transcendence', 'Waterwalking'],
    secondaryTree: 'Inspiration',
    secondary: ['Cash Back', 'Cosmic Insight'],
    shards: ['AH', 'MS', 'HS']
  }
}

const GENERIC_ITEMS: Record<Archetype, Pick<JunglerBuild, 'pet' | 'boots' | 'core' | 'options'>> = {
  AD_FIGHTER: {
    pet: 'Scorchclaw Pup',
    boots: 'Plated Steelcaps',
    core: ['Eclipse', 'Black Cleaver', "Death's Dance"],
    options: ["Sterak's Gage", 'Guardian Angel', 'Maw of Malmortius', 'Spirit Visage']
  },
  AD_ASSASSIN: {
    pet: 'Gustwalker Hatchling',
    boots: 'Ionian Boots of Lucidity',
    core: ['Voltaic Cyclosword', 'Bastionbreaker', 'Edge of Night'],
    options: ["Serylda's Grudge", "Serpent's Fang", 'Guardian Angel']
  },
  AD_CARRY: {
    pet: 'Gustwalker Hatchling',
    boots: "Berserker's Greaves",
    core: ['Kraken Slayer', 'The Collector', "Lord Dominik's Regards"],
    options: ['Infinity Edge', 'Guardian Angel', "Death's Dance"]
  },
  AP_FIGHTER: {
    pet: 'Gustwalker Hatchling',
    boots: "Sorcerer's Shoes",
    core: ['Riftmaker', "Liandry's Torment", "Zhonya's Hourglass"],
    options: ["Rabadon's Deathcap", 'Void Staff', 'Spirit Visage']
  },
  AP_BURST: {
    pet: 'Scorchclaw Pup',
    boots: "Sorcerer's Shoes",
    core: ['Lich Bane', 'Shadowflame', "Zhonya's Hourglass"],
    options: ["Rabadon's Deathcap", 'Void Staff', "Banshee's Veil"]
  },
  TANK: {
    pet: 'Mosstomper Seedling',
    boots: 'Plated Steelcaps',
    core: ['Heartsteel', 'Sunfire Aegis', "Jak'Sho, The Protean"],
    options: ['Thornmail', 'Force of Nature', "Randuin's Omen", 'Spirit Visage']
  },
  ENCHANTER: {
    pet: 'Gustwalker Hatchling',
    boots: 'Ionian Boots of Lucidity',
    core: ['Redemption', 'Moonstone Renewer', 'Ardent Censer'],
    options: ["Shurelya's Battlesong", 'Dawncore']
  }
}

export function guessArchetype(champ: ChampInfo, measured?: MeasuredProfiles): Archetype {
  const p = profileOf(champ, measured)
  const f = p.flags
  if (f.includes('E') && p.tank < 0.7 && p.ap >= 0.5) return 'ENCHANTER'
  if (p.tank >= 0.8 || (!p.measured && f.includes('T'))) return 'TANK'
  if (p.ap >= 0.6) return f.includes('B') || p.tank >= 0.5 ? 'AP_FIGHTER' : 'AP_BURST'
  if (f.includes('A')) return 'AD_ASSASSIN'
  if (f.includes('M') || p.crit >= 0.5) return 'AD_CARRY'
  return 'AD_FIGHTER'
}

export function getBuild(
  catalog: Catalog,
  champ: ChampInfo,
  jungle = true
): { build: JunglerBuild; generic: boolean } {
  const known = catalog.builds.get(champ.id)
  if (known) return { build: known, generic: false }
  const archetype = guessArchetype(champ, catalog.profiles)
  const items = GENERIC_ITEMS[archetype]
  return {
    build: {
      id: champ.id,
      archetype,
      skills: '',
      runes: GENERIC_RUNES[archetype],
      ...items,
      // Hors jungle : pas de familier (objets de départ du poste, voir engine/role.ts).
      pet: jungle ? items.pet : null
    },
    generic: true
  }
}

export interface ValidationReport {
  checkedBuilds: number
  issues: string[]
}

/** Vérifie chaque build contre les données Riot du patch en cours. */
export function validateCatalog(gd: GameData, catalog: Catalog): ValidationReport {
  const issues: string[] = []
  for (const b of catalog.builds.values()) {
    if (!gd.championsById.has(b.id))
      issues.push(`${b.id}: ${tr('champion inconnu', 'unknown champion')}`)
    const runes = resolveSpec(gd, b.runes)
    if (!runes)
      issues.push(
        `${b.id}: ${tr('page de runes invalide', 'invalid rune page')} (${b.runes.keystone})`
      )
    else if (runes.repairs.length)
      issues.push(`${b.id}: ${tr('runes corrigées', 'runes fixed')} (${runes.repairs.join(', ')})`)
    for (const name of [b.pet, b.boots, ...b.core, ...b.options, ...(b.start ?? [])]) {
      if (name && !gd.itemsByName.has(norm(name)))
        issues.push(`${b.id}: ${tr('objet introuvable', 'item not found')} “${name}”`)
    }
    for (const c of [
      ...(b.choices?.runes ?? []),
      ...(b.variants ?? []).flatMap((v) => v.runeChoices ?? [])
    ])
      if (!resolveSpec(gd, c.runes))
        issues.push(
          `${b.id}: ${tr('page de runes invalide', 'invalid rune page')} (${c.runes.keystone})`
        )
    for (const c of [...(b.choices?.boots ?? []), ...(b.choices?.pet ?? [])])
      if (!gd.itemsByName.has(norm(c.name)))
        issues.push(`${b.id}: ${tr('objet introuvable', 'item not found')} “${c.name}”`)
    for (const v of b.variants ?? []) {
      if (!resolveSpec(gd, v.runes))
        issues.push(`${b.id} (${v.key}): ${tr('page de runes invalide', 'invalid rune page')}`)
      for (const name of [v.pet, v.boots, ...v.core, ...v.options])
        if (name && !gd.itemsByName.has(norm(name)))
          issues.push(`${b.id} (${v.key}): ${tr('objet introuvable', 'item not found')} “${name}”`)
    }
  }
  return { checkedBuilds: catalog.builds.size, issues }
}
