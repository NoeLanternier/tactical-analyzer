import type {
  AugmentRaw,
  ItemSetPayload,
  ModeSources,
  RunePagePayload
} from '../../../shared/types'
import { GAME_MODES, type ModeKey } from '../../../shared/gameModes'
import { tr } from '../../../shared/i18n'
import { baseItemId, type GameData, type ItemInfo } from './gameData'
import { formOfTransform } from './forms'
import type { FormKey } from '../data/junglers'
import { SHARDS } from './runes'
import { SUMMONER_SPELLS } from '../data/spells'

/* eslint-disable @typescript-eslint/no-explicit-any */

// Build des modes (édition personnelle) : pas d'analyse de l'app, mais les statistiques publiées
// par U.GG et OP.GG, mises en commun et corrigées.
//
// 1. Lecture : chaque site est ramené au même format (runes, sorts, départ, objets, compétences).
// 2. Mise en commun : quand les deux sites sont d'accord, c'est gardé ; sinon le choix qui réussit
//    le mieux (taux de victoire ramené vers celui du champion quand il y a peu de parties).
// 3. Correction avec les données du jeu : objets absents de la carte, plus vendus ou réservés à un
//    autre champion retirés (une évolution est remplacée par l'objet qu'on achète), une seule paire
//    de bottes, runes rangées par ligne et réparées, fragments et sorts valides dans ce mode.

export type Txt = [string, string]
export type SourceName = 'U.GG' | 'OP.GG'

/** Choix d'un site, avec ses parties et ses victoires. */
interface Stat {
  games: number
  wins: number
}

export interface SourceBuild {
  source: SourceName
  /** Parties du champion dans ce mode, et victoires. */
  games: number
  wins: number
  patch?: string
  runes?: Stat & { primary: number; sub: number; perks: number[] }
  shards?: Stat & { ids: number[] }
  spells?: Stat & { ids: number[] }
  start?: Stat & { ids: number[] }
  core?: Stat & { ids: number[] }
  boots?: Stat & { ids: number[] }
  /** Objets suivants : emplacement (4, 5, 6 ; 7 = dernier objet) et statistiques. */
  later: (Stat & { slot: number; id: number })[]
  skills?: Stat & { path: string[]; max: string[] }
  /** Augments mesurés (Arène) : identifiant et statistiques. */
  augments?: (Stat & { id: number })[]
}

// --- Lecture : U.GG -----------------------------------------------------------------------------

const num = (x: unknown): number =>
  typeof x === 'number' && Number.isFinite(x) ? x : Number(x) || 0
const nums = (x: unknown): number[] => (Array.isArray(x) ? x.map(num).filter((v) => v > 0) : [])
const letters = (x: unknown): string[] =>
  (Array.isArray(x) ? x : typeof x === 'string' ? x.split('') : [])
    .map((v) => String(v).toUpperCase())
    .filter((v) => /^[QWER]$/.test(v))

/** Bloc de statistiques U.GG « [parties, victoires, …] ». */
function uggStat(x: any): Stat | null {
  return Array.isArray(x) && num(x[0]) > 0 ? { games: num(x[0]), wins: num(x[1]) } : null
}

/**
 * Fichier de statistiques U.GG (format compact) : { région: { niveau: { poste: [données, date] } } }.
 * On prend le monde entier (12) si présent, et le niveau et le poste qui ont le plus de parties.
 */
export function parseUgg(raw: any, patch?: string): SourceBuild | null {
  if (!raw || typeof raw !== 'object') return null
  const regions = Object.keys(raw)
  const region = raw['12'] ?? raw[regions[0]]
  if (!region || typeof region !== 'object') return null
  let best: any = null
  let bestGames = -1
  for (const tier of Object.values<any>(region))
    for (const entry of Object.values<any>(tier ?? {})) {
      const d = Array.isArray(entry) ? entry[0] : null
      const games = Array.isArray(d?.[6]) ? num(d[6][1]) : 0
      if (d && games > bestGames) {
        best = d
        bestGames = games
      }
    }
  if (!best) return null
  const d = best
  const out: SourceBuild = {
    source: 'U.GG',
    games: num(d[6]?.[1]),
    wins: num(d[6]?.[0]),
    later: [],
    ...(patch ? { patch } : {})
  }
  const r = uggStat(d[0])
  if (r && nums(d[0][4]).length)
    out.runes = { ...r, primary: num(d[0][2]), sub: num(d[0][3]), perks: nums(d[0][4]) }
  const sp = uggStat(d[1])
  if (sp) out.spells = { ...sp, ids: nums(d[1][2]) }
  const st = uggStat(d[2])
  if (st) out.start = { ...st, ids: nums(d[2][2]) }
  const co = uggStat(d[3])
  if (co) out.core = { ...co, ids: nums(d[3][2]) }
  const sk = uggStat(d[4])
  if (sk) out.skills = { ...sk, path: letters(d[4][2]), max: letters(d[4][3]) }
  // Objets suivants : 4e, 5e et 6e objet, puis consommables (ignorés) et listes propres au mode.
  const options: any[] = Array.isArray(d[5]) ? d[5] : []
  options.slice(0, 3).forEach((list, i) => {
    for (const o of Array.isArray(list) ? list : [])
      if (Array.isArray(o) && num(o[0]) > 0)
        out.later.push({ slot: 4 + i, id: num(o[0]), wins: num(o[1]), games: num(o[2]) })
  })
  const sh = uggStat(d[8])
  if (sh) out.shards = { ...sh, ids: nums(d[8][2]) }
  // Arène : augments mesurés ([identifiant, victoires, parties]) dans l'une des listes suivantes.
  const augs: (Stat & { id: number })[] = []
  for (const list of d.slice(9, 12))
    for (const a of Array.isArray(list) ? list : [])
      if (Array.isArray(a) && a.length >= 3 && a.every((v: unknown) => typeof v === 'number'))
        augs.push({ id: num(a[0]), wins: num(a[1]), games: num(a[2]) })
  if (augs.length) out.augments = augs
  return out
}

