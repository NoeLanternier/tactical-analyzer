import type { NextStats } from '../data/junglers'
import type { ThreatProfile } from './threat'
import { contextWeights, stateWeights } from './variants'
import { clamp01 } from './normalize'

// Objet suivant (3e au 6e objet) : même estimation que la collecte (tactique-meta,
// src/nextItems.mjs), qui la vérifie chaque nuit sur les parties du lendemain.
//
// Pour un objet candidat : son écart propre pour le champion (victoires en plus par achat à avance
// égale), les interactions avec les objets déjà possédés (pondérées par ce que chacun distingue :
// un objet que presque tout le monde a déjà ne dit rien de plus), et celles avec la composition
// adverse et l'avance ou le retard. Score = pente × (écart + γ × part des joueurs qui le prennent),
// la pente et γ étant réglés par le backtest (meta.nextModel).

export interface NextModel {
  /** Poids de la popularité (part des joueurs qui prennent l'objet après les mêmes objets). */
  gamma: number
  /** Pente de calibration des écarts (1 : bien calibrés). */
  slope: number
  /** Réglé par le backtest (sinon : valeurs par défaut). */
  measured: boolean
  decisions: number
  /** Échanges de fin de build mesurés gagnants (voir swapsHelp) : sinon, jamais proposés. */
  swaps?: boolean
  /** Objet suivant vérifié pour le 2e objet (backtest.next.ranks['1']) : il peut remplacer celui du cœur. */
  second?: boolean
  /**
   * Défense prioritaire dans les règles face à une menace (1 : mesurée gagnante, 0 : non), par
   * situation (voir catalog.ts defenseTrust). Absent : comme avant (1).
   */
  defense?: { fedAp: number; fedAd: number; behind: number; heal?: number }
  /**
   * Gain mesuré des achats défensifs adaptés face à une menace (victoires, 0,01 = 1 point), là
   * seulement où il est nettement positif (sinon 0). Remplace les règles écrites à la main quand
   * l'objet suivant est mesuré.
   */
  defenseGain?: { fedAp: number; fedAd: number; behind: number; heal: number }
  /**
   * Version du conseil d'objet suivant choisie par la collecte (meta.advice, depuis le 14 décembre
   * 2026) : ses variantes sont jugées sur les mêmes achats, et l'une ne remplace le conseil que si
   * elle gagne nettement plus. Absent : conseil complet.
   */
  advice?: AdviceConfig
}

/** Pièces du conseil d'objet suivant (voir NextModel.advice). */
export interface AdviceConfig {
  variant: string
  /** Achats de l'objet par ce champion à ce stade pour qu'il puisse être conseillé. */
  minItem: number
  /** Objets face aux adversaires précis. */
  counters: boolean
  /** Défense mesurée face à une menace. */
  defense: boolean
}

/** meta.advice publiée par la collecte (null si absente ou mal formée). */
export function parseAdvice(raw: unknown): AdviceConfig | undefined {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r !== 'object' || typeof r.variant !== 'string') return undefined
  const minItem = Number(r.minItem)
  if (
    !Number.isFinite(minItem) ||
    typeof r.counters !== 'boolean' ||
    typeof r.defense !== 'boolean'
  )
    return undefined
  return {
    variant: r.variant,
    minItem: Math.max(0, Math.min(1000, minItem)),
    counters: r.counters,
    defense: r.defense
  }
}

export const DEFAULT_NEXT_MODEL: NextModel = {
  gamma: 0.05,
  slope: 1,
  measured: false,
  decisions: 0
}

export interface NextEstimate {
  /** Écart estimé (0,01 = 1 point de victoire), à avance égale. */
  lift: number
  /** Part des joueurs qui le prennent après ces objets. */
  share: number
  games: number
  /** Presque jamais pris avec l'un des objets possédés. */
  excluded: boolean
  /** Objet possédé avec lequel il va le mieux (interaction pondérée), pour l'explication. */
  best: { item: string; value: number } | null
}

