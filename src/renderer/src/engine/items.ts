import type { ItemSetPayload, LivePlayer } from '../../../shared/types'
import {
  ANTI_HEAL,
  ARCHETYPE_POOLS,
  BOOTS,
  ITEM_RULES,
  POTION,
  UNIQUE_GROUPS,
  type Archetype,
  type Metric
} from '../data/items'
import type { JunglerBuild, SituationContext } from '../data/junglers'
import type { ItemCounters } from './catalog'
import { baseItemId, type GameData, type ItemInfo } from './gameData'
import { norm } from './normalize'
import type { ThreatProfile } from './threat'
import { contextWeights, counterLift, stateWeights } from './variants'
import {
  DEFAULT_NEXT_MODEL,
  nextContexts,
  nextEstimate,
  nextScore,
  type NextEstimate,
  type NextModel
} from './nextItems'
import { fmtNumber, fmtPct, gold, tr } from '../../../shared/i18n'

export type StepKind = 'starter' | 'core' | 'boots' | 'antiheal' | 'situational' | 'owned'

export interface BuildStep {
  item: ItemInfo
  kind: StepKind
  owned: boolean
  /** Explication courte (« vs Syndra fed », « anti-soins »...). */
  reason?: string
  /** L'objet a remplacé un objet du cœur à cause de la partie. */
  swapped?: boolean
}

export interface NextBuy {
  item: ItemInfo
  remaining: number
  affordable: boolean
  /** Composant le plus cher achetable maintenant si l'objet complet ne l'est pas. */
  component: ItemInfo | null
  /** Inventaire plein : objet à vendre pour faire de la place. */
  sellHint?: string
  /**
   * Build terminé : échange conseillé (vendre `sell`, puis acheter l'objet), quand la partie a
   * changé au point qu'un autre objet vaut nettement plus que celui-ci, revente comprise.
   */
  swap?: { sell: ItemInfo; refund: number; reason?: string }
}

/** 6 emplacements : bottes + 5 objets légendaires (le familier se vend en fin de partie). */
const MAX_LEGENDARIES = 5

/** Élixir à acheter une fois le build terminé. */
const ELIXIR: Record<Archetype, string> = {
  AD_FIGHTER: 'Elixir of Wrath',
  AD_ASSASSIN: 'Elixir of Wrath',
  AD_CARRY: 'Elixir of Wrath',
  AP_FIGHTER: 'Elixir of Sorcery',
  AP_BURST: 'Elixir of Sorcery',
  TANK: 'Elixir of Iron',
  ENCHANTER: 'Elixir of Sorcery'
}

export interface ItemPlan {
  starter: ItemInfo[]
  steps: BuildStep[]
  /** Autres bons choix si la partie évolue. */
  alternatives: BuildStep[]
  next: NextBuy | null
  unresolved: string[]
  /** Objets du cœur retenus, dans l'ordre (identifiants), après remplacements éventuels. */
  core: number[]
}

// Un objet peut appartenir à plusieurs groupes (ex. Rappel mortel : pénétration + anti-soins).
const groupsOf = new Map<string, number[]>()
UNIQUE_GROUPS.forEach((g, i) =>
  g.forEach((name) => groupsOf.set(norm(name), [...(groupsOf.get(norm(name)) ?? []), i]))
)

function conflicts(a: ItemInfo, b: ItemInfo): boolean {
  if (a.id === b.id || norm(a.name) === norm(b.name)) return true
  const ga = groupsOf.get(norm(a.name)) ?? []
  const gb = groupsOf.get(norm(b.name)) ?? []
  return ga.some((g) => gb.includes(g))
}

const METRIC_LABEL: Partial<Record<Metric, [string, string]>> = {
  ap: ['dégâts magiques', 'magic damage'],
  ad: ['dégâts physiques', 'physical damage'],
  mixed: ['dégâts mixtes', 'mixed damage'],
  tanky: ['adversaires résistants', 'tanky enemies'],
  armorStack: ['armure adverse', 'enemy armor'],
  mrStack: ['RM adverse', 'enemy MR'],
  cc: ['contrôles', 'crowd control'],
  heal: ['anti-soins', 'anti-heal'],
  shield: ['boucliers', 'shields'],
  burst: ['burst adverse', 'enemy burst'],
  crit: ['critiques adverses', 'enemy crits'],
  aa: ['attaques de base', 'auto attacks'],
  ahead: ['avance', 'ahead'],
  behind: ['retard', 'behind']
}
const metricLabel = (m: Metric): string | undefined => {
  const l = METRIC_LABEL[m]
  return l ? tr(l[0], l[1]) : undefined
}

interface Scored {
  item: ItemInfo
  score: number
  reason?: string
  defensive: boolean
}

const CONTEXT_LABEL: Record<SituationContext, [string, string]> = {
  all: ['souvent construit', 'often built'],
  ap: ['construit vs AP', 'built vs AP'],
  ad: ['construit vs AD', 'built vs AD'],
  heal: ['construit vs soins', 'built vs healing'],
  tank: ['construit vs tanks', 'built vs tanks'],
  cc: ['construit vs contrôles', 'built vs CC'],
  allyAp: ['construit avec alliés AP', 'built with AP allies'],
  allyAd: ['construit avec alliés AD', 'built with AD allies'],
  vsRanged: ['construit vs adversaire à distance', 'built vs ranged opponent'],
  vsMelee: ['construit vs adversaire de mêlée', 'built vs melee opponent'],
  vsAp: ['construit vs adversaire AP', 'built vs AP opponent'],
  vsAd: ['construit vs adversaire AD', 'built vs AD opponent'],
  ahead: ['construit en avance', 'built when ahead'],
  behind: ['construit en retard', 'built when behind']
}

/**
 * Score appris de la méta pour ce champion : dans les contextes qui ressemblent à la partie
 * (composition adverse, avance ou retard), à quel point les joueurs construisent cet objet (part
 * des parties) et son écart de taux de victoire par rapport aux autres objets achetés au même rang
 * et dans le même état de la partie (déjà lissé par la collecte).
 *
 * La part d'un objet dans un contexte est le signal le plus fiable : ce que les meilleurs joueurs
 * construisent davantage face à ce type d'équipe ou dans cette situation.
 */
function dataScore(
  item: ItemInfo,
  situational: JunglerBuild['situational'],
  threat: ThreatProfile
): { score: number; reason?: string } | null {
  if (!situational) return null
  const weights: Partial<Record<SituationContext, number>> = {
    all: 0.6,
    ...contextWeights(threat),
    ...stateWeights(threat)
  }
  const key = norm(item.name)
  const usual = situational.all?.items.find((x) => norm(x.item) === key)?.share ?? 0
  let sum = 0
  let weightSum = 0
  let best: { ctx: SituationContext; share: number; value: number } | null = null
  for (const [ctx, w] of Object.entries(weights) as [SituationContext, number][]) {
    const stats = situational[ctx]
    if (!stats || w <= 0) continue
    const entry = stats.items.find((x) => norm(x.item) === key)
    // Objet quasiment jamais construit dans ce contexte : léger malus.
    const value = entry ? entry.share * 0.9 + entry.lift * 6 : -0.05
    sum += w * value
    weightSum += w
    // Raison : nettement plus construit dans ce contexte que d'habitude.
    if (entry && ctx !== 'all' && entry.share >= 0.08 && entry.share - usual >= 0.04) {
      const gain = w * (entry.share - usual)
      if (!best || gain > best.value) best = { ctx, share: entry.share, value: gain }
    }
  }
  if (weightSum === 0) return null
  const reason = best
    ? `${tr(...CONTEXT_LABEL[best.ctx])} (${fmtPct(best.share)} ${tr('des parties', 'of games')})`
    : undefined
  return { score: sum / weightSum, reason }
}

/** Ajustement personnel d'un objet, appris de vos propres parties (voir engine/learning.ts). */
export type PersonalItemBonus = (itemName: string) => { bonus: number; reason?: string } | null

/** Parts du score d'un objet qui ne dépendent pas des données de la méta. */
interface ScoreParts {
  /** Règles : base + besoins de la partie (dégâts adverses, soins, contrôles, avance…). */
  rule: number
  ruleReason?: string
  /** Malus d'un objet anti-soins face à une équipe qui soigne peu. */
  healPenalty: number
  /** Face à ces adversaires précis et à leurs objets (déjà borné). */
  counter: number
  /** Même effet en victoires (somme des écarts mesurés, non bornée). */
  counterLift: number
  counterReason?: string
  personal: number
  personalReason?: string
  defensive: boolean
}