// --- Lecture : OP.GG ----------------------------------------------------------------------------

/**
 * Texte renvoyé par l'accès officiel d'OP.GG : déclarations « class Nom: champ1,champ2 », puis une
 * expression « Nom(valeur, …) » avec des listes, nombres et textes. Converti en objets.
 */
export function parseOpggText(text: string): any {
  const schema = new Map<string, string[]>()
  const lines = text.split('\n')
  let expr = ''
  for (const line of lines) {
    const m = /^class (\w+):\s*(.*)$/.exec(line.trim())
    if (m)
      schema.set(
        m[1],
        m[2]
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
      )
    else if (line.trim()) expr = line.trim()
  }
  let i = 0
  const ws = (): void => {
    while (i < expr.length && /[\s,]/.test(expr[i])) i++
  }
  const value = (): any => {
    ws()
    const c = expr[i]
    if (c === '[') {
      i++
      const list: any[] = []
      ws()
      while (i < expr.length && expr[i] !== ']') {
        list.push(value())
        ws()
      }
      i++
      return list
    }
    if (c === '"' || c === "'") {
      const q = c
      i++
      let s = ''
      while (i < expr.length && expr[i] !== q) {
        if (expr[i] === '\\') i++
        s += expr[i++]
      }
      i++
      return s
    }
    const m = /^-?\d+(\.\d+)?(e-?\d+)?/i.exec(expr.slice(i))
    if (m) {
      i += m[0].length
      return Number(m[0])
    }
    const id = /^\w+/.exec(expr.slice(i))
    if (!id) throw new Error(`OP.GG : lecture impossible près de « ${expr.slice(i, i + 20)} »`)
    i += id[0].length
    if (expr[i] !== '(') {
      const word = id[0]
      return word === 'True' || word === 'true'
        ? true
        : word === 'False' || word === 'false'
          ? false
          : null
    }
    i++
    const args: any[] = []
    ws()
    while (i < expr.length && expr[i] !== ')') {
      args.push(value())
      ws()
    }
    i++
    const fields = schema.get(id[0])
    if (!fields) return args
    const obj: Record<string, any> = {}
    fields.forEach((f, k) => {
      obj[f] = args[k]
    })
    return obj
  }
  return expr ? value() : null
}

function opggStat(x: any): Stat | null {
  return x && num(x.play) > 0 ? { games: num(x.play), wins: num(x.win) } : null
}

/** Analyse OP.GG ramenée au format commun. */
export function parseOpgg(text: string): SourceBuild | null {
  const root = parseOpggText(text)
  // Racine « LolGetChampionAnalysis(Data(…)) » : déclarée ou non selon les réponses.
  const isData = (x: any): boolean =>
    !!x && typeof x === 'object' && !Array.isArray(x) && ('summary' in x || 'runes' in x)
  const d = isData(root?.data)
    ? root.data
    : isData(root)
      ? root
      : Array.isArray(root)
        ? root.find(isData)
        : null
  if (!d) return null
  const avg = d.summary?.average_stats
  const games = num(avg?.play)
  const out: SourceBuild = {
    source: 'OP.GG',
    games,
    wins: Math.round(games * num(avg?.win_rate)),
    later: []
  }
  const r = opggStat(d.runes)
  if (r)
    out.runes = {
      ...r,
      primary: num(d.runes.primary_page_id),
      sub: num(d.runes.secondary_page_id),
      perks: [...nums(d.runes.primary_rune_ids), ...nums(d.runes.secondary_rune_ids)]
    }
  if (r && nums(d.runes.stat_mod_ids).length) out.shards = { ...r, ids: nums(d.runes.stat_mod_ids) }
  const set = (key: 'spells' | 'start' | 'core' | 'boots', x: any): void => {
    const s = opggStat(x)
    if (s && nums(x.ids).length) out[key] = { ...s, ids: nums(x.ids) }
  }
  set('spells', d.summoner_spells)
  set('start', d.starter_items)
  set('core', d.core_items)
  set('boots', d.boots)
  const slots: [string, number][] = [
    ['fourth_items', 4],
    ['fifth_items', 5],
    ['sixth_items', 6],
    ['last_items', 7]
  ]
  for (const [k, slot] of slots)
    for (const o of Array.isArray(d[k]) ? d[k] : []) {
      const s = opggStat(o)
      const ids = nums(o?.ids)
      if (s && ids.length === 1) out.later.push({ slot, id: ids[0], ...s })
    }
  const sk = opggStat(d.skills)
  const mastery = d.skill_masteries
  if (sk || opggStat(mastery))
    out.skills = {
      ...(sk ?? opggStat(mastery)!),
      path: letters(d.skills?.order),
      max: letters(mastery?.ids)
    }
  return out
}