/** Estimation pour un objet candidat (null : jamais acheté à ce stade par ce champion). */
export function nextEstimate(
  next: NextStats | undefined,
  item: string,
  owned: string[],
  contexts: [string, number][] = []
): NextEstimate | null {
  const b = next?.base?.[item]
  if (!b) return null
  let inter = 0
  let weight = 0
  let shareSum = 0
  let shared = 0
  let excluded = false
  let best: NextEstimate['best'] = null
  for (const j of owned) {
    const grp = next.after?.[j]
    if (!grp) continue
    const w = Math.max(0, Math.min(1, 1 - grp.t / Math.max(1, next.n ?? grp.t)))
    const cell = grp.i?.[item]
    inter += w * (cell ? cell[1] : 0)
    weight += w
    if (cell && (!best || w * cell[1] > best.value)) best = { item: j, value: w * cell[1] }
    if (grp.t >= 30) {
      shareSum += cell ? cell[2] : 0
      shared++
    }
    // (absent de la liste : moins de 5 achats après lui, alors qu'on en attendrait au moins 12.)
    if (!cell && grp.t >= 300 && b[2] >= 0.04) excluded = true
  }
  let ctxSum = 0
  let ctxWeight = 0
  for (const [x, w] of contexts) {
    const byItem = next.ctx?.[x]
    if (!byItem || !(w > 0)) continue
    ctxSum += w * (byItem[item]?.[1] ?? 0)
    ctxWeight += w
  }
  return {
    lift: b[1] + (weight >= 0.05 ? inter / weight : 0) + ctxSum / Math.max(1, ctxWeight),
    share: shared ? shareSum / shared : b[2],
    games: b[0],
    excluded,
    best: best && weight >= 0.05 ? { item: best.item, value: best.value / weight } : null
  }
}

/** Score d'un candidat (même échelle que l'écart : 0,01 ≈ 1 point). */
export const nextScore = (e: NextEstimate, model: NextModel): number =>
  model.slope * (e.lift + model.gamma * e.share)

/**
 * Contextes de la partie pour l'objet suivant, avec leur poids de 0 à 1 : composition adverse
 * (dégâts magiques ou physiques, critiques, soins, résistance, contrôles) et alliée, et en partie,
 * avance ou retard et adversaire très en avance (fedAp : dégâts surtout magiques, fedAd : physiques).
 */
export function nextContexts(threat: ThreatProfile): [string, number][] {
  const m = threat.metrics
  const fed = threat.live ? { fedAp: m.fedAp, fedAd: m.fedAd } : {}
  // Équipe critique (la collecte la classe ainsi à partir de 0,6, mesurée au moment de l'achat
  // d'après les vrais objets adverses, comme l'app en partie).
  const crit = threat.enemies.length ? { crit: clamp01((m.crit - 0.3) / 0.6) } : {}
  const w = { ...contextWeights(threat), ...stateWeights(threat), ...fed, ...crit }
  return (Object.entries(w) as [string, number][]).filter(([, x]) => x > 0)
}

/* eslint-disable @typescript-eslint/no-explicit-any -- lecture de JSON distant, vérifié champ par champ */

/** Lecture de build.next (méta distante) ; null si absent ou mal formé. */
export function parseNext(raw: unknown): NextStats | undefined {
  const r = raw as any
  if (!r || typeof r !== 'object' || typeof r.n !== 'number' || !r.base) return undefined
  const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
  const triple = (v: any): v is [number, number, number] =>
    Array.isArray(v) && num(v[0]) && num(v[1]) && num(v[2])
  const base: NextStats['base'] = {}
  for (const [k, v] of Object.entries<any>(r.base))
    if (triple(v)) base[k] = [v[0], Math.max(-0.1, Math.min(0.1, v[1])), v[2]]
  if (!Object.keys(base).length) return undefined
  const after: NextStats['after'] = {}
  for (const [k, g] of Object.entries<any>(r.after ?? {})) {
    if (!num(g?.t) || !g.i || typeof g.i !== 'object') continue
    const i: Record<string, [number, number, number]> = {}
    for (const [item, v] of Object.entries<any>(g.i))
      if (triple(v)) i[item] = [v[0], Math.max(-0.1, Math.min(0.1, v[1])), v[2]]
    after[k] = { t: g.t, i }
  }
  const ctx: NextStats['ctx'] = {}
  for (const [x, byItem] of Object.entries<any>(r.ctx ?? {})) {
    if (!byItem || typeof byItem !== 'object') continue
    const m: Record<string, [number, number]> = {}
    for (const [item, v] of Object.entries<any>(byItem))
      if (Array.isArray(v) && num(v[0]) && num(v[1]))
        m[item] = [v[0], Math.max(-0.1, Math.min(0.1, v[1]))]
    ctx[x] = m
  }
  return { n: r.n, base, after, ctx }
}

/** Lecture de meta.nextModel (valeurs par défaut si absent). */
export function parseNextModel(raw: unknown): NextModel | undefined {
  const r = raw as any
  if (!r || typeof r !== 'object') return undefined
  const gamma = Number(r.gamma)
  const slope = Number(r.slope)
  if (!Number.isFinite(gamma) || !Number.isFinite(slope)) return undefined
  return {
    gamma: Math.max(0, Math.min(1, gamma)),
    slope: Math.max(0, Math.min(2, slope)),
    measured: r.measured === true,
    decisions: Number(r.decisions) || 0
  }
}