function scoreParts(
  item: ItemInfo,
  threat: ThreatProfile,
  personal?: PersonalItemBonus,
  counters?: ItemCounters,
  counterWeight = 1
): ScoreParts {
  const rule =
    ITEM_RULES[item.name] ??
    Object.entries(ITEM_RULES).find(([k]) => norm(k) === norm(item.name))?.[1]
  const m = threat.metrics
  // Objets défensifs : le besoin d'armure ou de résistance magique tient compte de ce que tu as
  // déjà (voir threat.defense), pas seulement de la part des dégâts adverses.
  const need: Record<Metric, number> =
    rule?.role === 'defense' ? { ...m, ad: threat.defense.ad, ap: threat.defense.ap } : m
  let score = rule ? rule.base : 0.1
  let bestMetric: Metric | null = null
  let bestContribution = 0
  if (rule) {
    for (const [metric, weight] of Object.entries(rule.w) as [Metric, number][]) {
      const c = weight * need[metric]
      score += c
      if (c > bestContribution) {
        bestContribution = c
        bestMetric = metric
      }
    }
  }
  let ruleReason: string | undefined
  if (bestMetric && bestContribution >= 0.3) {
    ruleReason = metricLabel(bestMetric)
    if ((bestMetric === 'fedAp' || bestMetric === 'fedAd') && (threat.fed ?? threat.focus))
      ruleReason = `vs ${(threat.fed ?? threat.focus)!.champ.label}`
  }
  // Face à ces adversaires précis et à leurs objets (mesuré en Master+, tous junglers confondus).
  // counterWeight : coefficient réglé par le pipeline de méta (1 sans réglage).
  const c = counterLift(item.name, threat, counters)
  // Raison affichée seulement si l'effet repose sur assez de parties (sinon il compte, sans plus).
  // (écarts déjà lissés par la collecte : 0,6 point est un effet établi.)
  const counterReason =
    c.best && c.lift >= 0.006 && c.best.lift >= 0.006 && c.best.games >= 100
      ? `vs ${c.best.foe} (+${fmtPct(c.best.lift, 1)})`
      : undefined
  // Vos résultats avec cet objet (bonus ou malus limité : les règles et la méta restent la base).
  const mine = personal?.(item.name)
  return {
    rule: score,
    ruleReason,
    // Un objet anti-soins n'a de sens que si l'adversaire soigne vraiment.
    healPenalty: rule?.w.heal && rule.w.heal >= 1 && m.heal < 0.45 ? -1 : 0,
    counter: Math.max(-0.6, Math.min(0.6, 6 * counterWeight * c.lift)),
    counterLift: counterWeight * c.lift,
    counterReason,
    personal: mine?.bonus ?? 0,
    personalReason: mine?.reason,
    defensive: rule?.role === 'defense' || rule?.role === 'utility'
  }
}

/** Raison finale : règle, puis donnée de la méta, puis adversaire précis, puis vos parties. */
function reasonOf(p: ScoreParts, learned?: string): string | undefined {
  let reason = p.ruleReason
  if (learned && !(reason && reason.startsWith('vs '))) reason = learned
  if (p.counterReason) reason = p.counterReason
  if (p.personalReason && !(reason && reason.startsWith('vs '))) reason = p.personalReason
  return reason
}

function scoreItem(
  item: ItemInfo,
  threat: ThreatProfile,
  optionIndex: number,
  situational?: JunglerBuild['situational'],
  personal?: PersonalItemBonus,
  counters?: ItemCounters,
  counterWeight = 1
): Scored {
  const p = scoreParts(item, threat, personal, counters, counterWeight)
  const m = threat.metrics
  let score = p.rule
  const learned = dataScore(item, situational, threat)
  const optionBonus = optionIndex >= 0 ? Math.max(0.1, 0.45 - optionIndex * 0.07) : 0
  if (learned) {
    // Données Master+ disponibles : elles décident, les règles écrites à la main ne font que
    // départager (poids 0,15 ; 0,5 avant le 1er décembre 2026). Face à un adversaire très en avance
    // ou en retard, la défense reprend du poids, là seulement où la collecte l'a mesurée gagnante
    // (menace filtrée par ruleThreat).
    const emergency = Math.max(m.fedAp, m.fedAd, m.behind)
    const ruleWeight = 0.15 + 0.85 * emergency
    score = ruleWeight * score + 1.4 * learned.score + 0.4 * optionBonus
  } else {
    score += optionBonus
  }
  // Malus d'un anti-soins face à une équipe qui soigne peu : règle, seulement sans mesure (avec les
  // parts mesurées par contexte, un anti-soins peu construit face à ce type d'équipe est déjà bas).
  score += (learned ? 0 : p.healPenalty) + p.counter + p.personal
  return { item, score, reason: reasonOf(p, learned?.reason), defensive: p.defensive }
}

/** Mesures de l'objet suivant utilisables (assez de parties de ce champion à ce stade). */
const NEXT_MIN_GAMES = 100
/**
 * Achats d'un objet par ce champion à ce stade pour que son estimation compte. En dessous, elle
 * vient presque entièrement des autres champions du poste (Médaillon de l'Iron Solari sur Lee Sin :
 * 11 achats, l'effet est celui des tanks) : l'objet passe derrière les objets mesurés.
 */
const NEXT_ITEM_MIN = 100
/** Écart de score (en victoires) → points du plan : 4 points d'écart ≈ un besoin net des règles. */
const NEXT_SCALE = 25
const NEXT_CAP = 1.2
/** Effet maximal des objets face aux adversaires précis (2,4 points de victoire). */
const COUNTER_CAP = 0.6
/**
 * Écart de score pour remplacer le 3e objet du cœur (≈ 1,6 point de victoire mesuré). Abaissé de
 * 0,5 à 0,4 le 20 novembre 2026, une fois l'objet suivant vérifié sur plus de 365 000 achats.
 */
const NEXT_SWAP = 0.4
/**
 * Écart de score pour remplacer le 2e objet du cœur (≈ 2 points de victoire mesurés) : plus que pour
 * le 3e, la famille de build reposant sur ses deux premiers objets. Seulement si l'objet suivant est
 * vérifié pour le 2e objet sur les parties du lendemain (nextModel.second).
 */
const NEXT_SECOND = 0.5
/**
 * Garde-fous du plan (28 décembre 2026) : depuis que la collecte a retiré le seuil d'achats
 * (meta.advice.minItem = 0), un objet presque jamais construit par ce champion pouvait entrer dans
 * le plan sur la seule foi des autres champions (Coiffe de Rabadon sur Warwick : 5 achats sur
 * 17 000 parties). Les objets de la méta du champion (cœur, options) en sont exemptés.
 * - plan : au moins 50 achats de ce champion et 1 % de ses joueurs (Convergence de Zeke sur
 *   Warwick : 88 achats, 0,5 %) ;
 * - « Si besoin » : au moins 20 achats et 0,3 %.
 */
const PLAN_ITEM_MIN = { games: 50, share: 0.01 }
const ALT_ITEM_MIN = { games: 20, share: 0.003 }
/**
 * Remplacer un objet du cœur : seulement par un objet que les joueurs de ce champion construisent
 * vraiment à ce stade (au moins 300 achats et 5 % d'entre eux après les objets précédents). Avant :
 * Ange gardien, acheté par 1 % des Warwick, remplaçait le 2e objet sur la foi de l'effet mesuré
 * sur tous les champions du poste.
 */
const CORE_SWAP_MIN = 300
const CORE_SWAP_SHARE = 0.05
/**
 * Stabilité : l'objet du cœur affiché juste avant (2e ou 3e) reste tant qu'un autre ne le dépasse
 * pas de cet écart en plus (sur Amumu, le 2e objet changeait quatre fois en huit minutes).
 */
const PLAN_HYSTERESIS = 0.3

/** Options du plan qui dépendent de ce que l'app a déjà affiché dans cette partie. */
export interface PlanOptions {
  /** 2e et 3e objets du cœur affichés juste avant (identifiants), pour ne pas changer sans raison. */
  previous?: { second?: number; third?: number }
  /** Familier pris dans cette partie (il disparaît de l'inventaire une fois évolué). */
  petTaken?: number
}