// --- Mise en commun et corrections ---------------------------------------------------------------

/** Parties ajoutées au taux du champion pour juger un choix (peu de parties : prudence). */
const PRIOR = 150

/** Ce qu'un choix fait gagner par rapport au champion dans ce site (taux ramené). */
function lift(s: Stat | undefined, src: SourceBuild): number {
  if (!s || s.games <= 0) return -1
  const base = src.games > 0 ? src.wins / src.games : 0.5
  return (s.wins + PRIOR * base) / (s.games + PRIOR) - base
}

const sameSet = (a: number[], b: number[]): boolean =>
  a.length === b.length && [...a].sort().join(',') === [...b].sort().join(',')

export interface Picked<T> {
  value: T
  /** Les deux sites proposent la même chose. */
  agree: boolean
  from: SourceName[]
}

/** Choix commun aux sites, sinon celui qui réussit le mieux. */
function choose<T extends Stat>(
  list: { src: SourceBuild; stat: T | undefined }[],
  same: (a: T, b: T) => boolean
): Picked<T> | null {
  const present = list.filter((x): x is { src: SourceBuild; stat: T } => !!x.stat)
  if (!present.length) return null
  if (present.length >= 2 && present.every((x) => same(x.stat, present[0].stat)))
    return { value: present[0].stat, agree: true, from: present.map((x) => x.src.source) }
  const best = [...present].sort((a, b) => lift(b.stat, b.src) - lift(a.stat, a.src))[0]
  return { value: best.stat, agree: false, from: [best.src.source] }
}

export interface ModeBuild {
  mode: ModeKey
  champ: number
  sources: { name: SourceName; games: number; winRate: number; patch?: string }[]
  runes: Picked<{ primary: number; sub: number; perks: number[]; shards: number[] }> | null
  spells: Picked<number[]> | null
  start: Picked<number[]> | null
  /** Trois premiers objets, dans l'ordre. */
  core: { id: number; agree: boolean }[]
  boots: { id: number; agree: boolean } | null
  /** 4e, 5e et 6e objets les plus pris. */
  later: { id: number; agree: boolean }[]
  /** Autres objets souvent pris, selon la partie. */
  situational: number[]
  skills: Picked<{ max: string[]; path: string[] }> | null
  augments: { rarity: string; list: AugmentRaw[] }[] | null
  /** Corrections et désaccords, en clair. */
  notes: Txt[]
  /** Sources injoignables ou sans données pour ce mode. */
  missing: Txt[]
  /**
   * Champion à formes (Kayn) : build de chaque forme (U.GG les publie à part ; OP.GG réunit les
   * deux formes), en plus du build commun.
   */
  forms?: ModeFormBuild[]
}

export interface ModeFormBuild {
  key: FormKey
  build: ModeBuild
}

/** Objet utilisable dans ce mode, sinon une correction (ou null : à retirer). */
function fixItem(
  gd: GameData,
  id: number,
  map: number,
  champId: string,
  notes: Txt[]
): ItemInfo | null {
  const it = gd.items.get(id)
  if (!it) {
    notes.push([`Objet inconnu (#${id}) retiré.`, `Unknown item (#${id}) removed.`])
    return null
  }
  // Objet réservé à un autre champion (Data Dragon écrit parfois « FiddleSticks ») ; balises
  // (données d'office, jamais achetées).
  if (it.requiredChampion && it.requiredChampion.toLowerCase() !== champId.toLowerCase())
    return null
  if (it.tags.includes('Trinket')) return null
  const onMap = it.maps.length === 0 || it.maps.includes(map)
  if (onMap && it.purchasable) return it
  // Évolution (Muramana, Séraphin…) : on achète l'objet d'origine.
  if (it.evolvesFrom) {
    const base = gd.items.get(it.evolvesFrom)
    if (base && (base.maps.length === 0 || base.maps.includes(map))) {
      notes.push([
        `${it.nameFr} : évolution de ${base.nameFr}, c'est ${base.nameFr} qui s'achète.`,
        `${it.name}: evolves from ${base.name}, which is what you buy.`
      ])
      return base
    }
  }
  notes.push([
    `${it.nameFr} retiré : pas vendu dans ce mode.`,
    `${it.name} removed: not sold in this mode.`
  ])
  return null
}

