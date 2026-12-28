import type { LivePlayer } from '../../../shared/types'
import type { BuildVariant, FormKey, JunglerBuild, SituationContext } from '../data/junglers'
import { forecastForm, formFromItems, formInfo, type FormForecast, type FormInfo } from './forms'
import type { ItemCounters } from './catalog'
import { baseItemId, type ChampInfo, type GameData, type ItemInfo } from './gameData'
import { FOE_TRAIT_LABEL } from './itemTraits'
import { clamp01, norm } from './normalize'
import { threatWeight, type ThreatProfile } from './threat'
import { tw, type EngineTuning } from './tuning'
import { DEFAULT_PRIORS, shrunk as bayes, type Priors } from './stats'
import { fmtPct, tr } from '../../../shared/i18n'

// Choix de la famille de build (ex. Graves crit ou létalité, Diana AP ou tank) :
// - en partie, la famille déjà commencée (objet ou composants achetés) est suivie ;
// - sinon, celle qui gagne le plus dans des parties qui ressemblent à celle-ci : contextes
//   adverses mesurés en Master+, objets de la famille face aux adversaires présents, et dégâts
//   qui manquent à l'équipe.

export interface VariantOption {
  variant: BuildVariant
  /** Taux de victoire estimé dans cette partie. */
  estimate: number
}

/** Forme suivie d'un champion à formes (Kayn), et comment elle a été retenue. */
export interface FormChoice {
  key: FormKey
  info: FormInfo
  /**
   * game : forme prise dans la partie (bilan) ; manual : choisie par le joueur ; items : révélée
   * par un objet acheté ; forecast : prévue d'après les adversaires ; played : la plus jouée
   * (adversaires encore inconnus).
   */
  source: 'game' | 'manual' | 'items' | 'forecast' | 'played'
  forecast: FormForecast | null
  /** Objet acheté qui a révélé la forme. */
  item: ItemInfo | null
  /**
   * Forme pas encore prise (seulement prévue, ou la plus jouée) : le départ et le 1er objet restent
   * communs quand un objet convient aux deux formes, et les deux suites sont proposées ; seules les
   * runes, choisies avant la partie, suivent la forme probable.
   */
  pending: boolean
  /** 1er objet qui convient aux deux formes (null : il dépend de la forme). */
  firstCommon: string | null
  /** Suite de chaque forme, la forme suivie d'abord. */
  branches: FormBranch[]
}

/** Build d'une forme, pour l'afficher à côté de l'autre et le mettre dans la boutique. */
export interface FormBranch {
  key: FormKey
  info: FormInfo
  /** Probabilité prévue (null : adversaires inconnus). */
  prob: number | null
  core: string[]
  boots: string
  options: string[]
  /** Objets qui ne sont que dans le build de cette forme (noms anglais). */
  only: string[]
  games: number
  winRate: number
}

export interface VariantChoice {
  /** Build à suivre (celui du champion, avec le cœur, les runes et les options de la famille). */
  build: JunglerBuild
  chosen: VariantOption | null
  /** Toutes les familles, de la meilleure à la moins bonne. */
  options: VariantOption[]
  /** Famille imposée par les achats déjà faits. */
  locked: boolean
  reason: string | null
  /** Champion à formes : forme suivie (le build est celui de cette forme). */
  form: FormChoice | null
}

/**
 * Poids de chaque contexte de composition dans cette partie (familles de build, choix de runes,
 * score des objets) : composition adverse, et composition de sa propre équipe (la collecte classe
 * « alliés surtout magiques » à partir de 55 % de dégâts magiques, « surtout physiques » sous 35 %).
 */
export function contextWeights(threat: ThreatProfile): Partial<Record<SituationContext, number>> {
  const ally = threat.allyDamage
  const allies: Partial<Record<SituationContext, number>> = ally
    ? { allyAp: clamp01((ally.ap - 0.45) / 0.2), allyAd: clamp01((0.45 - ally.ap) / 0.2) }
    : {}
  if (threat.enemies.length === 0) return allies
  const m = threat.metrics
  return {
    ap: clamp01((m.ap - 0.5) / 0.3),
    ad: clamp01((m.ad - 0.5) / 0.3),
    heal: m.heal,
    tank: m.tanky,
    cc: m.cc,
    ...allies
  }
}

/**
 * Poids des contextes « en avance » et « en retard » (objets) : l'écart d'or des objets entre les
 * deux équipes, 2 % d'écart ne comptant pas et 10 % comptant pleinement. Le retard personnel compte
 * aussi (voir threat.ts).
 */