/** Un objet se revend 70 % de son prix. */
const SELL_RATIO = 0.7
/**
 * Écart de score pour conseiller un échange en fin de build : bien plus que pour un achat, la
 * revente coûtant 30 % de l'objet (un anti-soins face à une équipe qui ne soigne pas, par exemple).
 */
const SWAP_MIN = 0.8
/** Objets à charges : la revente perd leur progression, ils ne sont jamais proposés à la vente. */
const KEEP_ON_SELL = new Set(["Mejai's Soulstealer", 'Heartsteel', 'Hubris'].map(norm))

/**
 * Explication d'un choix fondé sur les mesures de l'objet suivant (écarts corrigés par la pente
 * mesurée ; aucune explication tirée des données si elles ne se vérifient pas le lendemain).
 */
function nextReason(gd: GameData, e: NextEstimate, model: NextModel): string | undefined {
  if (model.slope < 0.3) return undefined
  const pt = (x: number): string => `+${fmtNumber(x * 100, 1)} ${tr('pt', 'pts')}`
  if (e.best && e.best.value * model.slope >= 0.006) {
    const label = gd.itemsByName.get(norm(e.best.item))?.label ?? e.best.item
    return tr(`va avec ${label}`, `pairs with ${label}`)
  }
  if (e.lift * model.slope >= 0.006)
    return tr(
      `${pt(e.lift * model.slope)} de victoires à or égal`,
      `${pt(e.lift * model.slope)} win rate at equal gold`
    )
  if (e.share >= 0.3)
    return tr(
      `pris par ${fmtPct(e.share)} des joueurs après ces objets`,
      `${fmtPct(e.share)} of players take it after these items`
    )
  return undefined
}

function chooseBoots(
  gd: GameData,
  defaultBoots: ItemInfo | undefined,
  archetype: Archetype,
  threat: ThreatProfile,
  measured = false
): { item: ItemInfo | undefined; reason?: string } {
  const m = threat.metrics
  const steel = gd.itemsByName.get(norm(BOOTS.steelcaps))
  const merc = gd.itemsByName.get(norm(BOOTS.mercury))
  if (threat.enemies.length === 0) return { item: defaultBoots }
  // Bottes déjà choisies d'après les parties de ce contexte (avantage établi par les données) : les
  // règles ne les changent plus, même face à un adversaire très en avance (avant le 1er décembre
  // 2026, elles reprenaient la main : la preuve de la défense porte sur les objets, pas les bottes).
  if (measured) return { item: defaultBoots }
  // Besoin d'armure ou de résistance magique compte tenu de ce que tu as déjà (threat.defense).
  const steelNeed = threat.defense.ad * 0.8 + m.aa * 0.5 + m.crit * 0.3 + m.fedAd * 0.5
  const mercNeed = threat.defense.ap * 0.8 + m.cc * 0.7 + m.fedAp * 0.5
  const defaultIsDefensive =
    !!defaultBoots &&
    (norm(defaultBoots.name) === norm(BOOTS.steelcaps) ||
      norm(defaultBoots.name) === norm(BOOTS.mercury))
  // Les champions qui jouent des bottes offensives ne les changent que face à une menace nette.
  const canSwap =
    defaultIsDefensive || ['AD_FIGHTER', 'TANK', 'AD_CARRY', 'AP_FIGHTER'].includes(archetype)
  const threshold = defaultIsDefensive ? 0 : 1.0
  if (!canSwap) return { item: defaultBoots }
  if (mercNeed > steelNeed && mercNeed >= threshold && merc)
    return {
      item: merc,
      reason:
        m.cc >= 0.6 ? tr('contrôles + magie', 'CC + magic') : tr('dégâts magiques', 'magic damage')
    }
  if (steelNeed >= mercNeed && steelNeed >= threshold && steel)
    return {
      item: steel,
      reason:
        m.aa >= 0.5
          ? tr('attaques de base', 'auto attacks')
          : tr('dégâts physiques', 'physical damage')
    }
  return { item: defaultBoots }
}

/** L'objet se construit-il (directement ou non) à partir de ce composant ? */
function buildsFrom(gd: GameData, item: ItemInfo, componentId: number, depth = 0): boolean {
  if (depth > 4) return false
  return item.from.some((id) => {
    if (id === componentId) return true
    const sub = gd.items.get(id)
    return sub ? buildsFrom(gd, sub, componentId, depth + 1) : false
  })
}

/** Composant anti-soins (Blessures graves) dans la recette d'un objet. */
function antiHealComponentOf(gd: GameData, item: ItemInfo): ItemInfo | undefined {
  const queue = [...item.from]
  while (queue.length) {
    const comp = gd.items.get(queue.shift()!)
    if (!comp) continue
    if (comp.grievous && !comp.isLegendary) return comp
    queue.push(...comp.from)
  }
  return undefined
}

/** Valeur de composants déjà possédés pour un objet (consomme l'inventaire). */
/** Familier de jungle (Scorchclaw, Gustwalker, Mosstomper), y compris ses formes évoluées. */
export const isJunglePet = (i: ItemInfo): boolean =>
  i.tags.includes('Jungle') &&
  !i.tags.includes('Consumable') &&
  !i.tags.includes('Trinket') &&
  i.into.length === 0 &&
  i.total >= 300

function ownedComponentValue(gd: GameData, item: ItemInfo, inventory: Map<number, number>): number {
  let value = 0
  for (const compId of item.from) {
    const comp = gd.items.get(compId)
    if (!comp) continue
    const n = inventory.get(compId) ?? 0
    if (n > 0) {
      inventory.set(compId, n - 1)
      value += comp.total
    } else value += ownedComponentValue(gd, comp, inventory)
  }
  return value
}

/**
 * Composant à acheter quand l'objet complet n'est pas abordable : le plus cher, mais celui qui
 * protège de la menace du moment passe devant (`prefer` : RM face à un mage en avance, armure face
 * à un AD, anti-soins face aux soins, là où la collecte mesure que cette défense fait gagner).
 */
function bestComponent(
  gd: GameData,
  item: ItemInfo,
  gold: number,
  inventory: Map<number, number>,
  prefer?: (c: ItemInfo) => boolean
): ItemInfo | null {
  const value = (c: ItemInfo): number => c.total + (prefer?.(c) ? 350 : 0)
  let best: ItemInfo | null = null
  const visit = (it: ItemInfo): void => {
    for (const compId of it.from) {
      const comp = gd.items.get(compId)
      if (!comp) continue
      if ((inventory.get(compId) ?? 0) > 0) continue
      if (comp.total <= gold && (!best || value(comp) > value(best))) best = comp
      visit(comp)
    }
  }
  visit(item)
  return best
}

/**
 * Menace vue par les règles écrites à la main : la défense face à un adversaire très en avance (ou
 * qui te tue), ou quand l'équipe est en retard, n'y est prioritaire que là où la collecte a mesuré
 * qu'elle fait gagner (nextModel.defense) ; ailleurs, seules les mesures de l'objet suivant, qui
 * tiennent compte de ces situations, décident.
 */
export function ruleThreat(threat: ThreatProfile, trust?: NextModel['defense']): ThreatProfile {
  if (!trust) return threat
  const m = threat.metrics
  return {
    ...threat,
    metrics: {
      ...m,
      fedAp: m.fedAp * trust.fedAp,
      fedAd: m.fedAd * trust.fedAd,
      behind: m.behind * trust.behind
    }
  }
}