/** Bottes de base (300 PO) : jamais gardées dans un build. */
const basicBoots = (it: ItemInfo): boolean => it.tags.includes('Boots') && !it.isBoots

/**
 * Objet terminé : ni consommable ni composant (la Larme de la déesse se garde au départ, pas
 * dans les objets du build). Un objet qui ne mène qu'à ses propres évolutions est terminé.
 */
function finished(gd: GameData, it: ItemInfo): boolean {
  if (it.tags.includes('Consumable') || it.tags.includes('Trinket')) return false
  return it.into.every((x) => gd.items.get(x)?.evolvesFrom === it.id)
}

/** Sorts d'invocateur qui n'existent pas dans ce mode. */
function spellAllowed(id: number, map: number): boolean {
  // Abîme hurlant : ni Châtiment ni Téléportation ; ailleurs : ni Boule de neige ni Clarté.
  if (map === 12) return ![11, 12].includes(id)
  return ![32, 13].includes(id)
}

const SHARD_ROWS = [
  [SHARDS.adaptive, SHARDS.attackSpeed, SHARDS.abilityHaste],
  [SHARDS.adaptive, SHARDS.moveSpeed, SHARDS.healthScaling],
  [SHARDS.health, SHARDS.tenacity, SHARDS.healthScaling]
]

/** Page de runes rangée par ligne, réparée si une rune n'existe plus. */
function fixRunes(
  gd: GameData,
  page: { primary: number; sub: number; perks: number[] },
  other: { primary: number; sub: number; perks: number[] } | undefined,
  notes: Txt[]
): { primary: number; sub: number; perks: number[] } | null {
  const primary = gd.runeTrees.find((t) => t.id === page.primary)
  const sub = gd.runeTrees.find((t) => t.id === page.sub)
  if (!primary || !sub || primary === sub) return null
  const inRow = (treeId: number, row: number, ids: number[]): number | undefined =>
    ids.find((id) => {
      const r = gd.runes.get(id)
      return r && r.treeId === treeId && r.row === row
    })
  const perks: number[] = []
  for (let row = 0; row < 4; row++) {
    let id = inRow(primary.id, row, page.perks)
    if (id === undefined && other) id = inRow(primary.id, row, other.perks)
    if (id === undefined) {
      id = primary.slots[row]?.[0]?.id
      if (id === undefined) return null
      notes.push([
        `Rune manquante remplacée par ${gd.runes.get(id)?.nameFr ?? id}.`,
        `Missing rune replaced with ${gd.runes.get(id)?.name ?? id}.`
      ])
    }
    perks.push(id)
  }
  const second = (ids: number[]): number[] =>
    ids.filter((id) => {
      const r = gd.runes.get(id)
      return r && r.treeId === sub.id && r.row > 0
    })
  let secs = second(page.perks)
  // Deux runes secondaires sur deux lignes différentes.
  const byRow = new Map<number, number>()
  for (const id of [...secs, ...(other && other.sub === sub.id ? second(other.perks) : [])]) {
    const row = gd.runes.get(id)!.row
    if (!byRow.has(row) && byRow.size < 2) byRow.set(row, id)
  }
  secs = [...byRow.values()]
  for (let row = 1; secs.length < 2 && row < 4; row++)
    if (!byRow.has(row)) {
      const id = sub.slots[row]?.[0]?.id
      if (id !== undefined) {
        secs.push(id)
        byRow.set(row, id)
        notes.push([
          `Rune secondaire manquante remplacée par ${gd.runes.get(id)?.nameFr ?? id}.`,
          `Missing secondary rune replaced with ${gd.runes.get(id)?.name ?? id}.`
        ])
      }
    }
  secs.sort((a, b) => gd.runes.get(a)!.row - gd.runes.get(b)!.row)
  return { primary: primary.id, sub: sub.id, perks: [...perks, ...secs] }
}

/** Fragments valides ligne par ligne (sinon ceux de l'autre site, sinon les plus courants). */
function fixShards(ids: number[], other: number[] | undefined): number[] {
  const fallback = [SHARDS.adaptive, SHARDS.adaptive, SHARDS.health]
  return SHARD_ROWS.map((row, i) =>
    row.includes(ids[i]) ? ids[i] : other && row.includes(other[i]) ? other[i] : fallback[i]
  )
}

const AUGMENT_RARITIES = ['kPrismatic', 'kGold', 'kSilver']