export function stateWeights(threat: ThreatProfile): Partial<Record<SituationContext, number>> {
  if (!threat.live) return {}
  const m = threat.metrics
  return {
    ahead: clamp01((0.25 * m.ahead - 0.02) / 0.08),
    behind: clamp01((0.25 * m.behind - 0.02) / 0.08)
  }
}

export const CONTEXT_LABEL: Partial<Record<SituationContext, [string, string]>> = {
  ap: ['vs AP', 'vs AP'],
  ad: ['vs AD', 'vs AD'],
  heal: ['vs soins', 'vs healing'],
  tank: ['vs tanks', 'vs tanks'],
  cc: ['vs contrôles', 'vs CC'],
  allyAp: ['avec alliés AP', 'with AP allies'],
  allyAd: ['avec alliés AD', 'with AD allies'],
  vsRanged: ['vs adversaire à distance', 'vs ranged opponent'],
  vsMelee: ['vs adversaire de mêlée', 'vs melee opponent'],
  vsAp: ['vs adversaire AP', 'vs AP opponent'],
  vsAd: ['vs adversaire AD', 'vs AD opponent']
}

/**
 * Poids du type d'adversaire direct (familles de build, runes et autres choix) : à distance ou de
 * mêlée, dégâts surtout magiques ou physiques (en partie, d'après ses vrais objets). La collecte
 * classe un adversaire AP à partir de 60 % de dégâts magiques, AD sous 40 %.
 */
export function laneWeights(
  threat: ThreatProfile,
  opponent: ChampInfo | null
): Partial<Record<SituationContext, number>> {
  if (!opponent) return {}
  const e = threat.enemies.find((x) => x.champ.id === opponent.id)
  const out: Partial<Record<SituationContext, number>> = {
    vsRanged: opponent.range >= 325 ? 1 : 0,
    vsMelee: opponent.range < 325 ? 1 : 0
  }
  if (e) {
    out.vsAp = clamp01((e.ap - 0.5) / 0.2)
    out.vsAd = clamp01((0.5 - e.ap) / 0.2)
  }
  return out
}

/**
 * Effet moyen des objets face aux adversaires présents (champions pondérés par leur avance, et
 * types d'objets adverses en partie), d'après la méta distante.
 */