export function buildItemPlan(
  gd: GameData,
  build: JunglerBuild,
  liveThreat: ThreatProfile,
  me: LivePlayer | null,
  currentGold: number,
  personal?: PersonalItemBonus,
  counters?: ItemCounters,
  counterWeight = 1,
  nextModel: NextModel = DEFAULT_NEXT_MODEL,
  opts: PlanOptions = {}
): ItemPlan {
  // Version du conseil choisie par la collecte (meta.advice) : objets face aux adversaires précis,
  // défense mesurée et seuil d'achats, gardés seulement s'ils ne coûtent pas de victoires.
  const advice = nextModel.advice
  if (advice?.counters === false) counterWeight = 0
  const itemMin = advice?.minItem ?? NEXT_ITEM_MIN
  // Règles : défense prioritaire seulement si mesurée gagnante ; mesures : la partie telle quelle.
  const threat = ruleThreat(liveThreat, nextModel.defense)
  const unresolved: string[] = []
  const resolve = (name: string): ItemInfo | undefined => {
    const it = gd.itemsByName.get(norm(name))
    if (!it) unresolved.push(name)
    return it
  }
  const m = threat.metrics

  // Inventaire en partie. Un objet qui a évolué (Bâton de l'archange → Étreinte du séraphin,
  // Manamune → Muramana, Approche de l'hiver → Fimbulwinter…) compte sous sa forme achetée : le
  // plan ne le croit pas vendu et ne libère pas sa place. Il s'affiche sous sa forme actuelle.
  const inventory = new Map<number, number>()
  const evolved = new Map<number, ItemInfo>()
  for (const it of me?.items ?? []) {
    const id = baseItemId(gd, it.itemID)
    if (id !== it.itemID) {
      const now = gd.items.get(it.itemID)
      if (now) evolved.set(id, now)
    }
    inventory.set(id, (inventory.get(id) ?? 0) + Math.max(1, it.count))
  }
  const ownsId = (id: number): boolean => (inventory.get(id) ?? 0) > 0
  const ownedItems = [...inventory.keys()]
    .map((id) => gd.items.get(id))
    .filter((i): i is ItemInfo => !!i)
  const ownedLegendaries = ownedItems.filter((i) => i.isLegendary)
  const ownedBoots = ownedItems.find((i) => i.isBoots)

  // Départ : celui de la méta (ou du poste), sinon familier + potion en jungle.
  const starter = (
    build.start?.length
      ? build.start.map(resolve)
      : [build.pet ? resolve(build.pet) : undefined, gd.itemsByName.get(norm(POTION))]
  ).filter((i): i is ItemInfo => !!i)

  const core = build.core.map(resolve).filter((i): i is ItemInfo => !!i)
  const optionNames = build.options.map(norm)
  const pool = new Map<number, ItemInfo>()
  // Objets réellement construits par les joueurs Master+ dans au moins un contexte (≥ 8 %).
  const learnedNames = Object.values(build.situational ?? {}).flatMap((ctx) =>
    (ctx?.items ?? []).filter((x) => x.share >= 0.08).map((x) => x.item)
  )
  for (const name of [
    ...ARCHETYPE_POOLS[build.archetype],
    ...build.options,
    ...learnedNames,
    ANTI_HEAL[build.archetype].final
  ]) {
    const it = gd.itemsByName.get(norm(name))
    if (it && it.isLegendary) pool.set(it.id, it)
    else if (!it && build.options.includes(name)) unresolved.push(name)
  }
  for (const c of core) pool.delete(c.id)
  // Champion à formes : objets propres à l'autre forme écartés.
  const excluded = new Set((build.excludeItems ?? []).map(norm))
  const allowed = (it: ItemInfo): boolean => !excluded.has(norm(it.name))
  for (const [id, it] of pool) if (!allowed(it)) pool.delete(id)
  // Champion à formes : le build de la forme suivie. Les mesures d'objets suivants réunissent les
  // deux formes (Ange gardien, mesuré sur toutes les parties de Kayn, remplaçait le Couperet noir de
  // Rhaast) : le cœur de la forme n'est pas remplacé, et les objets suivants sont pris parmi ceux
  // de la forme d'abord, classés par ces mesures (puis les autres s'il en manque).
  const formSet = build.formItems?.length ? new Set(build.formItems.map(norm)) : null
  const inForm = (it: ItemInfo): boolean => !formSet || formSet.has(norm(it.name))
  // Objet suivant mesuré pour ce champion : les objets réellement achetés du 3e au 6e rang.
  const nextStats = build.next && build.next.n >= NEXT_MIN_GAMES ? build.next : undefined
  const nextKey = new Map<string, string>()
  if (nextStats) {
    for (const k of [
      ...Object.keys(nextStats.base),
      ...Object.keys(nextStats.after),
      ...Object.values(nextStats.after).flatMap((g) => Object.keys(g.i))
    ])
      nextKey.set(norm(k), k)
    for (const k of Object.keys(nextStats.base)) {
      const it = gd.itemsByName.get(norm(k))
      if (it && it.isLegendary && allowed(it) && !core.some((c) => c.id === it.id))
        pool.set(it.id, it)
    }
  }

  // Composants importants déjà achetés : on privilégie les objets qui les terminent (l'or investi
  // n'est pas perdu et le plan ne change pas de direction en cours de partie).
  const startedComponents = ownedItems.filter(
    (i) =>
      !i.isLegendary &&
      !i.isBoots &&
      i.total >= 700 &&
      !i.tags.includes('Consumable') &&
      !i.tags.includes('Jungle') &&
      !i.tags.includes('Trinket')
  )
  const scored = [...pool.values()]
    .map((it) => {
      const sc = scoreItem(
        it,
        threat,
        optionNames.indexOf(norm(it.name)),
        build.situational,
        personal,
        counters,
        counterWeight
      )
      const started = startedComponents.find((c) => buildsFrom(gd, it, c.id))
      if (started) {
        sc.score += 0.5
        sc.reason = `${tr('termine', 'completes')} ${started.label}`
      }
      return sc
    })
    .sort((a, b) => b.score - a.score)

  // Objet suivant mesuré (3e au 6e objet) : classement des candidats après les objets `taken`
  // (et ceux possédés hors plan), selon la partie, les adversaires précis, la défense mesurée face à
  // une menace et tes parties. `extra` : candidats en plus de la réserve (le 3e objet du cœur).
  // Depuis le 1er décembre 2026, plus aucune règle écrite à la main ici (poids 0,15 en partie calme,
  // jusqu'à 1 face à une menace) : seulement des mesures, toutes en victoires (×NEXT_SCALE).
  const contexts = nextContexts(liveThreat)
  // Défense face à une menace (meta.defense) : gain mesuré des achats défensifs adaptés, à or égal
  // (RM face à un adversaire AP très en avance, armure face à un AD, résistances ou PV quand
  // l'équipe est en retard), là seulement où il est nettement positif ; selon l'intensité de la
  // menace dans cette partie.
  const fedFoe = threat.fed ?? threat.focus
  const defenseOf = (it: ItemInfo): { bonus: number; reason?: string } => {
    const gain = nextModel.defenseGain
    if (!gain || advice?.defense === false) return { bonus: 0 }
    const s = it.stats
    const mr = (s.FlatSpellBlockMod ?? 0) > 0
    const armor = (s.FlatArmorMod ?? 0) > 0
    const hp = (s.FlatHPPoolMod ?? 0) > 0
    const fed = fedFoe ? `vs ${fedFoe.champ.label}` : undefined
    const cases: [number, string | undefined][] = [
      [mr ? gain.fedAp * m.fedAp : 0, fed],
      [armor ? gain.fedAd * m.fedAd : 0, fed],
      [mr || armor || hp ? gain.behind * m.behind : 0, tr('équipe en retard', 'team behind')],
      [it.grievous ? gain.heal * m.heal : 0, tr('anti-soins', 'anti-heal')]
    ]
    const [value, why] = cases.sort((a, b) => b[0] - a[0])[0]
    const bonus = NEXT_SCALE * value
    return { bonus, reason: bonus >= 0.1 ? why : undefined }
  }
  const parts = new Map<number, ScoreParts>()
  const partsOf = (it: ItemInfo): ScoreParts => {
    let p = parts.get(it.id)
    if (!p) parts.set(it.id, (p = scoreParts(it, threat, personal, counters, counterWeight)))
    return p
  }
  const keyOf = (it: ItemInfo): string => nextKey.get(norm(it.name)) ?? it.name
  // `free` : objet possédé qu'on envisage de revendre (fin de build) : il redevient candidat.
  // Objets de la méta du champion (cœur, options, forme, contextes) : jamais écartés pour rareté.
  const metaNames = new Set(
    [...build.core, ...build.options, ...(build.formItems ?? []), ...learnedNames].map(norm)
  )
  // Objet mesuré mais presque jamais construit par ce champion (voir PLAN_ITEM_MIN).
  const rare = (it: ItemInfo, min: { games: number; share: number }): boolean => {
    if (metaNames.has(norm(it.name))) return false
    const b = nextStats?.base[keyOf(it)]
    return !!b && (b[0] < min.games || b[2] < min.share)
  }
  const rankNext = (
    taken: ItemInfo[],
    extra: ItemInfo[] = [],
    free: ItemInfo | null = null,
    minGames = PLAN_ITEM_MIN
  ): Scored[] => {
    const owned = free ? ownedLegendaries.filter((o) => o.id !== free.id) : ownedLegendaries
    const offPlan = owned.filter((o) => !taken.some((t) => t.id === o.id))
    const have = [...new Set([...offPlan, ...taken].map(keyOf))]
    const avail = [...pool.values(), ...extra.filter((x) => !pool.has(x.id))].filter(
      (c) =>
        (!ownsId(c.id) || c.id === free?.id) &&
        !taken.some((t) => conflicts(t, c)) &&
        !owned.some((o) => conflicts(o, c))
    )
    const est = new Map<number, NextEstimate>()
    for (const c of avail) {
      const e = nextEstimate(nextStats, keyOf(c), have, contexts)
      // (l'objet possédé qu'on envisage de revendre garde son estimation, même rare.)
      if (e && (e.games >= itemMin || c.id === free?.id)) est.set(c.id, e)
    }
    const usable = avail.filter(
      (c) => !est.get(c.id)?.excluded && (c.id === free?.id || !rare(c, minGames))
    )
    const values = usable
      .filter((c) => est.has(c.id))
      .map((c) => nextScore(est.get(c.id)!, nextModel))
    const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0
    // Objet jamais acheté à ce stade par ce champion : derrière tous les objets mesurés.
    const floor = values.length ? NEXT_SCALE * (Math.min(...values) - mean) - 0.2 : 0
    // Composants réservés : ceux qui servent à un objet prévu avant celui-ci et pas encore acheté
    // (Marteau de Caulfield pour l'Éclipse, Sceau d'acier pour l'Ange gardien) ne comptent pas
    // comme un début de l'objet suivant. Avant (29 décembre 2026, Lee Sin), la Danse de la mort
    // remplaçait le Couperet noir dès que l'un d'eux était en inventaire, puis le rendait.
    const reserved = new Map<number, number>()
    for (const t of taken) {
      if (ownsId(t.id)) continue
      for (const x of startedComponents)
        if (buildsFrom(gd, t, x.id)) reserved.set(x.id, (reserved.get(x.id) ?? 0) + 1)
    }
    const unreserved = startedComponents.filter(
      (x) => (inventory.get(x.id) ?? 0) > (reserved.get(x.id) ?? 0)
    )
    return usable
      .map((c) => {
        const p = partsOf(c)
        const e = est.get(c.id)
        const part = e
          ? Math.max(-NEXT_CAP, Math.min(NEXT_CAP, NEXT_SCALE * (nextScore(e, nextModel) - mean)))
          : Math.max(-NEXT_CAP, floor)
        const startedComp = unreserved.find((x) => buildsFrom(gd, c, x.id))
        const defense = defenseOf(c)
        // Adversaires précis : écart mesuré × coefficient du réglage, en victoires comme le reste
        // (le facteur 6 d'avant, écrit à la main, les comptait quatre fois moins).
        const counter = Math.max(-COUNTER_CAP, Math.min(COUNTER_CAP, NEXT_SCALE * p.counterLift))
        const score = part + defense.bonus + counter + p.personal + (startedComp ? 0.5 : 0)
        const reason = startedComp
          ? `${tr('termine', 'completes')} ${startedComp.label}`
          : reasonOf(
              { ...p, ruleReason: defense.reason },
              e ? nextReason(gd, e, nextModel) : undefined
            )
        return { item: c, score, reason, defensive: p.defensive }
      })
      .sort((a, b) => b.score - a.score)
  }

  // Cœur, avec remplacement du 3e objet si la partie l'exige vraiment.
  const coreSteps: BuildStep[] = core.map((item) => ({ item, kind: 'core' as const, owned: false }))
  // - le 3e objet est offensif et un objet défensif devient indispensable ;
  // - ou le 3e objet est défensif mais protège mal contre la menace réelle (ex. Danse de la mort
  //   face à une équipe presque entièrement AP).
  // Avec l'objet suivant mesuré : le 3e objet n'est remplacé que si un autre gagne nettement plus
  // après les deux premiers, dans cette partie (adversaire très en avance, composition…).
  // 2e objet : remplacé seulement si un autre gagne nettement plus après le 1er, dans cette partie
  // (s'il s'agit du 3e objet du cœur, les deux échangent leur place).
  // Remplaçant possible d'un objet du cœur : un autre objet du cœur, ou un objet que les joueurs de
  // ce champion construisent vraiment à ce stade (voir CORE_SWAP_MIN).
  const coreIds = new Set(core.map((c) => c.id))
  const swapCandidate = (x: Scored, taken: ItemInfo[]): boolean => {
    if (coreIds.has(x.item.id)) return true
    const e = nextEstimate(nextStats, keyOf(x.item), [...new Set(taken.map(keyOf))], contexts)
    return !!e && e.games >= CORE_SWAP_MIN && e.share >= CORE_SWAP_SHARE
  }
  // Choix entre l'objet prévu et le meilleur remplaçant. Stabilité : l'objet affiché juste avant
  // compte PLAN_HYSTERESIS de plus (pour changer, il faut le dépasser nettement ; un remplaçant
  // affiché reste tant qu'il garde presque son avance).
  const decide = (
    ranked: Scored[],
    current: ItemInfo,
    margin: number,
    previous: number | undefined
  ): Scored | null => {
    const sticky = ranked
      .map((x) => ({ x, score: x.score + (x.item.id === previous ? PLAN_HYSTERESIS : 0) }))
      .sort((a, b) => b.score - a.score)
    const currentScore = sticky.find((y) => y.x.item.id === current.id)?.score ?? -Infinity
    const best = sticky[0]
    return best && best.x.item.id !== current.id && best.score - currentScore >= margin
      ? best.x
      : null
  }
  if (
    nextStats &&
    !formSet &&
    nextModel.second &&
    coreSteps.length >= 2 &&
    !ownsId(coreSteps[1].item.id) &&
    !coreSteps.slice(2).some((s) => ownsId(s.item.id))
  ) {
    const second = coreSteps[1].item
    const taken = core.slice(0, 1)
    const ranked = rankNext(taken, [second, ...core.slice(2)]).filter((x) =>
      swapCandidate(x, taken)
    )
    const best = decide(ranked, second, NEXT_SECOND, opts.previous?.second)
    if (best) {
      const later = coreSteps.findIndex((s, i) => i >= 2 && s.item.id === best.item.id)
      if (later >= 0) coreSteps[later] = { item: second, kind: 'core', owned: false }
      else {
        pool.delete(best.item.id)
        pool.set(second.id, second)
      }
      coreSteps[1] = {
        item: best.item,
        kind: 'core',
        owned: false,
        reason: best.reason,
        swapped: true
      }
    }
  }
  if (nextStats && !formSet && coreSteps.length === 3 && !ownsId(coreSteps[2].item.id)) {
    const third = coreSteps[2].item
    const taken = coreSteps.slice(0, 2).map((s) => s.item)
    const ranked = rankNext(taken, [third]).filter((x) => swapCandidate(x, taken))
    const best = decide(ranked, third, NEXT_SWAP, opts.previous?.third)
    if (best) {
      coreSteps[2] = {
        item: best.item,
        kind: 'core',
        owned: false,
        reason: best.reason,
        swapped: true
      }
      pool.delete(best.item.id)
      pool.set(third.id, third)
    }
  }
  const urgent = nextStats
    ? undefined
    : scored.find(
        (s) => s.defensive && s.score >= 1.15 && !core.slice(0, 2).some((c) => conflicts(c, s.item))
      )
  if (urgent && coreSteps.length === 3) {
    const third = coreSteps[2].item
    const thirdRule = ITEM_RULES[third.name]
    const thirdOwned = ownsId(third.id)
    const thirdScore = scoreItem(
      third,
      threat,
      -1,
      build.situational,
      personal,
      counters,
      counterWeight
    ).score
    const thirdIsDamage = !thirdRule || thirdRule.role === 'damage'
    if (!thirdOwned && (thirdIsDamage || urgent.score - thirdScore >= 0.45)) {
      coreSteps[2] = {
        item: urgent.item,
        kind: 'core',
        owned: false,
        reason: urgent.reason,
        swapped: true
      }
      scored.splice(scored.indexOf(urgent), 1)
      scored.unshift({ item: third, score: 1, defensive: false })
      pool.delete(urgent.item.id)
      pool.set(third.id, third)
    }
  }

  // Bottes.
  // (bottes mesurées : choisies par les données selon le contexte, ou options mesurées pour ce
  // champion dont celle du build reste la meilleure ici ; les règles seulement sans mesure.)
  const boots = chooseBoots(
    gd,
    resolve(build.boots),
    build.archetype,
    threat,
    !!build.bootsLocked || (build.choices?.boots?.length ?? 0) >= 2
  )
  const steps: BuildStep[] = []
  // Familier de jungle : premier achat de la partie.
  const pet = build.pet ? gd.itemsByName.get(norm(build.pet)) : undefined
  if (pet)
    steps.push({
      item: pet,
      kind: 'starter',
      owned: false,
      reason: tr('familier de jungle', 'jungle pet')
    })
  // Hors jungle : départ (anneau de Doran, larme…), avec ses potions.
  if (!pet && starter.length) {
    const main = starter.find((i) => !i.tags.includes('Consumable')) ?? starter[0]
    const extras = new Map<string, number>()
    for (const i of starter) if (i !== main) extras.set(i.label, (extras.get(i.label) ?? 0) + 1)
    const extra = [...extras].map(([label, n]) => (n > 1 ? `${n} × ${label}` : label)).join(', ')
    steps.push({
      item: main,
      kind: 'starter',
      owned: false,
      reason: extra ? `+ ${extra}` : undefined
    })
  }
  // Bottes : au moment le plus courant pour ce champion (mesuré, voir engine/choices), après le
  // 1er objet par défaut.
  const bootsStep: BuildStep | null = ownedBoots
    ? { item: ownedBoots, kind: 'boots', owned: true }
    : boots.item
      ? { item: boots.item, kind: 'boots', owned: false, reason: boots.reason }
      : null
  const timing = build.bootsTiming ?? 'first'
  if (bootsStep && timing === 'early') steps.push(bootsStep)
  if (coreSteps[0]) steps.push(coreSteps[0])
  if (bootsStep && timing === 'first') steps.push(bootsStep)
  if (coreSteps[1]) steps.push(coreSteps[1])
  if (bootsStep && timing === 'later') steps.push(bootsStep)
  steps.push(...coreSteps.slice(2))

  // Situationnels : on complète jusqu'à 5 légendaires en tenant compte de l'inventaire.
  const legendaryInPlan = (): ItemInfo[] =>
    steps.filter((s) => s.item.isLegendary).map((s) => s.item)
  const situational: BuildStep[] = []
  const alternatives: BuildStep[] = []
  if (nextStats) {
    // Objet par objet : le suivant est celui qui gagne le plus, à or égal, après les objets déjà
    // prévus ou possédés (mesuré chaque nuit, et vérifié sur les parties du lendemain), corrigé
    // par les besoins de la partie (règles, adversaires précis, tes parties).
    for (;;) {
      const taken = [...legendaryInPlan(), ...situational.map((x) => x.item)]
      if (taken.length >= MAX_LEGENDARIES) break
      const ranked = rankNext(taken)
      const best = ranked.find((s) => inForm(s.item)) ?? ranked[0]
      if (!best) break
      situational.push({ item: best.item, kind: 'situational', owned: false, reason: best.reason })
    }
    // Autres bons choix : ceux qui suivraient le mieux le build prévu.
    const planned = [...legendaryInPlan(), ...situational.map((x) => x.item)]
    for (const s of rankNext(
      situational.length ? planned.slice(0, -1) : planned,
      [],
      null,
      ALT_ITEM_MIN
    ))
      if (alternatives.length < 4 && !planned.some((t) => conflicts(t, s.item)))
        alternatives.push({ item: s.item, kind: 'situational', owned: false, reason: s.reason })
  } else {
    const order = formSet
      ? [...scored.filter((s) => inForm(s.item)), ...scored.filter((s) => !inForm(s.item))]
      : scored
    for (const s of order) {
      const taken = [...legendaryInPlan(), ...situational.map((x) => x.item)]
      if (taken.some((t) => conflicts(t, s.item))) continue
      if (ownedLegendaries.some((o) => conflicts(o, s.item) && o.id !== s.item.id)) continue
      const step: BuildStep = { item: s.item, kind: 'situational', owned: false, reason: s.reason }
      if (taken.length < MAX_LEGENDARIES) situational.push(step)
      else if (alternatives.length < 4) alternatives.push(step)
    }
  }

  // Anti-soins : un seul objet complet, cohérent avec ce qui a déjà été acheté.
  // - un composant anti-soins est déjà dans l'inventaire → on termine l'objet qu'il construit ;
  // - sinon, beaucoup de soins adverses et rien de prévu → l'objet anti-soins de l'archétype.
  const plannedLegendaries = (): ItemInfo[] => [
    ...legendaryInPlan(),
    ...situational.map((x) => x.item)
  ]
  const ownsGrievousLegendary = ownedLegendaries.some((i) => i.grievous)
  const ownedGrievousComp = ownedItems.find((i) => i.grievous && !i.isLegendary)
  let antiHealTarget: ItemInfo | undefined
  let antiHealReason = tr('anti-soins', 'anti-heal')
  if (!ownsGrievousLegendary && ownedGrievousComp) {
    const completions = [...gd.items.values()].filter(
      (i) =>
        i.isLegendary &&
        i.grievous &&
        gd.itemsByName.get(norm(i.name)) === i &&
        buildsFrom(gd, i, ownedGrievousComp.id)
    )
    antiHealTarget =
      completions.find((i) => plannedLegendaries().some((p) => p.id === i.id)) ??
      completions.find((i) => norm(i.name) === norm(ANTI_HEAL[build.archetype].final)) ??
      completions[0]
    antiHealReason = `${tr('termine', 'completes')} ${ownedGrievousComp.label}`
  } else if (
    !ownsGrievousLegendary &&
    m.heal >= 0.55 &&
    !plannedLegendaries().some((i) => i.grievous)
  ) {
    const target = gd.itemsByName.get(norm(ANTI_HEAL[build.archetype].final))
    // Objet anti-soins imposé face aux soins : seulement si la collecte mesure qu'il fait gagner
    // dans ces parties (achats anti-soins face aux équipes qui soignent, tous champions du poste,
    // meta.defense.heal ; ou ce champion, +0,3 point), et pas si ce champion y perd nettement. Avant
    // le 1er décembre 2026 : imposé d'office sauf si la mesure le contredisait. Champion sans aucune
    // mesure : règle d'avant, tant que la collecte ne l'a pas mesurée perdante.
    const own =
      target && nextStats && nextModel.slope >= 0.3
        ? (nextStats.ctx.heal?.[keyOf(target)]?.[1] ?? 0) * nextModel.slope
        : 0
    const healGain = nextModel.defenseGain?.heal ?? 0
    const measured = !!nextStats || !!build.situational
    if (
      measured ? (healGain > 0 || own >= 0.003) && own > -0.003 : (nextModel.defense?.heal ?? 1) > 0
    )
      antiHealTarget = target
  }
  if (
    antiHealTarget &&
    !ownedLegendaries.some((o) => conflicts(o, antiHealTarget!)) &&
    !legendaryInPlan().some((i) => conflicts(i, antiHealTarget!))
  ) {
    const target = antiHealTarget
    // Un seul anti-soins : les autres objets anti-soins prévus passent en alternatives.
    for (let i = situational.length - 1; i >= 0; i--) {
      if (
        situational[i].item.id !== target.id &&
        (situational[i].item.grievous || conflicts(situational[i].item, target))
      )
        alternatives.unshift(...situational.splice(i, 1))
    }
    const existing = situational.findIndex((x) => x.item.id === target.id)
    if (existing >= 0) situational.splice(existing, 1)
    if (plannedLegendaries().length >= MAX_LEGENDARIES) {
      const idx = situational.map((x) => ownsId(x.item.id)).lastIndexOf(false)
      if (idx >= 0) alternatives.unshift(...situational.splice(idx, 1))
    }
    if (plannedLegendaries().length < MAX_LEGENDARIES) {
      situational.unshift({
        item: target,
        kind: 'situational',
        owned: false,
        reason: antiHealReason
      })
    }
  }

  // Composant anti-soins tôt (avant le 2e objet légendaire) : toujours celui de l'objet anti-soins
  // prévu, pour que l'or investi serve plus tard. Règle (moment non mesuré) : seulement sans objet
  // suivant mesuré, qui place lui-même l'anti-soins à son rang.
  if (
    !nextStats &&
    m.heal >= 0.5 &&
    ownedLegendaries.length < 2 &&
    !ownedItems.some((i) => i.grievous)
  ) {
    const plannedAntiHeal = [...plannedLegendaries()].find((i) => i.grievous)
    const comp = plannedAntiHeal ? antiHealComponentOf(gd, plannedAntiHeal) : undefined
    if (comp && plannedAntiHeal) {
      const bootsIdx = steps.findIndex((x) => x.kind === 'boots')
      const at = bootsIdx >= 0 ? bootsIdx + 1 : Math.min(steps.length, 2)
      steps.splice(at, 0, {
        item: comp,
        kind: 'antiheal',
        owned: false,
        reason: `${tr('anti-soins tôt', 'early anti-heal')} → ${plannedAntiHeal.label}`
      })
    }
  }
  alternatives.splice(4)
  steps.push(...situational)

  // Objets légendaires achetés hors plan : ils prennent la place des derniers situationnels.
  const planIds = new Set(steps.map((s) => s.item.id))
  for (const extra of ownedLegendaries.filter((o) => !planIds.has(o.id))) {
    const conflictIdx = steps.findIndex(
      (s) => !s.owned && s.item.isLegendary && conflicts(s.item, extra)
    )
    // On remplace le dernier situationnel prévu, en gardant l'anti-soins si l'adversaire soigne.
    const replaceable = (s: BuildStep, keepAntiHeal: boolean): boolean =>
      s.kind === 'situational' && !ownsId(s.item.id) && !(keepAntiHeal && s.item.grievous)
    let lastSit = [...steps].reverse().findIndex((s) => replaceable(s, m.heal >= 0.55))
    if (lastSit < 0) lastSit = [...steps].reverse().findIndex((s) => replaceable(s, false))
    const idx = conflictIdx >= 0 ? conflictIdx : lastSit >= 0 ? steps.length - 1 - lastSit : -1
    const owned: BuildStep = {
      item: extra,
      kind: 'owned',
      owned: true,
      reason: tr('acheté', 'bought')
    }
    if (idx >= 0) steps.splice(idx, 1, owned)
    else steps.push(owned)
  }

  // Possédé : même identifiant, ou même nom (le familier change d'identifiant en évoluant).
  const ownedNames = new Set(ownedItems.map((i) => norm(i.name)))
  for (const s of steps) if (ownsId(s.item.id) || ownedNames.has(norm(s.item.name))) s.owned = true
  // Familier vendu en fin de partie (ou jamais acheté) : inutile de le proposer une fois le build lancé.
  for (const s of steps) if (s.kind === 'starter' && ownedLegendaries.length > 0) s.owned = true
  // Départ hors jungle : acquis dès qu'un objet durable est en inventaire (partie commencée).
  const started = ownedItems.some(
    (i) =>
      !i.tags.includes('Consumable') && !i.tags.includes('Trinket') && !i.tags.includes('Jungle')
  )
  for (const s of steps) if (s.kind === 'starter' && !pet && started) s.owned = true
  // Familier de jungle : un seul par partie, choisi au départ. Celui qu'on a pris remplit l'étape,
  // même si ce n'est pas celui conseillé (Scorchclaw au lieu de Gustwalker) : on ne propose jamais
  // d'en racheter un autre. Sans familier une fois la partie lancée : étape retirée.
  const takenPet = opts.petTaken !== undefined ? gd.items.get(opts.petTaken) : undefined
  const ownedPet =
    ownedItems.find(isJunglePet) ?? (takenPet && isJunglePet(takenPet) ? takenPet : undefined)
  const petStep = pet ? steps.findIndex((s) => s.kind === 'starter' && s.item.id === pet.id) : -1
  // (aussi une fois le build lancé : l'étape montre le familier pris, pas celui d'une autre forme.)
  if (petStep >= 0 && ownedPet && !ownedNames.has(norm(steps[petStep].item.name)))
    steps[petStep] = { ...steps[petStep], item: ownedPet, owned: true }
  else if (petStep >= 0 && !steps[petStep].owned && started) steps.splice(petStep, 1)
  // Le composant anti-soins est considéré acquis si un objet à Blessures graves est possédé.
  for (const s of steps)
    if (s.kind === 'antiheal' && ownedItems.some((i) => i.grievous || i.from.includes(s.item.id)))
      s.owned = true

  // Objet acheté qui a évolué : affiché sous sa forme actuelle.
  for (const s of steps) if (s.owned && evolved.has(s.item.id)) s.item = evolved.get(s.item.id)!

  // Affichage : ce qui est déjà acheté d'abord, puis la suite dans l'ordre conseillé. Un objet prévu
  // dont tous les composants sont déjà achetés passe en tête de la suite : il ne reste que le prix
  // d'assemblage (avant le 28 décembre 2026, un Tueur de krakens aux trois composants achetés
  // pouvait attendre derrière un autre objet).
  const complete = (it: ItemInfo): boolean => {
    if (!it.isLegendary || it.from.length < 2) return false
    const need = new Map<number, number>()
    for (const c of it.from) need.set(c, (need.get(c) ?? 0) + 1)
    return [...need].every(([c, n]) => (inventory.get(c) ?? 0) >= n)
  }
  const todo = steps.filter((s) => !s.owned)
  const ready = todo.findIndex((s) => complete(s.item))
  if (ready > 0) {
    const [step] = todo.splice(ready, 1)
    todo.unshift({ ...step, reason: tr('composants déjà achetés', 'components already bought') })
  }
  const ordered = [...steps.filter((s) => s.owned), ...todo]
  steps.splice(0, steps.length, ...ordered)

  // Échange en fin de build : pour chaque objet possédé (hors deux premiers objets du cœur, objets
  // à charges et objets qui ont évolué), le meilleur objet qui pourrait le remplacer, classé comme
  // un objet suivant après les autres objets possédés. Proposé seulement si l'écart couvre
  // largement la perte de la revente (30 % du prix).
  const swapOf = (): { sell: ItemInfo; buy: ItemInfo; reason?: string } | null => {
    const keep = new Set(core.slice(0, 2).map((c) => c.id))
    let best: { sell: ItemInfo; buy: Scored; gain: number } | null = null
    for (const o of ownedLegendaries) {
      if (keep.has(o.id) || evolved.has(o.id) || KEEP_ON_SELL.has(norm(o.name))) continue
      const others = ownedLegendaries.filter((x) => x.id !== o.id)
      const ranked = nextStats
        ? rankNext(others, [o], o)
        : [...pool.values(), ...(pool.has(o.id) ? [] : [o])]
            .filter((c) => (c.id === o.id || !ownsId(c.id)) && !others.some((t) => conflicts(t, c)))
            .map((c) =>
              scoreItem(
                c,
                threat,
                optionNames.indexOf(norm(c.name)),
                build.situational,
                personal,
                counters,
                counterWeight
              )
            )
            .sort((a, b) => b.score - a.score)
      const mine = ranked.find((x) => x.item.id === o.id)
      const top = ranked.find((x) => x.item.id !== o.id)
      if (!mine || !top) continue
      const gain = top.score - mine.score
      if (!best || gain > best.gain) best = { sell: o, buy: top, gain }
    }
    if (best && best.gain >= SWAP_MIN) {
      // Pourquoi revendre : anti-soins face à une équipe qui soigne peu, sinon la raison de l'achat.
      // (règle seulement sans objet suivant mesuré, comme le malus lui-même.)
      const useless = !nextStats && partsOf(best.sell).healPenalty < 0
      return {
        sell: best.sell,
        buy: best.buy.item,
        reason: useless
          ? tr('peu de soins en face', 'little enemy healing')
          : (best.buy.reason ?? tr('mieux adapté à la partie', 'better suited to this game'))
      }
    }
    // Bottes : défensives face à un adversaire très en avance, si celles achetées ne protègent pas.
    if (
      ownedBoots &&
      boots.item &&
      boots.item.id !== ownedBoots.id &&
      boots.reason &&
      Math.max(m.fedAp, m.fedAd) >= 0.5
    )
      return { sell: ownedBoots, buy: boots.item, reason: boots.reason }
    return null
  }

  // Inventaire complet : 5 légendaires et des bottes (ou 6 légendaires sans bottes). Les objets
  // prévus pas encore achetés n'ont plus de place (le joueur a acheté hors plan) : ils passent en
  // tête de « Si besoin », et le prochain achat devient un échange ou un élixir (plus bas) au lieu
  // d'un objet impossible à acheter.
  if (ownedLegendaries.length >= (ownedBoots ? MAX_LEGENDARIES : MAX_LEGENDARIES + 1)) {
    const leftover = steps
      .filter((s) => !s.owned && (s.item.isLegendary || s.item.isBoots))
      .filter((s) => !alternatives.some((a) => a.item.id === s.item.id))
      .map((s): BuildStep => ({ ...s, kind: 'situational', swapped: false }))
    alternatives.unshift(...leftover)
    alternatives.splice(4)
    for (let i = steps.length - 1; i >= 0; i--) if (!steps[i].owned) steps.splice(i, 1)
  }

  // Composant défensif d'abord, là seulement où la défense est mesurée gagnante (sinon : règle
  // d'avant, pour un champion sans aucune mesure ; méta sans cette mesure : le plus cher d'abord).
  const gain = nextModel.defenseGain
  const measuredAny = !!nextStats || !!build.situational
  const preferComponent = (c: ItemInfo): boolean => {
    const mr = (c.stats.FlatSpellBlockMod ?? 0) > 0
    const armor = (c.stats.FlatArmorMod ?? 0) > 0
    if (measuredAny || gain)
      return (
        !!gain &&
        ((mr && gain.fedAp * m.fedAp >= 0.004) ||
          (armor && gain.fedAd * m.fedAd >= 0.004) ||
          (c.grievous && gain.heal * m.heal >= 0.004))
      )
    return (
      (mr && (m.fedAp >= 0.4 || m.ap >= 0.65)) ||
      (armor && (m.fedAd >= 0.4 || m.ad >= 0.65)) ||
      (c.grievous && m.heal >= 0.55)
    )
  }

  // Prochain achat.
  let next: NextBuy | null = null
  const pending = steps.find((s) => !s.owned)
  if (pending && me) {
    const inv = new Map(inventory)
    const remaining = Math.max(0, pending.item.total - ownedComponentValue(gd, pending.item, inv))
    const affordable = currentGold >= remaining
    next = {
      item: pending.item,
      remaining,
      affordable,
      component: affordable
        ? null
        : bestComponent(gd, pending.item, currentGold, new Map(inventory), preferComponent)
    }
    // Inventaire plein (6 emplacements hors balise) et aucun composant à compléter : il faut vendre.
    const slotsUsed = (me.items ?? []).filter((it) => it.slot < 6).length
    if (slotsUsed >= 6 && remaining === pending.item.total) {
      // Objets des 6 emplacements seulement (la balise a son propre emplacement et ne se vend pas
      // pour faire de la place) : familier, puis composants les moins chers, consommables en dernier.
      const rank = (i: ItemInfo): number =>
        i.tags.includes('Jungle') ? 0 : i.tags.includes('Consumable') ? 2 : 1
      const sellable = (me.items ?? [])
        .filter((it) => it.slot < 6)
        .map((it) => gd.items.get(it.itemID))
        .filter(
          (i): i is ItemInfo => !!i && !i.isLegendary && !i.isBoots && !i.tags.includes('Trinket')
        )
        .sort((a, b) => rank(a) - rank(b) || a.total - b.total)[0]
      next.sellHint = sellable
        ? tr(`Inventaire plein : vends ${sellable.label}`, `Inventory full: sell ${sellable.label}`)
        : tr(
            'Inventaire plein : vends un objet pour faire de la place',
            'Inventory full: sell an item to make room'
          )
    }
  } else if (pending) {
    next = { item: pending.item, remaining: pending.item.total, affordable: false, component: null }
  } else if (me && ownedLegendaries.length >= MAX_LEGENDARIES) {
    // Build terminé : si la partie a changé au point qu'un objet ne sert plus (anti-soins face à
    // une équipe qui ne soigne pas, objet offensif face à un adversaire très en avance…), échange
    // conseillé, revente comprise, à condition que les échanges conseillés fassent gagner sur les
    // parties du lendemain (nextModel.swaps) ; sinon l'or restant sert à un élixir.
    const swap = nextModel.swaps ? swapOf() : null
    if (swap) {
      const refund = Math.round(SELL_RATIO * swap.sell.total)
      const remaining = Math.max(0, swap.buy.total - refund)
      const shown = evolved.get(swap.sell.id) ?? swap.sell
      next = {
        item: swap.buy,
        remaining,
        affordable: currentGold >= remaining,
        component: null,
        swap: { sell: shown, refund, reason: swap.reason },
        sellHint: tr(
          `Remplace ${shown.label} : vends-le (+${gold(refund)}), puis achète ${swap.buy.label}`,
          `Replace ${shown.label}: sell it (+${gold(refund)}), then buy ${swap.buy.label}`
        )
      }
    } else {
      const elixir = gd.itemsByName.get(norm(ELIXIR[build.archetype]))
      if (elixir && !ownsId(elixir.id))
        next = {
          item: elixir,
          remaining: elixir.total,
          affordable: currentGold >= elixir.total,
          component: null
        }
    }
  }

  // « Si besoin » : jamais un objet déjà acheté.
  const shown = alternatives.filter((a) => !ownsId(a.item.id))
  return {
    starter,
    steps,
    alternatives: shown,
    next,
    unresolved: Array.from(new Set(unresolved)),
    core: coreSteps.map((s) => s.item.id)
  }
}