/** Augments conseillés par rareté : classement U.GG (Mayhem) ou meilleurs résultats (Arène). */
function pickAugments(
  mode: ModeKey,
  mayhem: unknown,
  sources: SourceBuild[],
  catalog: AugmentRaw[] | null,
  notes: Txt[]
): ModeBuild['augments'] {
  if (!catalog?.length) return null
  const info = new Map(catalog.map((a) => [a.id, a]))
  const known = (id: number): AugmentRaw | undefined => info.get(id)
  if (GAME_MODES[mode].augments === 'mayhem') {
    const rarities = (mayhem as any)?.rarities ?? (mayhem as any)?.data?.rarities
    if (!rarities || typeof rarities !== 'object') return null
    const out: NonNullable<ModeBuild['augments']> = []
    let unknown = 0
    for (const r of AUGMENT_RARITIES) {
      const list: AugmentRaw[] = []
      for (const id of nums(rarities[r])) {
        const a = known(id)
        if (a) list.push(a)
        else unknown++
        if (list.length >= 4) break
      }
      if (list.length) out.push({ rarity: r, list })
    }
    if (unknown)
      notes.push([
        `${unknown} augment(s) inconnu(s) du jeu ignoré(s).`,
        `${unknown} augment(s) unknown to the game ignored.`
      ])
    return out.length ? out : null
  }
  if (GAME_MODES[mode].augments === 'arena') {
    const src = sources.find((s) => s.augments?.length)
    if (!src || !catalog) return null
    const ranked = src
      .augments!.filter((a) => known(a.id) && a.games >= 20)
      .sort((a, b) => lift(b, src) - lift(a, src))
    const out: NonNullable<ModeBuild['augments']> = []
    for (const r of AUGMENT_RARITIES) {
      const list = ranked
        .filter((a) => known(a.id)!.rarity === r)
        .slice(0, 4)
        .map((a) => known(a.id)!)
      if (list.length) out.push({ rarity: r, list })
    }
    return out.length ? out : null
  }
  return null
}

/** Sources lues : chaque site ramené au format commun. */
export function readSources(src: ModeSources): SourceBuild[] {
  const out: SourceBuild[] = []
  try {
    const u = src.ugg ? parseUgg(src.ugg.data, src.ugg.patch) : null
    if (u) out.push(u)
  } catch {
    // Format inattendu : source ignorée.
  }
  try {
    const o = src.opgg ? parseOpgg(src.opgg.text) : null
    if (o && o.games > 0) out.push(o)
  } catch {
    // Format inattendu : source ignorée.
  }
  return out
}

/** Build du mode : sites mis en commun et corrigés avec les données du jeu. */
export function condenseModeBuild(
  gd: GameData,
  mode: ModeKey,
  champKey: number,
  src: ModeSources
): ModeBuild {
  const all = condenseOne(gd, mode, champKey, src)
  // Champion à formes : build de chaque forme, sur les seules statistiques U.GG de cette forme.
  const champId = gd.champions.get(champKey)?.id ?? ''
  const forms: ModeFormBuild[] = []
  for (const f of src.forms ?? []) {
    const key = formOfTransform(champId, f.transform)
    if (!key || forms.some((x) => x.key === key)) continue
    const b = condenseOne(gd, mode, champKey, {
      ...src,
      ugg: { patch: f.patch, data: f.data },
      opgg: null,
      forms: null,
      errors: []
    })
    if (b.sources.length) forms.push({ key, build: { ...b, missing: [] } })
  }
  return forms.length >= 2 ? { ...all, forms } : all
}

/**
 * 1er objet qui convient aux deux formes : le même 1er objet, sinon celui du build commun s'il est
 * dans le build des deux formes. Null : le 1er objet dépend de la forme.
 */
export function commonFirstItem(all: ModeBuild, forms: ModeFormBuild[]): number | null {
  const firsts = forms.map((f) => f.build.core[0]?.id)
  if (firsts[0] && firsts.every((id) => id === firsts[0])) return firsts[0]
  const first = all.core[0]?.id
  const has = (b: ModeBuild, id: number): boolean =>
    [...b.core.map((c) => c.id), ...b.later.map((l) => l.id), ...b.situational].includes(id)
  return first && forms.every((f) => has(f.build, first)) ? first : null
}

/**
 * Build affiché quand la forme n'est pas encore prise : 1er objet commun en tête, puis la suite de
 * la forme probable.
 */
export function withCommonFirst(b: ModeBuild, first: number | null): ModeBuild {
  if (!first || b.core[0]?.id === first) return b
  const rest = b.core.filter((c) => c.id !== first)
  return {
    ...b,
    core: [{ id: first, agree: false }, ...rest].slice(0, 3),
    later: [...rest.slice(2), ...b.later.filter((l) => l.id !== first)].slice(0, 6),
    situational: b.situational.filter((id) => id !== first)
  }
}

/**
 * Forme révélée par les objets possédés : objets d'une seule forme (premiers objets : poids 2 ;
 * bottes et objets suivants : 1). Null tant qu'aucun ne départage.
 */