export function counterLift(
  itemName: string,
  threat: ThreatProfile,
  counters: ItemCounters | undefined
): { lift: number; best: { foe: string; lift: number; games: number } | null } {
  // foe : nom affiché de l'adversaire ou du type d'objet adverse le plus marquant.
  const row = counters?.[itemName]
  if (!row || threat.enemies.length === 0) return { lift: 0, best: null }
  const totalPower = threat.enemies.reduce((s, e) => s + threatWeight(e), 0) || 1
  const mean = totalPower / threat.enemies.length
  let lift = 0
  let best: { foe: string; lift: number; games: number } | null = null
  const add = (label: string, value: number, games: number): void => {
    lift += value
    if (!best || Math.abs(value) > Math.abs(best.lift)) best = { foe: label, lift: value, games }
  }
  for (const e of threat.enemies) {
    const cell = row[e.champ.id]
    if (cell) add(e.champ.label, cell[1] * (threatWeight(e) / mean), cell[0])
  }
  for (const t of threat.foeTraits) {
    const cell = row[`#${t}`]
    if (cell) add(tr(...FOE_TRAIT_LABEL[t]), cell[1], cell[0])
  }
  return { lift, best }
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

/** Famille commencée : premier objet possédé, ou composants achetés pour lui. */
function startedVariant(
  gd: GameData,
  variants: BuildVariant[],
  me: LivePlayer | null,
  /** Familles dans l'ordre de cette partie (meilleure d'abord), pour départager. */
  ranked: BuildVariant[] = variants
): BuildVariant | null {
  if (!me) return null
  // (objet qui a évolué : sa forme achetée, Étreinte du séraphin → Bâton de l'archange.)
  const owned = me.items
    .map((i) => gd.items.get(baseItemId(gd, i.itemID)))
    .filter((i): i is ItemInfo => !!i)
  const ownedNames = new Set(owned.map((i) => norm(i.name)))
  // 1. Le premier objet de la famille est possédé.
  const byKey = variants.find((v) => ownedNames.has(norm(v.key)))
  if (byKey) return byKey
  // 2. Un autre objet du cœur est possédé (ordre d'achat différent).
  const byCore = variants
    .map((v) => ({ v, n: v.core.filter((c) => ownedNames.has(norm(c))).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)[0]
  if (byCore) return byCore.v
  // 3. Des composants du premier objet sont achetés : la famille où le plus d'or est déjà investi
  // (un composant commun à deux objets, l'Arc courbe du Tueur de krakens et de la Lame du roi déchu,
  // ne fait pas changer de famille : avant le 28 décembre 2026, la première famille de la liste
  // dont un composant était possédé l'emportait, même avec les trois composants de l'autre objet).
  // À égalité, la famille la mieux placée dans cette partie (`ranked`).
  // (composants intermédiaires seulement : une Épée longue entre dans presque tous les objets.)
  const components = owned.filter(
    (i) =>
      !i.isLegendary &&
      !i.isBoots &&
      i.total >= STARTED_GOLD &&
      !i.tags.includes('Consumable') &&
      !i.tags.includes('Trinket') &&
      !i.tags.includes('Jungle')
  )
  const invested = (v: BuildVariant): number => {
    const first = gd.itemsByName.get(norm(v.key))
    return first
      ? components.filter((c) => buildsFrom(gd, first, c.id)).reduce((s, c) => s + c.total, 0)
      : 0
  }
  const scored = variants.map((v) => ({ v, gold: invested(v) }))
  const top = Math.max(0, ...scored.map((x) => x.gold))
  if (top < STARTED_GOLD) return null
  const tied = scored.filter((x) => x.gold === top).map((x) => x.v)
  return ranked.find((v) => tied.includes(v)) ?? tied[0]
}

/** Or investi dans les composants du 1er objet d'une famille pour la considérer commencée. */
const STARTED_GOLD = 700

/** Nom affiché d'un objet (langue de l'app). */
export const itemLabel = (gd: GameData, name: string): string =>
  gd.itemsByName.get(norm(name))?.label ?? name

const asBuild = (build: JunglerBuild, v: BuildVariant): JunglerBuild => ({
  ...build,
  archetype: v.archetype,
  pet: v.pet,
  boots: v.boots,
  core: v.core,
  options: v.options,
  skills: v.skills || build.skills,
  runes: v.runes,
  games: v.games,
  winRate: v.winRate
})

/**
 * Champion à formes (Kayn) : le build suit la forme. Dans l'ordre : forme prise dans la partie
 * (bilan), choisie par le joueur, révélée par un objet acheté, prévue d'après les adversaires,
 * sinon la plus jouée.
 */
function chooseForm(
  gd: GameData,
  build: JunglerBuild,
  variants: BuildVariant[],
  threat: ThreatProfile,
  me: LivePlayer | null,
  priors: Priors,
  opts: FormOptions
): VariantChoice {
  const prior = build.winRate ?? 0.5
  const forecast = forecastForm(
    build.id,
    threat.enemies.map((e) => e.champ),
    build.forms
  )
  const byItems = me
    ? formFromItems(
        gd,
        variants,
        me.items.map((i) => i.itemID)
      )
    : null
  let key: FormKey
  let source: FormChoice['source']
  if (opts.played) {
    key = opts.played
    source = 'game'
  } else if (opts.manual) {
    key = opts.manual
    source = 'manual'
  } else if (byItems) {
    key = byItems.form
    source = 'items'
  } else if (forecast) {
    key = (Object.entries(forecast.probs) as [FormKey, number][]).sort((a, b) => b[1] - a[1])[0][0]
    source = 'forecast'
  } else {
    key = [...variants].sort((a, b) => b.share - a.share)[0].form!
    source = 'played'
  }
  const chosenVariant = variants.find((v) => v.form === key) ?? variants[0]
  const info = formInfo(build.id, chosenVariant.form!)
  const options = variants
    .map((v) => ({ variant: v, estimate: bayes(v.games, v.winRate, prior, priors.fam) }))
    .sort((a, b) => (a.variant === chosenVariant ? -1 : b.variant === chosenVariant ? 1 : 0))
  const p = forecast?.probs[chosenVariant.form!]
  const reason =
    source === 'game'
      ? tr('forme prise dans la partie', 'form taken in the game')
      : source === 'manual'
        ? tr('forme choisie', 'form you picked')
        : source === 'items'
          ? tr(
              `build commencé (${byItems!.item.label})`,
              `build already started (${byItems!.item.label})`
            )
          : source === 'forecast' && forecast && p !== undefined
            ? tr(
                `probable à ${fmtPct(p)} : ${forecast.known - forecast.ranged} adversaire(s) de mêlée, ${forecast.ranged} à distance${forecast.known < 5 ? ` (${forecast.known} connus)` : ''}`,
                `${fmtPct(p)} likely: ${forecast.known - forecast.ranged} melee, ${forecast.ranged} ranged opponent(s)${forecast.known < 5 ? ` (${forecast.known} known)` : ''}`
              )
            : tr(
                `forme la plus jouée (${fmtPct(chosenVariant.share)}), adversaires encore inconnus`,
                `most played form (${fmtPct(chosenVariant.share)}), opponents not known yet`
              )
  // Forme pas encore prise : le 1er objet reste commun s'il en existe un qui convient aux deux
  // formes (le même 1er objet, sinon le 1er objet de toutes les parties s'il est dans les deux
  // builds) ; la suite est celle de la forme probable, l'autre est proposée à côté.
  const pending = source === 'forecast' || source === 'played'
  const itemsOf = (v: BuildVariant): string[] => [...v.core, ...v.options, v.boots]
  const inBuild = (v: BuildVariant, n: string): boolean =>
    [...v.core, ...v.options].some((x) => norm(x) === norm(n))
  const firstCommon = variants.every((v) => norm(v.core[0]) === norm(variants[0].core[0]))
    ? variants[0].core[0]
    : variants.every((v) => inBuild(v, build.core[0]))
      ? build.core[0]
      : null
  let core = chosenVariant.core
  if (pending && firstCommon && norm(core[0]) !== norm(firstCommon)) {
    const rest = [...chosenVariant.core, ...chosenVariant.options].filter(
      (n) => norm(n) !== norm(firstCommon)
    )
    core = [firstCommon, rest[0], rest[1]] as [string, string, string]
  }
  const branches: FormBranch[] = [...variants]
    .sort((a, b) => (a === chosenVariant ? -1 : b === chosenVariant ? 1 : 0))
    .map((v) => {
      const others = new Set(
        variants
          .filter((x) => x !== v)
          .flatMap(itemsOf)
          .map((n) => norm(n))
      )
      return {
        key: v.form!,
        info: formInfo(build.id, v.form!)!,
        prob: forecast?.probs[v.form!] ?? null,
        core: v.core,
        boots: v.boots,
        options: v.options,
        only: [...new Set(itemsOf(v).filter((n) => !others.has(norm(n))))],
        games: v.games,
        winRate: v.winRate
      }
    })
  // Objets propres à l'autre forme : jamais proposés (les mesures d'objets suivants et les bottes
  // selon la partie réunissent les deux formes : les bottes restent celles de la forme).
  const own = new Set(
    [...chosenVariant.core, ...chosenVariant.options, chosenVariant.boots].map((n) => norm(n))
  )
  const excludeItems = [
    ...new Set(
      variants
        .filter((v) => v !== chosenVariant)
        .flatMap((v) => [...v.core, ...v.options, v.boots])
        .filter((n) => !own.has(norm(n)))
    )
  ]
  return {
    build: {
      ...asBuild(build, chosenVariant),
      core: core as [string, string, string],
      excludeItems,
      formItems: [...new Set([...core, ...chosenVariant.core, ...chosenVariant.options])],
      choiceLock: [...new Set([...(build.choiceLock ?? []), 'boots' as const])]
    },
    chosen: options[0],
    options,
    locked: source === 'game' || source === 'manual' || source === 'items',
    reason,
    form: info
      ? {
          key: info.key,
          info,
          source,
          forecast,
          item: source === 'items' ? byItems!.item : null,
          pending,
          firstCommon,
          branches
        }
      : null
  }
}

/** Forme imposée : prise dans la partie (bilan) ou choisie par le joueur. */
export interface FormOptions {
  played?: FormKey | null
  manual?: FormKey | null
}

export function chooseVariant(
  gd: GameData,
  build: JunglerBuild,
  threat: ThreatProfile,
  me: LivePlayer | null,
  counters?: ItemCounters,
  tuning?: EngineTuning,
  priors: Priors = DEFAULT_PRIORS,
  /** Adversaire direct (jungler adverse, ou joueur d'en face sur la voie). */
  opponent: ChampInfo | null = null,
  forms: FormOptions = {}
): VariantChoice {
  const variants = build.variants ?? []
  if (variants.length < 2)
    return { build, chosen: null, options: [], locked: false, reason: null, form: null }
  if (variants.some((v) => v.form))
    return chooseForm(gd, build, variants, threat, me, priors, forms)

  const prior = build.winRate ?? 0.5
  const weights = { ...contextWeights(threat), ...laneWeights(threat, opponent) }
  const allyAp = threat.allyDamage?.ap ?? null
  const reasons = new Map<BuildVariant, string>()
  const topShare = Math.max(0.01, ...variants.map((v) => v.share))
  // Familles mesurées selon la composition alliée : la mesure remplace la règle des dégâts qui
  // manquent à l'équipe.
  const allyMeasured = variants.some((v) => v.contexts.allyAp || v.contexts.allyAd)

  const options = variants
    .map((v) => {
      // Écart de la famille, lissé avec la force mesurée par la collecte (voir stats.ts) ; a priori,
      // la famille la plus jouée est un peu meilleure (lien popularité → victoire mesuré).
      const mu = priors.slope.item * Math.log2(Math.max(v.share, 0.01) / topShare)
      const base =
        prior +
        mu +
        tw(tuning, 'famBase') * (bayes(v.games, v.winRate - mu, prior, priors.fam) - prior)
      // Contextes adverses de la partie.
      let sum = 0
      let weightSum = 0
      let bestCtx: { label: string; rate: number; value: number } | null = null
      for (const [ctx, w] of Object.entries(weights) as [SituationContext, number][]) {
        const cell = v.contexts[ctx]
        if (!cell || w <= 0) continue
        const rate = bayes(cell[0], cell[1], base, priors.famCtx)
        sum += w * (rate - base)
        weightSum += w
        const label = CONTEXT_LABEL[ctx]
        if (label && w * (rate - base) > (bestCtx?.value ?? 0.002))
          bestCtx = { label: tr(label[0], label[1]), rate: cell[1], value: w * (rate - base) }
      }
      let estimate = base + (tw(tuning, 'famCtx') * sum) / Math.max(1, weightSum)

      // Objets du cœur face aux adversaires présents : somme des écarts mesurés × coefficient du
      // réglage (le pipeline mesure ce coefficient sur cette somme ; avant le 1er décembre 2026,
      // une moitié de la moyenne, soit six fois moins), bornée à ±3 points.
      const counter = v.core.reduce((s, item) => s + counterLift(item, threat, counters).lift, 0)
      estimate += Math.max(-0.03, Math.min(0.03, tw(tuning, 'counter') * counter))

      // Face à l'adversaire direct (écart propre mesuré, déjà lissé).
      const vs = opponent ? (v.opp?.[opponent.id]?.[1] ?? 0) : 0
      estimate += tw(tuning, 'famCtx') * vs
      if (opponent && vs >= 0.003 && vs * tw(tuning, 'famCtx') > (bestCtx?.value ?? 0.002))
        bestCtx = { label: `vs ${opponent.label}`, rate: v.winRate + vs, value: vs }

      // Dégâts qui manquent à l'équipe (règle, tant que la méta ne les mesure pas).
      const coreItems = v.core
        .map((n) => gd.itemsByName.get(norm(n)))
        .filter((i): i is ItemInfo => !!i)
      const apItems = coreItems.filter((i) => (i.stats.FlatMagicDamageMod ?? 0) > 0).length
      const apShare = coreItems.length ? apItems / coreItems.length : 0.5
      if (allyAp !== null && !allyMeasured) {
        if ((allyAp < 0.3 && apShare >= 0.67) || (allyAp > 0.7 && apShare <= 0.34)) estimate += 0.01
        else if ((allyAp < 0.3 && apShare <= 0.34) || (allyAp > 0.7 && apShare >= 0.67))
          estimate -= 0.005
      }

      reasons.set(
        v,
        bestCtx
          ? `${tr('meilleur', 'best')} ${bestCtx.label} (${fmtPct(bestCtx.rate, 1)})`
          : `${fmtPct(v.winRate, 1)} ${tr('sur', 'over')} ${v.games} ${tr('parties', 'games')}`
      )
      return { variant: v, estimate }
    })
    .sort((a, b) => b.estimate - a.estimate)

  const started = startedVariant(
    gd,
    variants,
    me,
    options.map((o) => o.variant)
  )
  if (started) {
    const chosen = options.find((o) => o.variant === started)!
    return {
      form: null,
      build: asBuild(build, started),
      chosen,
      options,
      locked: true,
      reason: tr(
        `build commencé (${itemLabel(gd, started.key)})`,
        `build already started (${itemLabel(gd, started.key)})`
      )
    }
  }
  const chosen = options[0]
  return {
    form: null,
    build: asBuild(build, chosen.variant),
    chosen,
    options,
    locked: false,
    reason: reasons.get(chosen.variant) ?? null
  }
}