export interface PurchaseAlert {
  /** Objet ou composant à acheter maintenant. */
  item: ItemInfo
  /** Objet complet visé quand l'alerte porte sur un composant. */
  target: ItemInfo | null
  /** Build terminé : objet à revendre d'abord (échange conseillé). */
  sell?: ItemInfo
}

/**
 * Alerte d'achat (édition personnelle) : le joueur est à la base (mort, ou début de partie) et
 * peut acheter le prochain objet du plan, ou au moins un composant utile.
 */
export function purchaseAlert(
  plan: ItemPlan | null,
  me: LivePlayer | null,
  gameTime: number
): PurchaseAlert | null {
  const next = plan?.next
  if (!next || !me) return null
  const atBase = me.isDead || gameTime < 75
  if (!atBase) return null
  // Échange en fin de build : vendre puis acheter, quand la revente suffit à le payer.
  if (next.swap)
    return next.affordable ? { item: next.item, target: null, sell: next.swap.sell } : null
  if (next.sellHint) return null
  if (next.affordable) return { item: next.item, target: null }
  if (next.component && next.component.total >= 300)
    return { item: next.component, target: next.item }
  return null
}

/** Set d'items envoyé au client : il apparaît dans la boutique en jeu. */
export function toItemSet(
  championId: number,
  champName: string,
  plan: ItemPlan,
  /** Carte du set (11 : Faille de l'invocateur). */
  map = 11,
  /** Blocs en plus après le cœur (champion à formes : la suite de chaque forme). */
  extra: { type: string; items: ItemInfo[] }[] = []
): ItemSetPayload {
  const block = (type: string, items: ItemInfo[]): ItemSetPayload['blocks'][number] => ({
    type,
    items: items.map((i) => ({ id: String(i.id), count: 1 }))
  })
  const core = plan.steps
    .filter((s) => s.kind !== 'situational' && s.kind !== 'starter')
    .map((s) => s.item)
  const sit = plan.steps.filter((s) => s.kind === 'situational').map((s) => s.item)
  return {
    title: champName,
    championId,
    map,
    blocks: [
      block(tr('Départ', 'Starting items'), plan.starter),
      block(tr('Cœur (ordre d’achat)', 'Core (buy order)'), core),
      ...extra.map((x) => block(x.type, x.items)),
      block(
        tr('Situationnels (adaptés à la composition)', 'Situational (adapted to the enemy team)'),
        sit
      ),
      block(
        tr('Alternatives', 'Alternatives'),
        plan.alternatives.map((s) => s.item)
      )
    ].filter((b) => b.items.length > 0)
  }
}