export function modeFormFromItems(
  gd: GameData,
  forms: ModeFormBuild[],
  ownedIds: number[]
): FormKey | null {
  const sets = forms.map((f) => {
    const m = new Map<number, number>()
    for (const c of f.build.core) m.set(c.id, 2)
    for (const id of [f.build.boots?.id, ...f.build.later.map((l) => l.id)])
      if (id && !m.has(id)) m.set(id, 1)
    return m
  })
  const owned = [...new Set(ownedIds.map((id) => baseItemId(gd, id)))]
  const scores = forms.map((_, i) =>
    owned.reduce((t, id) => {
      const w = sets[i].get(id) ?? 0
      return w > 0 && !sets.some((s, j) => j !== i && s.has(id)) ? t + w : t
    }, 0)
  )
  const order = scores.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0])
  if (!order.length || order[0][0] <= 0) return null
  return order[0][0] >= 2 * (order[1]?.[0] ?? 0) ? forms[order[0][1]].key : null
}

function condenseOne(gd: GameData, mode: ModeKey, champKey: number, src: ModeSources): ModeBuild {
  const info = GAME_MODES[mode]
  const champId = gd.champions.get(champKey)?.id ?? ''
  const sources = readSources(src)
  const notes: Txt[] = []
  // Erreurs de lecture : « Source : détail ».
  const missing: Txt[] = src.errors.map((e) => {
    const [name, ...rest] = e.split(' : ')
    const detail = rest.join(' : ').slice(0, 80)
    return [
      `${name} injoignable pour l'instant${detail ? ` (${detail})` : ''}.`,
      `${name} unreachable right now${detail ? ` (${detail})` : ''}.`
    ]
  })
  const named = (n: SourceName): SourceBuild | undefined => sources.find((s) => s.source === n)
  const failed = (n: string): boolean => src.errors.some((e) => e.startsWith(n))
  if (info.ugg && !named('U.GG') && !failed('U.GG :'))
    missing.push([
      'U.GG : pas encore de statistiques pour ce mode à ce patch.',
      'U.GG: no stats yet for this mode this patch.'
    ])
  if (info.opgg && !named('OP.GG') && !failed('OP.GG'))
    missing.push([
      'OP.GG : pas de statistiques pour ce champion.',
      'OP.GG: no stats for this champion.'
    ])
  const all = (pick: (s: SourceBuild) => any): { src: SourceBuild; stat: any }[] =>
    sources.map((s) => ({ src: s, stat: pick(s) }))

  // Runes et fragments.
  let runes: ModeBuild['runes'] = null
  if (info.runes) {
    const page = choose(
      all((s) => s.runes),
      (a, b) => a.primary === b.primary && a.sub === b.sub && sameSet(a.perks, b.perks)
    )
    if (page) {
      if (!page.agree && sources.filter((s) => s.runes).length > 1)
        notes.push([
          `Runes : les deux sites ne s'accordent pas, ${page.from[0]} gardé (meilleurs résultats).`,
          `Runes: the two sites disagree, ${page.from[0]} kept (better results).`
        ])
      const other = sources.find((s) => s.runes && s.source !== page.from[0])?.runes
      const fixed = fixRunes(gd, page.value, other, notes)
      const shards = choose(
        all((s) => s.shards),
        (a, b) => a.ids.join(',') === b.ids.join(',')
      )
      const otherShards = sources.find((s) => s.shards && s.source !== shards?.from[0])?.shards?.ids
      if (fixed)
        runes = {
          value: { ...fixed, shards: fixShards(shards?.value.ids ?? [], otherShards) },
          agree: page.agree,
          from: page.from
        }
    }
  }

  // Sorts d'invocateur.
  let spells: ModeBuild['spells'] = null
  if (info.augments !== 'arena') {
    const valid = (ids: number[]): boolean =>
      ids.length === 2 && ids.every((id) => !!SUMMONER_SPELLS[id] && spellAllowed(id, info.map))
    const pick = choose(
      all((s) => (s.spells && valid(s.spells.ids) ? s.spells : undefined)),
      (a, b) => sameSet(a.ids, b.ids)
    )
    if (sources.some((s) => s.spells && !valid(s.spells.ids)))
      notes.push([
        'Sorts d’invocateur absents de ce mode écartés.',
        'Summoner spells not available in this mode discarded.'
      ])
    // Saut éclair en second (touche F, habitude la plus courante).
    if (pick)
      spells = {
        ...pick,
        value: [...pick.value.ids].sort((a, b) => (a === 4 ? 1 : b === 4 ? -1 : 0))
      }
  }

  // Départ : un départ qui contient un objet absent du mode n'est gardé (corrigé) que si
  // l'autre site n'en propose pas de valide.
  const cleanList = (ids: number[]): number[] =>
    ids
      .map((id) => fixItem(gd, id, info.map, champId, notes))
      .filter((x): x is ItemInfo => !!x)
      .map((x) => x.id)
  const startOk = (ids: number[]): boolean =>
    ids.every((id) => {
      const it = gd.items.get(id)
      return !!it && it.purchasable && (it.maps.length === 0 || it.maps.includes(info.map))
    })
  const anyValidStart = sources.some((s) => s.start && startOk(s.start.ids))
  const startPick = choose(
    all((s) => (s.start && (!anyValidStart || startOk(s.start.ids)) ? s.start : undefined)),
    (a, b) => sameSet(a.ids, b.ids)
  )
  if (anyValidStart && sources.some((s) => s.start && !startOk(s.start.ids)))
    notes.push([
      'Départ : celui qui contenait un objet absent de ce mode a été écarté.',
      'Start: the one with an item not available in this mode was discarded.'
    ])
  const start = startPick ? { ...startPick, value: cleanList(startPick.value.ids) } : null

  // Objets. Chaque site est d'abord ramené à la même forme : trois premiers objets (hors
  // bottes ; U.GG compte les bottes dans ses trois premiers, complétés alors par son 4e objet le
  // plus pris), des bottes, puis les objets suivants.
  interface Shape {
    src: SourceBuild
    first: number[]
    boots: { id: number; share: number }[]
    later: { id: number; slot: number; share: number }[]
  }
  const keep = (id: number): ItemInfo | null => {
    const it = fixItem(gd, id, info.map, champId, notes)
    return it && !basicBoots(it) && (it.isBoots || finished(gd, it)) ? it : null
  }
  const shapes: Shape[] = sources.map((s) => {
    const first: number[] = []
    const boots: Shape['boots'] = []
    const share = (st: Stat | undefined): number => (st ? st.games / Math.max(1, s.games) : 0)
    for (const id of s.core?.ids ?? []) {
      const it = keep(id)
      if (!it) continue
      // Bottes dans les premiers objets les plus joués : gardées d'office.
      if (it.isBoots) boots.push({ id: it.id, share: 1 })
      else if (!first.includes(it.id)) first.push(it.id)
    }
    for (const id of s.boots?.ids ?? []) {
      const it = keep(id)
      if (it?.isBoots && !boots.some((x) => x.id === it.id))
        boots.push({ id: it.id, share: share(s.boots) })
    }
    const later: Shape['later'] = []
    for (const o of [...s.later].sort((x, y) => x.slot - y.slot || y.games - x.games)) {
      const it = fixItem(gd, o.id, info.map, champId, [])
      if (!it || it.tags.includes('Boots') || !finished(gd, it) || first.includes(it.id)) continue
      later.push({ id: it.id, slot: o.slot, share: o.games / Math.max(1, s.games) })
    }
    // Complète les premiers objets avec les objets suivants les plus pris, dans l'ordre.
    while (first.length < 3 && s.core) {
      const next = later
        .filter((l) => !first.includes(l.id))
        .sort((x, y) => x.slot - y.slot || y.share - x.share)[0]
      if (!next) break
      first.push(next.id)
    }
    return { src: s, first, boots, later: later.filter((l) => !first.includes(l.id)) }
  })
  const nSources = shapes.filter((x) => x.first.length > 0).length
  const coreVotes = new Map<number, { n: number; pos: number; lift: number }>()
  for (const sh of shapes)
    sh.first.forEach((id, pos) => {
      const v = coreVotes.get(id) ?? { n: 0, pos: 0, lift: 0 }
      coreVotes.set(id, { n: v.n + 1, pos: v.pos + pos, lift: v.lift + lift(sh.src.core, sh.src) })
    })
  // Objets proposés par plusieurs sites d'abord, puis par place moyenne, puis résultats.
  const core = [...coreVotes.entries()]
    .sort(
      (a, b) => b[1].n - a[1].n || a[1].pos / a[1].n - b[1].pos / b[1].n || b[1].lift - a[1].lift
    )
    .slice(0, 3)
    .sort((a, b) => a[1].pos / a[1].n - b[1].pos / b[1].n)
    .map(([id, v]) => ({ id, agree: nSources > 1 && v.n === nSources }))
  if (nSources > 1 && core.some((c) => !c.agree))
    notes.push([
      'Premiers objets : les sites diffèrent, les objets proposés par les deux passent devant.',
      'First items: the sites differ, items both suggest come first.'
    ])
  const used = new Set(core.map((c) => c.id))

  const bootsVotes = new Map<number, { n: number; share: number }>()
  for (const sh of shapes)
    for (const b of sh.boots) {
      const v = bootsVotes.get(b.id) ?? { n: 0, share: 0 }
      bootsVotes.set(b.id, { n: v.n + 1, share: v.share + b.share })
    }
  const bootsOrder = [...bootsVotes.entries()].sort(
    (a, b) => b[1].n - a[1].n || b[1].share - a[1].share
  )
  // Bottes rarement achetées sur ce champion (Yuumi…) : pas de bottes.
  const bootsTop = bootsOrder.find(([, v]) => v.n >= 2 || v.share >= 0.25)
  const boots = bootsTop
    ? { id: bootsTop[0], agree: nSources > 1 && bootsTop[1].n >= nSources }
    : null
  if (boots && bootsOrder.length > 1) {
    const it = gd.items.get(boots.id)!
    notes.push([
      `Bottes : les sites diffèrent, ${it.nameFr} gardées.`,
      `Boots: the sites differ, ${it.name} kept.`
    ])
  }

  // Objets suivants : les plus pris (part des parties de chaque site), rangés par place moyenne.
  const laterVotes = new Map<
    number,
    { share: number; slot: number; n: number; srcs: Set<string> }
  >()
  for (const sh of shapes)
    for (const l of sh.later) {
      if (used.has(l.id)) continue
      const v = laterVotes.get(l.id) ?? { share: 0, slot: 0, n: 0, srcs: new Set<string>() }
      v.share += l.share
      v.slot += l.slot
      v.n++
      v.srcs.add(sh.src.source)
      laterVotes.set(l.id, v)
    }
  const laterOrder = [...laterVotes.entries()].sort((a, b) => b[1].share - a[1].share)
  const room = Math.max(0, 6 - core.length - (boots ? 1 : 0))
  const later = laterOrder
    .slice(0, room)
    .sort((a, b) => a[1].slot / a[1].n - b[1].slot / b[1].n)
    .map(([id, v]) => ({ id, agree: nSources > 1 && v.srcs.size === nSources }))
  for (const l of later) used.add(l.id)
  const situational = laterOrder
    .map(([id]) => id)
    .filter((id) => !used.has(id))
    .slice(0, 4)

  // Compétences : ordre de montée.
  const skills = choose(
    all((s) => (s.skills && s.skills.max.length ? s.skills : undefined)),
    (a, b) => a.max.join('') === b.max.join('')
  )

  const augments = pickAugments(mode, src.mayhem?.data, sources, src.augments, notes)

  return {
    mode,
    champ: champKey,
    sources: sources.map((s) => ({
      name: s.source,
      games: s.games,
      winRate: s.games ? s.wins / s.games : 0,
      ...(s.patch ? { patch: s.patch } : {})
    })),
    runes,
    spells,
    start: start && start.value.length ? start : null,
    core,
    boots,
    later,
    situational,
    skills: skills
      ? {
          ...skills,
          value: {
            max: skills.value.max,
            // Ordre complet : celui du site retenu, sinon de l'autre.
            path:
              skills.value.path.length > 0
                ? skills.value.path
                : (sources.find((s) => s.skills?.path.length)?.skills?.path ?? [])
          }
        }
      : null,
    augments,
    notes: [...new Map(notes.map((n) => [n[0], n])).values()],
    missing
  }
}

