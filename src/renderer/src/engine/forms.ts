import type { BuildVariant, FormKey, FormOdds } from '../data/junglers'
import { baseItemId, type ChampInfo, type GameData, type ItemInfo } from './gameData'
import { norm } from './normalize'
import { getLang } from '../../../shared/i18n'

// Champions à formes : un choix en partie qui change tout le build. Riot n'en enregistre qu'un
// (championTransform des parties, « currently only utilized for Kayn ») :
// - Rhaast (forme rouge), que remplissent les dégâts aux champions de mêlée : combattant qui se
//   soigne, objets de PV et de combat ;
// - Assassin de l'ombre (forme bleue), dégâts aux champions à distance : létalité.
// La forme qui s'ouvre dépend donc surtout des adversaires : l'app la prévoit dès la sélection
// (mesure de la méta selon le nombre d'adversaires à distance, sinon règle), la suit dès que les
// objets achetés la révèlent, et le joueur peut la choisir lui-même.

export interface FormInfo {
  key: FormKey
  /** Numéro de la forme dans les parties Riot (championTransform). */
  transform: number
  name: [string, string]
  /** Couleur de l'orbe et de la forme. */
  color: [string, string]
  tone: 'red' | 'blue'
  /** Ce qui remplit la jauge de cette forme. */
  fill: [string, string]
  /** Adversaires qui la remplissent : de mêlée ou à distance. */
  from: 'melee' | 'ranged'
}

export const CHAMPION_FORMS: Record<string, FormInfo[]> = {
  Kayn: [
    {
      key: 'slayer',
      transform: 1,
      name: ['Rhaast', 'Rhaast'],
      color: ['rouge', 'red'],
      tone: 'red',
      fill: ['dégâts aux champions de mêlée', 'damage to melee champions'],
      from: 'melee'
    },
    {
      key: 'assassin',
      transform: 2,
      name: ["Assassin de l'ombre", 'Shadow Assassin'],
      color: ['bleue', 'blue'],
      tone: 'blue',
      fill: ['dégâts aux champions à distance', 'damage to ranged champions'],
      from: 'ranged'
    }
  ]
}

const txt = (x: [string, string]): string => (getLang() === 'en' ? x[1] : x[0])

export const isFormKey = (x: unknown): x is FormKey => x === 'slayer' || x === 'assassin'

/** Formes du champion, ou null s'il n'en a pas. */
export function formsOf(champId: string | null | undefined): FormInfo[] | null {
  return (champId && CHAMPION_FORMS[champId]) || null
}

export function formInfo(champId: string | null | undefined, key: FormKey): FormInfo | null {
  return formsOf(champId)?.find((f) => f.key === key) ?? null
}

/** « Rhaast (forme rouge) » / « Rhaast (red form) ». */
export function formLabel(f: FormInfo): string {
  return getLang() === 'en'
    ? `${f.name[1]} (${f.color[1]} form)`
    : `${f.name[0]} (forme ${f.color[0]})`
}

export const formName = (f: FormInfo): string => txt(f.name)

/** Forme d'après le numéro enregistré dans la partie (1, 2), sinon null. */
export function formOfTransform(champId: string | null | undefined, n: unknown): FormKey | null {
  return formsOf(champId)?.find((f) => f.transform === Number(n))?.key ?? null
}

export interface FormForecast {
  /** Probabilité de chaque forme. */
  probs: Record<FormKey, number>
  /** Adversaires connus et, parmi eux, à distance. */
  known: number
  ranged: number
  /** Probabilités mesurées par la méta (sinon : règle). */
  measured: boolean
}

const RANGED = 325

/**
 * Forme probable selon les adversaires connus. Méta : part de chaque forme selon le nombre
 * d'adversaires à distance, ramenée vers la règle quand il y a peu de parties ; avec moins de cinq
 * adversaires connus (sélection), le nombre attendu sur cinq. Règle : plus d'adversaires de
 * mêlée, plus Rhaast est probable (et l'inverse).
 */