const CDRAGON_ASSETS =
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/'

/** Icône d'un augment (chemin du jeu « /lol-game-data/assets/… » → CommunityDragon). */
export function augmentIcon(path: string): string {
  const rest = path.replace(/^\/?lol-game-data\/assets\//i, '')
  return rest ? CDRAGON_ASSETS + rest.toLowerCase() : ''
}

/** Page de runes à envoyer au client. */
export function modeRunePayload(b: ModeBuild, champName: string): RunePagePayload | null {
  const r = b.runes?.value
  if (!r || r.perks.length !== 6 || r.shards.length !== 3) return null
  return {
    name: `${champName} ${GAME_MODES[b.mode].name[0]}`,
    primaryStyleId: r.primary,
    subStyleId: r.sub,
    selectedPerkIds: [...r.perks, ...r.shards]
  }
}

/** Set d'objets pour la boutique du mode. */
export function modeItemSet(
  b: ModeBuild,
  champName: string,
  /** Champion à formes : la suite de chaque forme aussi (la boutique ne change plus en partie). */
  forms: { label: string; build: ModeBuild }[] = [],
  /** 1er objet commun aux deux formes, déjà dans le build. */
  firstCommon: number | null = null
): ItemSetPayload | null {
  const block = (type: string, ids: number[]): ItemSetPayload['blocks'][number] => ({
    type,
    items: ids.map((id) => ({ id: String(id), count: 1 }))
  })
  const blocks = [
    block(tr('Départ', 'Starting items'), b.start?.value ?? []),
    block(tr('Build (ordre d’achat)', 'Build (buy order)'), [
      ...b.core.map((c) => c.id),
      ...(b.boots ? [b.boots.id] : []),
      ...b.later.map((l) => l.id)
    ]),
    ...forms.map((f) =>
      block(`${tr('Suite', 'Then')} ${f.label}`, [
        ...f.build.core.map((c) => c.id).filter((id) => id !== firstCommon),
        ...(f.build.boots ? [f.build.boots.id] : []),
        ...f.build.later.map((l) => l.id)
      ])
    ),
    block(tr('Selon la partie', 'Situational'), b.situational)
  ].filter((x) => x.items.length > 0)
  if (!blocks.length) return null
  return {
    title: `${champName} (${GAME_MODES[b.mode].name[0]})`,
    championId: b.champ,
    map: GAME_MODES[b.mode].map,
    blocks
  }
}