export function forecastForm(
  champId: string,
  enemies: ChampInfo[],
  odds?: FormOdds
): FormForecast | null {
  const forms = formsOf(champId)
  if (!forms || forms.length !== 2 || enemies.length === 0) return null
  const known = enemies.length
  const ranged = enemies.filter((e) => e.range >= RANGED).length
  const melee = known - ranged
  const [a, b] = forms
  // Règle : écart entre adversaires de mêlée et à distance (5 contre 0 : ~99 %, 3 contre 2 : ~82 %).
  const meleeForm = forms.find((f) => f.from === 'melee')!
  const ruleMelee = 1 / (1 + Math.exp(-1.5 * (melee - ranged)))
  const rule = (f: FormInfo): number => (f === meleeForm ? ruleMelee : 1 - ruleMelee)
  // Mesure : ligne du nombre d'adversaires à distance (sur cinq), lissée vers la règle.
  const row = (n: number, f: FormInfo): { p: number; g: number } | null => {
    const r = odds?.byRanged[n]
    if (!r) return null
    const g = (r[a.key]?.[0] ?? 0) + (r[b.key]?.[0] ?? 0)
    if (g <= 0) return null
    const k = 10
    return { p: ((r[f.key]?.[0] ?? 0) + k * rule(f)) / (g + k), g }
  }
  const expected = (ranged * 5) / known
  const lo = Math.floor(expected)
  const hi = Math.min(5, Math.ceil(expected))
  const t = expected - lo
  const measuredA = (() => {
    const x = row(lo, a)
    const y = row(hi, a)
    if (x && y) return x.p * (1 - t) + y.p * t
    return (x ?? y)?.p ?? null
  })()
  const pa = measuredA ?? rule(a)
  return {
    probs: { [a.key]: pa, [b.key]: 1 - pa } as Record<FormKey, number>,
    known,
    ranged,
    measured: measuredA !== null
  }
}

/** Objets du build d'une variante : cœur (poids 2), bottes et objets suivants (poids 1). */
function weighted(v: BuildVariant): Map<string, number> {
  const m = new Map<string, number>()
  for (const n of v.core) m.set(norm(n), 2)
  for (const n of [v.boots, ...v.options]) if (!m.has(norm(n))) m.set(norm(n), 1)
  return m
}

/**
 * Forme révélée par les objets possédés : ceux qui ne sont que dans le build d'une forme (le
 * premier objet, souvent acheté avant la transformation, peut être commun aux deux). Null tant
 * qu'aucun objet ne départage.
 */
export function formFromItems(
  gd: GameData,
  variants: BuildVariant[],
  ownedIds: number[]
): { form: FormKey; item: ItemInfo } | null {
  const forms = variants.filter((v) => v.form)
  if (forms.length < 2) return null
  const owned = ownedIds
    .map((id) => gd.items.get(baseItemId(gd, id)))
    .filter((i): i is ItemInfo => !!i && (i.isLegendary || i.isBoots))
  const sets = forms.map((v) => weighted(v))
  let best: { form: FormKey; score: number; item: ItemInfo } | null = null
  let second = 0
  forms.forEach((v, i) => {
    let score = 0
    let top: ItemInfo | null = null
    let topW = 0
    for (const it of owned) {
      const w = sets[i].get(norm(it.name)) ?? 0
      const elsewhere = sets.some((s, j) => j !== i && s.has(norm(it.name)))
      if (w > 0 && !elsewhere) {
        score += w
        if (w > topW) {
          topW = w
          top = it
        }
      }
    }
    if (score > (best?.score ?? 0) && top) {
      second = best?.score ?? 0
      best = { form: v.form!, score, item: top }
    } else second = Math.max(second, score)
  })
  const found = best as { form: FormKey; score: number; item: ItemInfo } | null
  // Objets des deux formes : celle qui en a nettement plus.
  return found && found.score >= 2 * second ? { form: found.form, item: found.item } : null
}
