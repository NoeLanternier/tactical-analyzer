import type { GameFacts } from '../engine/postgame'
import { isLane, type Role } from '../engine/role'
import { QUESTS, QUEST_BY_ID } from './catalog'
import { gameMetrics, isIdMetric, type Metrics, type QuestData } from './metrics'
import { TIER_XP, type Cond, type PlaylistId, type Quest, type Txt } from './types'

// Quêtes — moteur.
//
// Tout se recalcule à partir des parties enregistrées (bilans) depuis l'activation des quêtes :
// rien n'est déclaré à la main, une quête est réussie si une partie le prouve. Ce qui est tiré au
// sort (quêtes du jour, de la semaine, grille de bingo, champion de la semaine) est figé dans
// l'état dès qu'il apparaît, pour ne pas changer après coup.

// --- Parties ------------------------------------------------------------------------------------

export interface GameEntry {
  f: GameFacts
  m: Metrics
  at: number
  champ: number
  champId: string
  tags: string[]
  role: Role | null
  day: string
  week: string
}

/** Le jour de jeu commence à 6 h : une partie à 2 h du matin compte pour la veille. */
const DAY_SHIFT = 6 * 3600 * 1000
const pad = (n: number): string => String(n).padStart(2, '0')

export function dayKey(ms: number): string {
  const d = new Date(ms - DAY_SHIFT)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Semaine (lundi) d'une heure donnée. */
export function weekKey(ms: number): string {
  const d = new Date(ms - DAY_SHIFT)
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7), 12)
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`
}

/** Jour suivant (clé). */
function nextDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  const x = new Date(y, m - 1, d + 1, 12)
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}

/** Poste le plus joué. */
export function mainRole(facts: GameFacts[]): Role | null {
  const n = new Map<Role, number>()
  for (const f of facts) if (f.role && isLane(f.role)) n.set(f.role, (n.get(f.role) ?? 0) + 1)
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/**
 * Mesures de toutes les parties, de la plus ancienne à la plus récente, avec le contexte :
 * champion jamais joué avant (ni dans les parties enregistrées, ni dans la maîtrise relevée à
 * l'activation), hors du poste habituel.
 */
export function prepareGames(
  facts: GameFacts[],
  data: QuestData,
  known: number[],
  /** « Jamais joué » seulement à partir de cette heure (avant : inconnu, compté comme déjà joué). */
  newSince = 0
): GameEntry[] {
  const sorted = [...facts].sort((a, b) => a.createdAt - b.createdAt)
  const usual = mainRole(sorted)
  const seen = new Set(known)
  const out: GameEntry[] = []
  for (const f of sorted) {
    const me = f.players.find((p) => p.pid === f.me)
    if (!me) continue
    const c = data.champ(me.champ)
    const m = gameMetrics(f, data)
    m.newc = f.createdAt >= newSince && !seen.has(me.champ) ? 1 : 0
    seen.add(me.champ)
    if (usual && f.role) m.offRole = f.role === usual ? 0 : 1
    out.push({
      f,
      m,
      at: f.createdAt,
      champ: me.champ,
      champId: c?.id ?? '',
      tags: c?.tags ?? [],
      role: f.role ?? null,
      day: dayKey(f.createdAt),
      week: weekKey(f.createdAt)
    })
  }
  return out
}

// --- Conditions -----------------------------------------------------------------------------------

/** Vrai / faux, ou undefined si une mesure est inconnue pour cette partie. */
export function check(conds: Cond[], m: Metrics): boolean | undefined {
  let ok = true
  for (const [k, op, v] of conds) {
    const x = m[k] ?? (/^it\d+$/.test(k) ? 0 : undefined)
    if (x === undefined) return undefined
    const pass =
      op === '>=' ? x >= v - 1e-9 : op === '<=' ? x <= v + 1e-9 : op === '=' ? x === v : x !== v
    if (!pass) ok = false
  }
  return ok
}

/** Avancement vers une condition (0 à 1). */
export function condFraction([k, op, v]: Cond, m: Metrics): number {
  const x = m[k] ?? (/^it\d+$/.test(k) ? 0 : undefined)
  if (x === undefined) return 0
  if (op === '>=') return v <= 0 ? (x >= v ? 1 : 0) : Math.max(0, Math.min(1, x / v))
  if (op === '<=') return x <= v ? 1 : x > 0 ? Math.max(0, Math.min(1, (v + 1) / (x + 1))) : 0
  if (op === '=')
    return x === v
      ? 1
      : isIdMetric(k) || v <= 1
        ? 0
        : Math.max(0, 1 - Math.abs(x - v) / Math.max(v, 1))
  return x !== v ? 1 : 0
}

export function fraction(conds: Cond[], m: Metrics): number {
  if (!conds.length) return 1
  return Math.min(...conds.map((c) => condFraction(c, m)))
}

/** La partie compte-t-elle pour la quête (champion, classe, poste) ? */
export function eligible(
  q: Pick<Quest, 'champs' | 'notChamps' | 'tags' | 'roles'>,
  g: Pick<GameEntry, 'champId' | 'tags' | 'role'>
): boolean {
  if (q.champs && !q.champs.includes(g.champId)) return false
  if (q.notChamps && q.notChamps.includes(g.champId)) return false
  if (q.tags && !q.tags.some((x) => g.tags.includes(x))) return false
  if (q.roles && (!g.role || !q.roles.includes(g.role))) return false
  return true
}

// --- État enregistré ----------------------------------------------------------------------------------

export interface DailyDef {
  tpl: string
  name: Txt
  conds: Cond[]
  /** Classe imposée (quête « gagne avec un … »). */
  tag?: string
  /** Nombre de parties le même jour (sinon une seule partie). */
  n?: number
  xp: number
}

export type WeeklyKind = 'game' | 'sum' | 'distinct' | 'streak' | 'dailies' | 'quests'

export interface WeeklyDef {
  tpl: string
  name: Txt
  kind: WeeklyKind
  conds: Cond[]
  metric?: string
  n: number
  xp: number
}

export interface WeekDef {
  quests: WeeklyDef[]
  /** Grille de bingo 4 × 4 (ligne par ligne). */
  bingo: Cond[][]
  /** Champion de la semaine (jamais joué). */
  champ?: number
}

export interface Contract {
  id: string
  /** Heure d'acceptation (ms). */
  at: number
  champ: number
  kind: 'sig' | 'record' | 'bet'
  quest?: string
  conds: Cond[]
  name: Txt
  xp: number
}

export interface QuestState {
  v: 1
  enabled: boolean
  activatedAt: number
  /** Début du suivi « champion jamais joué » (activation réelle, même si les parties passées comptent). */
  newSince: number
  /** Champions déjà joués avant l'activation (maîtrise), pour « jamais joué ». */
  known: number[]
  knownSet: boolean
  days: Record<string, DailyDef[]>
  rerolled: Record<string, boolean>
  weeks: Record<string, WeekDef>
  contracts: Contract[]
  pinned: string[]
  /** Titre porté (identifiant de titre), null : celui du niveau. */
  title: string | null
  hideCursed: boolean
  /**
   * Réussites acquises (XP gagnée), gardées même quand les bilans les plus anciens sont effacés
   * (l'app garde les 300 dernières parties) ou si le catalogue change avec une mise à jour.
   */
  ledger: Record<string, LedgerItem>
}

export interface LedgerItem {
  at: number
  kind: FeedItem['kind']
  name: Txt
  xp: number
  quest?: string
  proof?: Proof
}

/** Résumé d'une partie qui prouve une réussite (gardé dans le journal des quêtes). */
export interface ProofGame {
  id: number
  /** Heure du lancement de la partie (ms). */
  at: number
  champ: number
  role: Role | null
  win: boolean
  k: number
  d: number
  a: number
  /** Durée (min). */
  min: number
  queue: number
}

/** Comment une réussite a été obtenue : la partie, les valeurs atteintes, les parties comptées. */
export interface Proof {
  /** Partie qui a terminé la quête. */
  game?: ProofGame
  /** Chaque condition et la valeur obtenue dans cette partie (null : inconnue). */
  checks?: [Cond, number | null][]
  /** Parties qui ont compté (série, même jour, champions différents…), les plus récentes. */
  games?: ProofGame[]
  /** Nombre de parties qui ont compté, quand elles ne sont pas toutes listées. */
  count?: number
  /** Total atteint et cible (totaux, nombre de parties…), et mesure du total. */
  total?: [number, number]
  metric?: string
  /** Champions, classes, postes ou clés de voûte différents obtenus. */
  keys?: string[]
  of?: 'champ' | 'tag' | 'role' | 'ks'
  /** Quêtes de playlist réussies qui ont compté. */
  quests?: string[]
  /** Quêtes du jour (journée parfaite, quête de la semaine). */
  names?: Txt[]
  /** Cases de la ligne de bingo. */
  cells?: Cond[][]
  /** Némésis vaincue : champion et nombre de fois où tu l'as éliminé. */
  foe?: [number, number]
  /** Précision (classe imposée, nature du contrat…). */
  note?: Txt
}

/** Résumé d'une partie pour le journal. */
export function proofGame(g: GameEntry): ProofGame {
  return {
    id: g.f.gameId,
    at: g.at,
    champ: g.champ,
    role: g.role,
    win: g.m.win === 1,
    k: g.m.k ?? 0,
    d: g.m.d ?? 0,
    a: g.m.a ?? 0,
    min: Math.round(g.m.dur ?? 0),
    queue: g.f.queueId
  }
}

/** Valeur obtenue pour chaque condition. */
export function checksOf(conds: Cond[], m: Metrics): [Cond, number | null][] {
  return conds.map((c) => [c, m[c[0]] ?? (/^it\d+$/.test(c[0]) ? 0 : null)])
}

/** Les dernières parties seulement (le journal reste léger). */
const lastGames = (list: GameEntry[], n = 10): ProofGame[] => list.slice(-n).map(proofGame)

export function newState(now: number): QuestState {
  return {
    v: 1,
    enabled: true,
    activatedAt: now,
    newSince: now,
    known: [],
    knownSet: false,
    days: {},
    rerolled: {},
    weeks: {},
    contracts: [],
    pinned: [],
    title: null,
    hideCursed: false,
    ledger: {}
  }
}

/** État lu sur le disque, complété et vérifié. */
export function parseState(raw: unknown, now: number): QuestState {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<QuestState>
  const base = newState(now)
  if (s.v !== 1 || typeof s.activatedAt !== 'number') return base
  return {
    ...base,
    ...s,
    newSince: typeof s.newSince === 'number' ? s.newSince : s.activatedAt,
    known: Array.isArray(s.known) ? s.known.filter((x) => typeof x === 'number') : [],
    days: s.days && typeof s.days === 'object' ? s.days : {},
    rerolled: s.rerolled && typeof s.rerolled === 'object' ? s.rerolled : {},
    weeks: s.weeks && typeof s.weeks === 'object' ? s.weeks : {},
    contracts: Array.isArray(s.contracts) ? s.contracts : [],
    pinned: Array.isArray(s.pinned) ? s.pinned.filter((x) => QUEST_BY_ID.has(x)) : [],
    ledger: s.ledger && typeof s.ledger === 'object' ? s.ledger : {}
  }
}

// --- Tirages ----------------------------------------------------------------------------------------

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function rng(seedText: string): () => number {
  let seed = hash(seedText)
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Repères habituels par poste (si l'historique est trop court). */
const DEFAULT_BASE: Record<Role, Record<string, number>> = {
  top: { csm: 6.5, vism: 0.7, kp: 45, kda: 2.5, d: 5, share: 22, cs10: 65 },
  jungle: { csm: 5.8, vism: 1, kp: 60, kda: 3, d: 5, share: 18, cs10: 55 },
  mid: { csm: 7, vism: 0.75, kp: 55, kda: 3, d: 5, share: 26, cs10: 70 },
  bot: { csm: 7.5, vism: 0.7, kp: 55, kda: 3, d: 5, share: 26, cs10: 70 },
  support: { csm: 1.2, vism: 2.2, kp: 60, kda: 3, d: 5, share: 10, cs10: 10 }
}

function median(xs: number[]): number {
  const a = [...xs].sort((x, y) => x - y)
  return a.length ? a[Math.floor(a.length / 2)] : 0
}

/** Repère du joueur : médiane de ses 20 dernières parties à ce poste avant une date. */
export function baseline(games: GameEntry[], role: Role, metric: string, before: number): number {
  const vals = games
    .filter((g) => g.role === role && g.at < before && g.m[metric] !== undefined)
    .slice(-20)
    .map((g) => g.m[metric] as number)
  return vals.length >= 5 ? median(vals) : DEFAULT_BASE[role][metric]
}

const round1 = (x: number): number => Math.round(x * 10) / 10
const CLASSES = ['Tank', 'Fighter', 'Assassin', 'Mage', 'Marksman', 'Support']
const CLASS_TXT: Record<string, Txt> = {
  Tank: ['un tank', 'a tank'],
  Fighter: ['un combattant', 'a fighter'],
  Assassin: ['un assassin', 'an assassin'],
  Mage: ['un mage', 'a mage'],
  Marksman: ['un tireur', 'a marksman'],
  Support: ['un support', 'a support']
}

interface DailyTpl {
  id: string
  /** Postes pour lesquels le modèle n'a pas de sens. */
  not?: Role[]
  make(role: Role, base: (metric: string) => number, day: string): Omit<DailyDef, 'tpl'>
}

/** Modèles de quêtes du jour. Les seuils suivent ton niveau habituel à ton poste. */
export const DAILY_TEMPLATES: DailyTpl[] = [
  {
    id: 'win',
    make: () => ({ name: ['Gagne une partie', 'Win a game'], conds: [['win', '=', 1]], xp: 80 })
  },
  {
    id: 'play2',
    make: () => ({ name: ['Joue deux parties', 'Play two games'], conds: [], n: 2, xp: 60 })
  },
  {
    id: 'csm',
    not: ['support'],
    make: (_, b) => ({
      name: ['Farm au-dessus de ton habitude', 'Farm above your usual'],
      conds: [['csm', '>=', round1(b('csm') + 0.4)]],
      xp: 80
    })
  },
  {
    id: 'vism',
    make: (_, b) => ({
      name: ['Plus de vision que d’habitude', 'More vision than usual'],
      conds: [['vism', '>=', round1(b('vism') * 1.15 + 0.05)]],
      xp: 80
    })
  },
  {
    id: 'kp',
    make: (_, b) => ({
      name: ['Sois de tous les combats', 'Be in every fight'],
      conds: [['kp', '>=', Math.min(90, Math.round(b('kp') + 5))]],
      xp: 80
    })
  },
  {
    id: 'kda',
    make: (_, b) => ({
      name: ['Un KDA propre', 'A clean KDA'],
      conds: [['kda', '>=', Math.max(3, round1(b('kda')))]],
      xp: 80
    })
  },
  {
    id: 'deaths',
    make: (_, b) => ({
      name: ['Meurs moins que d’habitude', 'Die less than usual'],
      conds: [['d', '<=', Math.max(2, Math.round(b('d') - 1))]],
      xp: 70
    })
  },
  {
    id: 'share',
    not: ['support'],
    make: (_, b) => ({
      name: ['Porte les dégâts', 'Carry the damage'],
      conds: [['share', '>=', Math.round(b('share') + 3)]],
      xp: 80
    })
  },
  {
    id: 'cs10',
    not: ['support'],
    make: (_, b) => ({
      name: ['Début de partie soigné', 'A tidy early game'],
      conds: [['cs10', '>=', Math.round(b('cs10') + 5)]],
      xp: 80
    })
  },
  {
    id: 'cw',
    make: () => ({
      name: ['Deux balises de contrôle', 'Two control wards'],
      conds: [['cw', '>=', 2]],
      xp: 60
    })
  },
  {
    id: 'solo',
    make: () => ({
      name: ['Une élimination en solo', 'One solo kill'],
      conds: [['solo', '>=', 1]],
      xp: 80
    })
  },
  {
    id: 'early',
    make: () => ({
      name: ['Aucune mort avant 10 minutes', 'No death before 10 minutes'],
      conds: [['d10', '=', 0]],
      xp: 60
    })
  },
  {
    id: 'multi',
    make: () => ({ name: ['Un doublé', 'A double kill'], conds: [['multi', '>=', 2]], xp: 80 })
  },
  {
    id: 'obj',
    make: (role) =>
      role === 'jungle'
        ? { name: ['Un monstre épique', 'An epic monster'], conds: [['epic', '>=', 1]], xp: 80 }
        : role === 'support'
          ? {
              name: ['Détruis trois balises', 'Destroy three wards'],
              conds: [['wk', '>=', 3]],
              xp: 80
            }
          : {
              name: ['Participe à deux tours', 'Take part in two towers'],
              conds: [['towTd', '>=', 2]],
              xp: 80
            }
  },
  {
    id: 'class',
    make: (_r, _b, day) => {
      const tag = CLASSES[hash(`classe:${day}`) % CLASSES.length]
      return {
        name: [`Gagne avec ${CLASS_TXT[tag][0]}`, `Win with ${CLASS_TXT[tag][1]}`],
        conds: [['win', '=', 1]],
        tag,
        xp: 100
      }
    }
  }
]

/** Quêtes du jour (3), tirées pour ce jour et ce poste. */
export function makeDailies(
  games: GameEntry[],
  day: string,
  role: Role,
  before: number,
  exclude: string[] = []
): DailyDef[] {
  const r = rng(`jour:${day}`)
  const pool = shuffle(
    DAILY_TEMPLATES.filter((x) => !x.not?.includes(role) && !exclude.includes(x.id)),
    r
  )
  return pool
    .slice(0, 3)
    .map((x) => ({ tpl: x.id, ...x.make(role, (m) => baseline(games, role, m, before), day) }))
}

interface WeeklyTpl {
  id: string
  make(role: Role): Omit<WeeklyDef, 'tpl'>
}

export const WEEKLY_TEMPLATES: WeeklyTpl[] = [
  {
    id: 'win5',
    make: () => ({
      name: ['Gagne cinq parties', 'Win five games'],
      kind: 'game',
      conds: [['win', '=', 1]],
      n: 5,
      xp: 300
    })
  },
  {
    id: 'ka60',
    make: () => ({
      name: ['60 éliminations et assistances', '60 kills and assists'],
      kind: 'sum',
      conds: [],
      metric: 'ka',
      n: 60,
      xp: 300
    })
  },
  {
    id: 'champs3',
    make: () => ({
      name: ['Gagne avec trois champions différents', 'Win with three different champions'],
      kind: 'distinct',
      conds: [['win', '=', 1]],
      n: 3,
      xp: 300
    })
  },
  {
    id: 'dailies7',
    make: () => ({
      name: ['Réussis sept quêtes du jour', 'Complete seven daily quests'],
      kind: 'dailies',
      conds: [],
      n: 7,
      xp: 400
    })
  },
  {
    id: 'mvp3',
    make: () => ({
      name: ['Premier aux dégâts dans trois parties', 'Top damage in three games'],
      kind: 'game',
      conds: [['dmgRank', '=', 1]],
      n: 3,
      xp: 300
    })
  },
  {
    id: 'vision',
    make: (role) => ({
      name: ['Vision en masse', 'Vision galore'],
      kind: 'sum',
      conds: [],
      metric: 'vis',
      n: role === 'support' ? 500 : 220,
      xp: 300
    })
  },
  {
    id: 'obj',
    make: (role) =>
      role === 'jungle'
        ? {
            name: ['Six monstres épiques', 'Six epic monsters'],
            kind: 'sum',
            conds: [],
            metric: 'epic',
            n: 6,
            xp: 300
          }
        : {
            name: ['Participe à dix tours', 'Take part in ten towers'],
            kind: 'sum',
            conds: [],
            metric: 'towTd',
            n: 10,
            xp: 300
          }
  },
  {
    id: 'quests5',
    make: () => ({
      name: ['Réussis cinq quêtes des playlists', 'Complete five playlist quests'],
      kind: 'quests',
      conds: [],
      n: 5,
      xp: 300
    })
  },
  {
    id: 'streak3',
    make: () => ({
      name: ['Trois victoires d’affilée', 'Three wins in a row'],
      kind: 'streak',
      conds: [['win', '=', 1]],
      n: 3,
      xp: 400
    })
  }
]

/** Cases possibles du bingo : une partie, tous postes. */
export const BINGO_POOL: { c: string; name: Txt }[] = [
  { c: 'fb=1', name: ['Premier sang', 'First blood'] },
  { c: 'multi>=2', name: ['Un doublé', 'A double kill'] },
  { c: 'd10=0', name: ['0 mort avant 10 min', 'No death before 10 min'] },
  { c: 'kda>=4', name: ['KDA de 4', 'KDA of 4'] },
  { c: 'kp>=60', name: ['60 % de participation', '60% kill participation'] },
  { c: 'vis>=30', name: ['Vision 30', 'Vision score 30'] },
  { c: 'cw>=2', name: ['2 balises de contrôle', '2 control wards'] },
  { c: 'drag>=1', name: ['Un dragon (par toi)', 'A dragon (yours)'] },
  { c: 'tow>=1', name: ['Dernier coup sur une tour', 'Last-hit a tower'] },
  { c: 'solo>=1', name: ['Une élimination en solo', 'A solo kill'] },
  { c: 'win', name: ['Une victoire', 'A win'] },
  { c: 'win dur<=30', name: ['Victoire en moins de 30 min', 'Win under 30 min'] },
  { c: 'dur>=35', name: ['Partie de 35 min ou plus', 'A 35+ min game'] },
  { c: 'k>=10', name: ['10 éliminations', '10 kills'] },
  { c: 'a>=15', name: ['15 assistances', '15 assists'] },
  { c: 'dmg>=25000', name: ['25 000 dégâts', '25,000 damage'] },
  { c: 'heal>=8000', name: ['8 000 soins', '8,000 healing'] },
  { c: 'lvl>=18', name: ['Niveau 18', 'Level 18'] },
  { c: 'newc=1', name: ['Un champion jamais joué', 'A never-played champion'] },
  { c: 'cc>=30', name: ['30 s de contrôle', '30 s of crowd control'] },
  { c: 'dmgRank=1', name: ['1er aux dégâts', 'Top damage'] },
  { c: 'grubs>=1', name: ['Une larve (par toi)', 'A void grub (yours)'] },
  { c: 'baron>=1', name: ['Un Baron (par toi)', 'A Baron (yours)'] },
  { c: 'd<=2', name: ['2 morts au plus', '2 deaths max'] },
  { c: 'wards>=12', name: ['12 balises posées', '12 wards placed'] },
  { c: 'wk>=4', name: ['4 balises détruites', '4 wards destroyed'] },
  { c: 'ace>=1', name: ['Un ace d’équipe', 'A team ace'] },
  { c: 'goldRank<=2', name: ['Top 2 à l’or', 'Top 2 in gold'] },
  { c: 'k10>=2', name: ['2 éliminations avant 10 min', '2 kills before 10 min'] },
  { c: 'spree>=5', name: ['5 éliminations sans mourir', '5-kill spree'] },
  { c: 'towTd>=4', name: ['4 tours (participations)', '4 tower takedowns'] },
  { c: 'life>=12', name: ['12 min sans mourir', '12 min alive'] },
  { c: 'offRole=1', name: ['Hors de ton poste', 'Off your position'] },
  { c: 'tankIt>=2', name: ['2 objets de tank', '2 tank items'] },
  { c: 'csm>=7', name: ['7 sbires par minute', '7 CS per minute'] }
]

/** Nom court d'une case de bingo (sinon : texte des conditions). */
export function bingoName(conds: Cond[]): Txt | null {
  const key = JSON.stringify(conds)
  return BINGO_POOL.find((x) => JSON.stringify(parseCell(x.c)) === key)?.name ?? null
}

function parseCell(text: string): Cond[] {
  return text.split(' ').map((tok): Cond => {
    if (tok === 'win') return ['win', '=', 1]
    const op = (['>=', '<=', '='] as const).find((o) => tok.includes(o))!
    const [m, v] = tok.split(op)
    return [m, op, Number(v)]
  })
}

/**
 * Complète l'état : quêtes du jour et de la semaine, grille de bingo, champion de la semaine.
 * Renvoie le même objet si rien ne change.
 */
export function ensureState(
  state: QuestState,
  games: GameEntry[],
  now: number,
  /** owned : champions possédés (client) ; sans eux, le champion de la semaine attend. */
  opts: { owned?: number[] } = {}
): QuestState {
  const day = dayKey(now)
  const week = weekKey(now)
  const role = mainRole(games.slice(-30).map((g) => g.f)) ?? 'jungle'
  let next = state
  if (!state.days[day]) {
    next = { ...next, days: { ...next.days, [day]: makeDailies(games, day, role, now) } }
  }
  if (!state.weeks[week]) {
    const r = rng(`semaine:${week}`)
    const quests = shuffle(WEEKLY_TEMPLATES, r)
      .slice(0, 3)
      .map((x) => ({ tpl: x.id, ...x.make(role) }))
    const bingo = shuffle(BINGO_POOL, r)
      .slice(0, 16)
      .map((x) => parseCell(x.c))
    next = { ...next, weeks: { ...next.weeks, [week]: { quests, bingo } } }
  }
  // Champion de la semaine : un champion possédé jamais joué (tiré dès que la liste est connue).
  const w = next.weeks[week]
  if (!w.champ && opts.owned?.length) {
    const played = new Set(games.map((g) => g.champ))
    const candidates = [...opts.owned]
      .filter((c) => !played.has(c) && !next.known.includes(c))
      .sort((a, b) => a - b)
    if (candidates.length) {
      const champ = candidates[Math.floor(rng(`champion:${week}`)() * candidates.length)]
      next = { ...next, weeks: { ...next.weeks, [week]: { ...w, champ } } }
    }
  }
  return next
}

/** Remplace une quête du jour (une fois par jour). */
export function rerollDaily(
  state: QuestState,
  games: GameEntry[],
  now: number,
  index: number
): QuestState {
  const day = dayKey(now)
  const defs = state.days[day]
  if (!defs || state.rerolled[day] || !defs[index]) return state
  const role = mainRole(games.slice(-30).map((g) => g.f)) ?? 'jungle'
  const pick = makeDailies(
    games,
    `${day}:relance`,
    role,
    now,
    defs.map((d) => d.tpl)
  )[0]
  if (!pick) return state
  // Modèle « classe » : classe du jour réel.
  const fixed =
    pick.tpl === 'class'
      ? (makeDailies(games, day, role, now).find((d) => d.tpl === 'class') ?? pick)
      : pick
  const days = { ...state.days, [day]: defs.map((d, i) => (i === index ? fixed : d)) }
  return { ...state, days, rerolled: { ...state.rerolled, [day]: true } }
}

// --- Évaluation ----------------------------------------------------------------------------------------

export interface QuestProgress {
  quest: Quest
  done: boolean
  /** Heure de la partie qui l'a réussie. */
  at?: number
  gameId?: number
  /** Avancement : valeur actuelle et cible (parties, total, champions…). */
  cur: number
  target: number
  /** Meilleur essai sur une partie (0 à 1). */
  best: number
  /** Parties qui comptaient pour la quête. */
  tries: number
  /** Épopée : chapitre précédent pas encore terminé. */
  locked: boolean
}

export interface DailyStatus {
  def: DailyDef
  done: boolean
  at?: number
  cur: number
  target: number
  best: number
  /** Parties du jour qui remplissent la quête. */
  hits: GameEntry[]
}

export interface WeeklyStatus {
  def: WeeklyDef
  done: boolean
  at?: number
  cur: number
  target: number
  /** Avancement après chaque partie qui a compté : [heure de la partie, valeur]. */
  steps: [number, number][]
  /** Comment elle a été réussie. */
  proof?: Proof
}

export interface BingoCell {
  conds: Cond[]
  done: boolean
  at?: number
}

export interface ContractStatus {
  contract: Contract
  state: 'pending' | 'success' | 'failed' | 'expired'
  gameId?: number
}

export interface FeedItem {
  key: string
  at: number
  kind:
    | 'quest'
    | 'daily'
    | 'perfect'
    | 'streak'
    | 'weekly'
    | 'bingo'
    | 'contract'
    | 'nemesis'
    | 'champ'
    | 'level'
  name: Txt
  xp: number
  quest?: string
  proof?: Proof
}

/**
 * Ce qui a bougé dans une partie sans être terminé (pour le bilan de la partie) : quête qui
 * avance, série cassée, meilleur essai, case de bingo, contrat raté, nouvelle némésis.
 */
export interface GameQuestEvent {
  kind: 'progress' | 'reset' | 'near' | 'cell' | 'contract' | 'nemesis'
  source: 'quest' | 'daily' | 'weekly' | 'bingo' | 'contract' | 'nemesis'
  name: Txt
  quest?: string
  /** Avancement avant et après la partie, et cible. */
  from?: number
  to?: number
  target?: number
  /** Mesure d'un total. */
  metric?: string
  /** Meilleur essai (0 à 1). */
  frac?: number
  /** Case de bingo cochée. */
  cells?: Cond[][]
  /** Nouvelle némésis : champion. */
  foe?: number
}

export interface TitleInfo {
  id: string
  name: Txt
  from: 'level' | 'quest'
  level?: number
}

export interface QuestBoard {
  xp: number
  level: number
  /** XP depuis le début du niveau, et XP nécessaire pour le suivant. */
  levelXp: number
  levelNeed: number
  title: TitleInfo
  titles: TitleInfo[]
  progress: Map<string, QuestProgress>
  playlists: { id: PlaylistId; done: number; total: number }[]
  today: {
    day: string
    dailies: DailyStatus[]
    rerolled: boolean
    streak: number
    perfect: boolean
  }
  week: {
    key: string
    quests: WeeklyStatus[]
    bingo: BingoCell[]
    lines: number
    full: boolean
    champ?: { champ: number; played: boolean; won: boolean }
  }
  contracts: ContractStatus[]
  nemesis: { champ: number; since: number; kills: number } | null
  vengeances: number
  feed: FeedItem[]
  /** Réussites pas encore acquises dans l'état (à annoncer, puis à enregistrer). */
  fresh: FeedItem[]
  /** Réussites acquises à compléter avec leurs détails (sans annonce). */
  backfill: FeedItem[]
  /** Ce qui a avancé dans chaque partie (clé : heure de lancement de la partie). */
  byGame: Map<number, GameQuestEvent[]>
  games: number
}

/** XP nécessaire pour passer du niveau L au niveau L + 1. */
export const levelNeed = (level: number): number => 250 + 60 * (level - 1)

export function levelOf(xp: number): { level: number; levelXp: number; need: number } {
  let level = 1
  let rest = xp
  while (rest >= levelNeed(level)) {
    rest -= levelNeed(level)
    level++
  }
  return { level, levelXp: rest, need: levelNeed(level) }
}

export const LEVEL_TITLES: [number, Txt][] = [
  [1, ['Recrue de la Faille', 'Rift Recruit']],
  [3, ['Aventurier', 'Adventurer']],
  [5, ['Éclaireur', 'Scout']],
  [8, ['Chasseur de primes', 'Bounty Hunter']],
  [12, ['Vétéran', 'Veteran']],
  [16, ['Champion', 'Champion']],
  [20, ['Héros de la Faille', 'Hero of the Rift']],
  [25, ['Légende', 'Legend']],
  [30, ['Mythe', 'Myth']],
  [40, ['Demi-dieu', 'Demigod']],
  [50, ['Immortel', 'Immortal']]
]

/** Partie qui compte pour un contrat : lancée dans les 4 heures (2 min de marge d'horloge). */
const CONTRACT_WINDOW = { before: 2 * 60 * 1000, after: 4 * 3600 * 1000 }
const NEMESIS_XP = 200
const PERFECT_XP = 100
const BINGO_LINE_XP = 100
const BINGO_FULL_XP = 600
const WEEK_CHAMP_XP = { played: 100, won: 300 }

/** Lignes du bingo 4 × 4 : 4 lignes, 4 colonnes, 2 diagonales. */
export const BINGO_LINES: number[][] = [
  ...[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => r * 4 + c)),
  ...[0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((r) => r * 4 + c)),
  [0, 5, 10, 15],
  [3, 6, 9, 12]
]

/** Éliminations du joueur local sur un champion adverse, et éliminations de chaque adversaire sur lui. */
function duels(f: GameFacts): { on: Map<number, number>; by: Map<number, number> } {
  const champOf = new Map(f.players.map((p) => [p.pid, p.champ]))
  const me = f.players.find((p) => p.pid === f.me)!
  const foes = new Set(f.players.filter((p) => p.team !== me.team).map((p) => p.pid))
  const on = new Map<number, number>()
  const by = new Map<number, number>()
  for (const [, killer, victim] of f.kills) {
    if (killer === f.me && foes.has(victim)) {
      const c = champOf.get(victim)!
      on.set(c, (on.get(c) ?? 0) + 1)
    }
    if (victim === f.me && foes.has(killer)) {
      const c = champOf.get(killer)!
      by.set(c, (by.get(c) ?? 0) + 1)
    }
  }
  return { on, by }
}

/** Tableau complet des quêtes. */
export function evaluate(state: QuestState, all: GameEntry[], now: number): QuestBoard {
  const games = all.filter((g) => g.at >= state.activatedAt)
  const feed: FeedItem[] = []
  const progress = new Map<string, QuestProgress>()
  const byGame = new Map<number, GameQuestEvent[]>()
  const log = (at: number, ev: GameQuestEvent): void => {
    const list = byGame.get(at)
    if (list) list.push(ev)
    else byGame.set(at, [ev])
  }

  // 1. Quêtes des playlists, partie par partie.
  // Chaque quête est recalculée sur les parties enregistrées (pour retrouver comment elle a été
  // réussie) ; celles des parties effacées restent acquises par le journal enregistré.
  interface Acc {
    sum: number
    /** Parties qui remplissent la quête (dans l'ordre). */
    hits: GameEntry[]
    /** Série en cours. */
    run: GameEntry[]
    days: Map<string, GameEntry[]>
    set: Map<string, GameEntry>
  }
  const acc = new Map<string, Acc>()
  const ledger = state.ledger ?? {}
  for (const q of QUESTS) {
    const target = targetOf(q)
    progress.set(q.id, {
      quest: q,
      done: false,
      cur: 0,
      target,
      best: 0,
      tries: 0,
      locked: !!q.after
    })
    acc.set(q.id, { sum: 0, hits: [], run: [], days: new Map(), set: new Map() })
  }
  /** Heure de réussite : recalculée, sinon gardée dans le journal. */
  const doneAt = (id: string): number | undefined => {
    const p = progress.get(id)
    return p?.done ? p.at : ledger[`q:${id}`]?.at
  }
  const doneIn = (pl: PlaylistId, upTo: number): Quest[] =>
    QUESTS.filter((q) => {
      if (q.pl !== pl) return false
      const at = doneAt(q.id)
      return at !== undefined && at <= upTo
    })
  const complete = (p: QuestProgress, g: GameEntry, proof: Proof): void => {
    p.done = true
    p.at = g.at
    p.gameId = g.f.gameId
    p.cur = p.target
    p.best = 1
    feed.push({
      key: `q:${p.quest.id}`,
      at: g.at,
      kind: 'quest',
      name: p.quest.name,
      xp: TIER_XP[p.quest.tier],
      quest: p.quest.id,
      proof
    })
  }
  /** Preuve d'une quête terminée par cette partie. */
  const proofOf = (q: Quest, a: Acc, g: GameEntry): Proof => {
    const base: Proof = { game: proofGame(g), checks: checksOf(q.conds, g.m) }
    const s = q.scope
    switch (s.kind) {
      case 'game':
        return s.n > 1
          ? { ...base, games: lastGames(a.hits), count: a.hits.length, total: [a.hits.length, s.n] }
          : base
      case 'streak':
        return { ...base, games: lastGames(a.run), count: a.run.length }
      case 'day': {
        const list = a.days.get(g.day) ?? []
        return { ...base, games: lastGames(list), count: list.length }
      }
      case 'sum':
        return {
          ...base,
          total: [Math.round(a.sum * 10) / 10, s.n],
          metric: s.metric,
          games: lastGames(a.hits, 5),
          count: a.hits.length
        }
      case 'distinct':
        return {
          ...base,
          of: s.of,
          keys: [...a.set.keys()],
          games: lastGames([...a.set.values()], 60),
          count: a.set.size
        }
      case 'quests':
        return { game: proofGame(g) }
    }
  }
  for (const g of games) {
    for (const q of QUESTS) {
      const p = progress.get(q.id)!
      if (p.done || q.scope.kind === 'quests') continue
      if (q.after) {
        const preAt = doneAt(q.after)
        if (preAt === undefined || preAt >= g.at) continue
        p.locked = false
      }
      if (!eligible(q, g)) continue
      const ok = check(q.conds, g.m)
      if (ok === undefined) continue
      p.tries++
      const prevBest = p.best
      const frac = ok ? 1 : fraction(q.conds, g.m)
      p.best = Math.max(p.best, frac)
      const a = acc.get(q.id)!
      const s = q.scope
      const before = p.cur
      const runBefore = a.run.length
      const sumBefore = a.sum
      switch (s.kind) {
        case 'game':
          if (ok) a.hits.push(g)
          p.cur = a.hits.length
          break
        case 'streak':
          a.run = ok ? [...a.run, g] : []
          p.cur = Math.max(p.cur, a.run.length)
          break
        case 'day': {
          if (ok) a.days.set(g.day, [...(a.days.get(g.day) ?? []), g])
          p.cur = Math.max(p.cur, a.days.get(g.day)?.length ?? 0)
          break
        }
        case 'sum': {
          const v = g.m[s.metric]
          if (ok && v !== undefined) {
            a.sum += v
            a.hits.push(g)
          }
          p.cur = a.sum
          break
        }
        case 'distinct': {
          if (ok) {
            const key =
              s.of === 'champ'
                ? String(g.champ)
                : s.of === 'tag'
                  ? ((q.tags ? g.tags.find((x) => q.tags!.includes(x)) : g.tags[0]) ?? '')
                  : s.of === 'role'
                    ? (g.role ?? '')
                    : String(g.m.ks ?? '')
            if (key && !a.set.has(key)) a.set.set(key, g)
          }
          p.cur = a.set.size
          break
        }
      }
      if (p.cur >= p.target) {
        complete(p, g, proofOf(q, a, g))
        continue
      }
      // Pas encore réussie : ce qui a avancé dans cette partie.
      const ev = { source: 'quest' as const, name: q.name, quest: q.id, target: p.target }
      if (s.kind === 'game' && s.n === 1) {
        if (!ok && frac >= 0.75 && frac > prevBest) log(g.at, { ...ev, kind: 'near', frac })
      } else if (s.kind === 'streak') {
        if (ok) log(g.at, { ...ev, kind: 'progress', from: runBefore, to: a.run.length })
        else if (runBefore > 0) log(g.at, { ...ev, kind: 'reset', from: runBefore })
      } else if (s.kind === 'day') {
        const n = a.days.get(g.day)?.length ?? 0
        if (ok) log(g.at, { ...ev, kind: 'progress', from: n - 1, to: n })
      } else if (s.kind === 'sum') {
        if (a.sum > sumBefore)
          log(g.at, {
            ...ev,
            kind: 'progress',
            from: Math.round(sumBefore * 10) / 10,
            to: Math.round(a.sum * 10) / 10,
            metric: s.metric
          })
      } else if (p.cur > before) log(g.at, { ...ev, kind: 'progress', from: before, to: p.cur })
    }
    for (const q of QUESTS) {
      if (q.scope.kind !== 'quests') continue
      const p = progress.get(q.id)!
      if (p.done) continue
      const list = doneIn(q.scope.pl, g.at)
      const before = p.cur
      p.cur = list.length
      p.best = Math.min(1, p.cur / p.target)
      if (p.cur > before && p.cur < p.target)
        log(g.at, {
          kind: 'progress',
          source: 'quest',
          name: q.name,
          quest: q.id,
          from: before,
          to: p.cur,
          target: p.target
        })
      if (p.cur >= p.target)
        complete(p, g, { game: proofGame(g), quests: list.map((x) => x.id), count: list.length })
    }
  }
  // Réussies avec des parties qui ne sont plus enregistrées : acquises par le journal.
  for (const q of QUESTS) {
    const p = progress.get(q.id)!
    const kept = ledger[`q:${q.id}`]
    if (p.done || !kept) continue
    p.done = true
    p.at = kept.at
    p.cur = p.target
    p.best = 1
  }
  for (const q of QUESTS) {
    const p = progress.get(q.id)!
    // Plusieurs parties : l'avancement compte les parties (ou le total), pas le meilleur essai.
    if (!p.done && (q.scope.kind !== 'game' || q.scope.n > 1))
      p.best = Math.min(1, p.cur / p.target)
    if (q.after) p.locked = !progress.get(q.after)?.done
  }

  // 2. Quêtes du jour.
  const byDay = new Map<string, GameEntry[]>()
  for (const g of games) byDay.set(g.day, [...(byDay.get(g.day) ?? []), g])
  const dailyDone = new Map<string, number>()
  const dayStatus = (day: string): DailyStatus[] =>
    (state.days[day] ?? []).map((def) => {
      const list = (byDay.get(day) ?? []).filter((g) => !def.tag || g.tags.includes(def.tag))
      const target = def.n ?? 1
      let at: number | undefined
      let best = 0
      const hits: GameEntry[] = []
      for (const g of list) {
        const ok = check(def.conds, g.m)
        if (ok === undefined) continue
        best = Math.max(best, ok ? 1 : fraction(def.conds, g.m))
        if (ok) {
          hits.push(g)
          if (hits.length === target) at = g.at
        }
      }
      const cur = hits.length
      return {
        def,
        done: cur >= target,
        at,
        cur: Math.min(cur, target),
        target,
        best: Math.max(best, Math.min(1, cur / target)),
        hits
      }
    })
  /** Preuve d'une quête du jour réussie. */
  const dailyProof = (x: DailyStatus): Proof => {
    const g = x.hits[x.target - 1]
    const note: Txt | undefined = x.def.tag
      ? [`Avec ${CLASS_TXT[x.def.tag][0]}`, `With ${CLASS_TXT[x.def.tag][1]}`]
      : undefined
    return {
      game: proofGame(g),
      ...(x.def.conds.length ? { checks: checksOf(x.def.conds, g.m) } : {}),
      ...(x.target > 1 ? { games: lastGames(x.hits.slice(0, x.target)), count: x.target } : {}),
      ...(note ? { note } : {})
    }
  }
  const days = Object.keys(state.days).sort()
  let streak = 0
  let lastDay: string | null = null
  for (const day of days) {
    const st = dayStatus(day)
    const done = st.filter((x) => x.done)
    dailyDone.set(day, done.length)
    // Quêtes du jour en plusieurs parties : chaque partie qui avance.
    for (const x of st)
      x.hits.slice(0, x.target - 1).forEach((g, i) =>
        log(g.at, {
          kind: 'progress',
          source: 'daily',
          name: x.def.name,
          from: i,
          to: i + 1,
          target: x.target
        })
      )
    done.forEach((x, i) =>
      feed.push({
        key: `d:${day}:${x.def.tpl}:${i}`,
        at: x.at!,
        kind: 'daily',
        name: x.def.name,
        xp: x.def.xp,
        proof: dailyProof(x)
      })
    )
    if (done.length === st.length && st.length) {
      const at = Math.max(...done.map((x) => x.at!))
      feed.push({
        key: `p:${day}`,
        at,
        kind: 'perfect',
        name: ['Journée parfaite', 'Perfect day'],
        xp: PERFECT_XP,
        proof: { names: done.map((x) => x.def.name) }
      })
    }
    if (done.length) {
      streak = lastDay && nextDay(lastDay) === day ? streak + 1 : 1
      lastDay = day
      if (streak >= 2) {
        const at = Math.min(...done.map((x) => x.at!))
        feed.push({
          key: `s:${day}`,
          at,
          kind: 'streak',
          name: [`Série de ${streak} jours`, `${streak}-day streak`],
          xp: 20 * Math.min(streak, 7),
          proof: {
            note: [
              `${streak} jours d’affilée avec au moins une quête du jour réussie`,
              `${streak} days in a row with at least one daily quest done`
            ],
            names: done.map((x) => x.def.name)
          }
        })
      }
    }
  }
  const today = dayKey(now)
  // Série en cours : jusqu'à aujourd'hui, ou hier si rien encore aujourd'hui.
  const currentStreak = lastDay && (lastDay === today || nextDay(lastDay) === today) ? streak : 0
  const todayStatus = dayStatus(today)

  // 3. Semaines : quêtes, bingo, champion de la semaine.
  const weekGames = (week: string): GameEntry[] => games.filter((g) => g.week === week)
  const questsDoneIn = (week: string): QuestProgress[] =>
    [...progress.values()]
      .filter((p) => p.done && weekKey(p.at!) === week)
      .sort((a, b) => a.at! - b.at!)
  const weekStatus = (
    week: string
  ): {
    quests: WeeklyStatus[]
    bingo: BingoCell[]
    lines: { at: number; proof: Proof }[]
    champ?: { champ: number; played?: GameEntry; won?: GameEntry }
  } => {
    const def = state.weeks[week]
    if (!def) return { quests: [], bingo: [], lines: [] }
    const list = weekGames(week)
    const quests = def.quests.map((w): WeeklyStatus => {
      let cur = 0
      let at: number | undefined
      let proof: Proof | undefined
      const steps: [number, number][] = []
      const reach = (v: number, t: number, make: () => Proof): void => {
        cur = v
        steps.push([t, v])
        if (at === undefined && v >= w.n) {
          at = t
          proof = make()
        }
      }
      if (w.kind === 'dailies') {
        const done = [...days]
          .filter((d) => weekKey(new Date(`${d}T12:00:00`).getTime() + DAY_SHIFT) === week)
          .flatMap((d) => dayStatus(d).filter((x) => x.done))
          .sort((a, b) => a.at! - b.at!)
        done.forEach((x, i) =>
          reach(i + 1, x.at!, () => ({
            names: done.slice(0, i + 1).map((y) => y.def.name),
            total: [i + 1, w.n]
          }))
        )
      } else if (w.kind === 'quests') {
        const done = questsDoneIn(week)
        done.forEach((x, i) =>
          reach(i + 1, x.at!, () => ({
            quests: done.slice(0, i + 1).map((y) => y.quest.id),
            total: [i + 1, w.n]
          }))
        )
      } else {
        let run: GameEntry[] = []
        let sum = 0
        const hits: GameEntry[] = []
        const champs = new Map<number, GameEntry>()
        for (const g of list) {
          const ok = check(w.conds, g.m)
          if (w.kind === 'streak') {
            run = ok ? [...run, g] : []
            if (run.length > cur)
              reach(run.length, g.at, () => ({ game: proofGame(g), games: lastGames(run) }))
          } else if (ok) {
            hits.push(g)
            if (w.kind === 'game')
              reach(cur + 1, g.at, () => ({
                game: proofGame(g),
                games: lastGames(hits),
                total: [hits.length, w.n]
              }))
            else if (w.kind === 'sum') {
              sum += g.m[w.metric!] ?? 0
              reach(sum, g.at, () => ({
                game: proofGame(g),
                total: [Math.round(sum * 10) / 10, w.n],
                metric: w.metric,
                games: lastGames(hits),
                count: hits.length
              }))
            } else if (w.kind === 'distinct') {
              if (!champs.has(g.champ)) champs.set(g.champ, g)
              reach(champs.size, g.at, () => ({
                game: proofGame(g),
                of: 'champ',
                keys: [...champs.keys()].map(String),
                games: lastGames([...champs.values()])
              }))
            }
          }
        }
      }
      return {
        def: w,
        done: at !== undefined,
        at,
        cur: Math.min(cur, w.n),
        target: w.n,
        steps,
        ...(proof ? { proof } : {})
      }
    })
    const cellGames = def.bingo.map((conds) => list.find((x) => check(conds, x.m) === true))
    const bingo = def.bingo.map((conds, i): BingoCell => ({
      conds,
      done: !!cellGames[i],
      at: cellGames[i]?.at
    }))
    const lines = BINGO_LINES.filter((l) => l.every((i) => bingo[i]?.done)).map((l) => ({
      at: Math.max(...l.map((i) => bingo[i].at!)),
      proof: {
        cells: l.map((i) => bingo[i].conds),
        games: lastGames([...new Set(l.map((i) => cellGames[i]!))].sort((a, b) => a.at - b.at))
      } as Proof
    }))
    let champ: { champ: number; played?: GameEntry; won?: GameEntry } | undefined
    if (def.champ) {
      const mine = list.filter((g) => g.champ === def.champ)
      champ = { champ: def.champ, played: mine[0], won: mine.find((g) => g.m.win === 1) }
    }
    return { quests, bingo, lines, champ }
  }
  for (const week of Object.keys(state.weeks).sort()) {
    const st = weekStatus(week)
    // Ce qui a avancé partie par partie (sans la réussite, déjà dans le journal).
    for (const x of st.quests) {
      let prev = 0
      for (const [t, v] of x.steps) {
        if (v > prev && v < x.target)
          log(t, {
            kind: 'progress',
            source: 'weekly',
            name: x.def.name,
            from: Math.round(prev * 10) / 10,
            to: Math.round(v * 10) / 10,
            target: x.target,
            ...(x.def.kind === 'sum' ? { metric: x.def.metric } : {})
          })
        prev = Math.max(prev, v)
      }
    }
    const cellsAt = new Map<number, Cond[][]>()
    st.bingo.forEach((c) => {
      if (c.at !== undefined) cellsAt.set(c.at, [...(cellsAt.get(c.at) ?? []), c.conds])
    })
    for (const [t, cells] of cellsAt)
      log(t, {
        kind: 'cell',
        source: 'bingo',
        name: [
          `Bingo : ${cells.length} case(s) cochée(s)`,
          `Bingo: ${cells.length} cell(s) ticked`
        ],
        cells
      })
    st.quests.forEach((x, i) => {
      if (x.done)
        feed.push({
          key: `w:${week}:${i}`,
          at: x.at!,
          kind: 'weekly',
          name: x.def.name,
          xp: x.def.xp,
          ...(x.proof ? { proof: x.proof } : {})
        })
    })
    st.lines.forEach((line, i) =>
      feed.push({
        key: `b:${week}:${i}`,
        at: line.at,
        kind: 'bingo',
        name: [`Bingo ! (ligne ${i + 1})`, `Bingo! (line ${i + 1})`],
        xp: BINGO_LINE_XP,
        proof: line.proof
      })
    )
    if (st.bingo.length && st.bingo.every((c) => c.done)) {
      const at = Math.max(...st.bingo.map((c) => c.at!))
      feed.push({
        key: `bf:${week}`,
        at,
        kind: 'bingo',
        name: ['Grille complète !', 'Full card!'],
        xp: BINGO_FULL_XP,
        proof: { total: [16, 16] }
      })
    }
    if (st.champ?.played)
      feed.push({
        key: `cp:${week}`,
        at: st.champ.played.at,
        kind: 'champ',
        name: ['Champion de la semaine : joué', 'Champion of the week: played'],
        xp: WEEK_CHAMP_XP.played,
        proof: { game: proofGame(st.champ.played) }
      })
    if (st.champ?.won)
      feed.push({
        key: `cw:${week}`,
        at: st.champ.won.at,
        kind: 'champ',
        name: ['Champion de la semaine : victoire', 'Champion of the week: won'],
        xp: WEEK_CHAMP_XP.won,
        proof: { game: proofGame(st.champ.won) }
      })
  }
  const thisWeek = weekKey(now)
  const ws = weekStatus(thisWeek)

  // 4. Contrats acceptés en sélection des champions.
  const contracts = state.contracts.map((c): ContractStatus => {
    const g = games.find(
      (x) =>
        x.champ === c.champ &&
        x.at >= c.at - CONTRACT_WINDOW.before &&
        x.at <= c.at + CONTRACT_WINDOW.after
    )
    if (!g)
      return { contract: c, state: now > c.at + CONTRACT_WINDOW.after ? 'expired' : 'pending' }
    const q = c.quest ? QUEST_BY_ID.get(c.quest) : undefined
    const ok = (q ? eligible(q, g) : true) && check(c.conds, g.m) === true
    const kind: Record<Contract['kind'], Txt> = {
      sig: ['Contrat : défi du champion', 'Contract: champion challenge'],
      record: ['Contrat : record personnel', 'Contract: personal record'],
      bet: ['Contrat : pari', 'Contract: bet']
    }
    if (ok)
      feed.push({
        key: `c:${c.id}`,
        at: g.at,
        kind: 'contract',
        name: c.name,
        xp: c.xp,
        proof: { game: proofGame(g), checks: checksOf(c.conds, g.m), note: kind[c.kind] }
      })
    if (!ok)
      log(g.at, {
        kind: 'contract',
        source: 'contract',
        name: c.name
      })
    return { contract: c, state: ok ? 'success' : 'failed', gameId: g.f.gameId }
  })

  // 5. Némésis : l'adversaire qui t'a éliminé le plus (au moins 2 fois) dans ta dernière défaite.
  let nemesis: QuestBoard['nemesis'] = null
  let vengeances = 0
  for (const g of games) {
    const { on, by } = duels(g.f)
    const me = g.f.players.find((p) => p.pid === g.f.me)!
    const foeChamps = new Set(g.f.players.filter((p) => p.team !== me.team).map((p) => p.champ))
    if (nemesis && foeChamps.has(nemesis.champ) && (on.get(nemesis.champ) ?? 0) >= 2) {
      vengeances++
      feed.push({
        key: `n:${g.f.gameId}`,
        at: g.at,
        kind: 'nemesis',
        name: ['Vengeance accomplie', 'Vengeance achieved'],
        xp: NEMESIS_XP,
        proof: { game: proofGame(g), foe: [nemesis.champ, on.get(nemesis.champ) ?? 0] }
      })
      nemesis = null
    }
    if (g.m.win === 0) {
      const worst = [...by.entries()].sort((a, b) => b[1] - a[1])[0]
      if (worst && worst[1] >= 2) {
        nemesis = { champ: worst[0], since: g.at, kills: worst[1] }
        log(g.at, {
          kind: 'nemesis',
          source: 'nemesis',
          name: ['Nouvelle némésis', 'New nemesis'],
          foe: worst[0],
          to: worst[1]
        })
      }
    }
  }

  // 6. Réussites acquises mais plus recalculables (bilans effacés, catalogue modifié).
  const computed = new Set(feed.map((x) => x.key))
  const fresh = feed.filter((x) => !ledger[x.key])
  // Réussites déjà acquises dont le journal n'avait pas encore les détails (versions précédentes).
  const backfill = feed.filter((x) => ledger[x.key] && !ledger[x.key].proof && x.proof)
  for (const [key, item] of Object.entries(ledger))
    if (!computed.has(key)) feed.push({ key, ...item })

  // 7. Expérience, niveaux, titres.
  feed.sort((a, b) => a.at - b.at)
  let xp = 0
  let lvl = 1
  for (const item of [...feed]) {
    xp += item.xp
    const now2 = levelOf(xp).level
    while (lvl < now2) {
      lvl++
      feed.push({
        key: `lvl:${lvl}`,
        at: item.at,
        kind: 'level',
        name: [`Niveau ${lvl}`, `Level ${lvl}`],
        xp: 0
      })
    }
  }
  feed.sort((a, b) => b.at - a.at)
  const { level, levelXp, need } = levelOf(xp)
  const titles: TitleInfo[] = [
    ...LEVEL_TITLES.filter(([l]) => l <= level).map(([l, name]): TitleInfo => ({
      id: `lvl:${l}`,
      name,
      from: 'level',
      level: l
    })),
    ...QUESTS.filter((q) => q.title && progress.get(q.id)!.done).map((q): TitleInfo => ({
      id: `q:${q.id}`,
      name: q.title!,
      from: 'quest'
    }))
  ]
  const levelTitle = [...titles].reverse().find((x) => x.from === 'level')!
  const title = titles.find((x) => x.id === state.title) ?? levelTitle

  const playlists = [...new Set(QUESTS.map((q) => q.pl))].map((id) => {
    const qs = QUESTS.filter((q) => q.pl === id)
    return { id, done: qs.filter((q) => progress.get(q.id)!.done).length, total: qs.length }
  })

  return {
    xp,
    level,
    levelXp,
    levelNeed: need,
    title,
    titles,
    progress,
    playlists,
    today: {
      day: today,
      dailies: todayStatus,
      rerolled: !!state.rerolled[today],
      streak: currentStreak,
      perfect: todayStatus.length > 0 && todayStatus.every((x) => x.done)
    },
    week: {
      key: thisWeek,
      quests: ws.quests,
      bingo: ws.bingo,
      lines: ws.lines.length,
      full: ws.bingo.length > 0 && ws.bingo.every((c) => c.done),
      ...(ws.champ
        ? { champ: { champ: ws.champ.champ, played: !!ws.champ.played, won: !!ws.champ.won } }
        : {})
    },
    contracts,
    nemesis,
    vengeances,
    feed,
    fresh,
    backfill,
    byGame,
    games: games.length
  }
}

/** Ajoute les nouvelles réussites à l'état (acquises pour de bon). */
export function recordFresh(state: QuestState, fresh: FeedItem[]): QuestState {
  if (!fresh.length) return state
  const ledger = { ...state.ledger }
  for (const f of fresh) {
    const { key, ...item } = f
    ledger[key] = item
  }
  return { ...state, ledger }
}

/** Cible d'une quête (parties, total, champions…). */
export function targetOf(q: Quest): number {
  return q.scope.n
}

// --- Contrats -------------------------------------------------------------------------------------------

export interface ContractOffer {
  kind: Contract['kind']
  quest?: string
  conds: Cond[]
  name: Txt
  xp: number
}

const RECORD_METRIC: Record<Role, [string, Txt]> = {
  top: ['csm', ['Bats ton record de farm', 'Beat your farming record']],
  jungle: ['kp', ['Bats ton record de participation', 'Beat your kill participation record']],
  mid: ['csm', ['Bats ton record de farm', 'Beat your farming record']],
  bot: ['csm', ['Bats ton record de farm', 'Beat your farming record']],
  support: ['vism', ['Bats ton record de vision', 'Beat your vision record']]
}

const BETS: { conds: Cond[]; name: Txt; xp: number }[] = [
  {
    conds: [
      ['win', '=', 1],
      ['kda', '>=', 3]
    ],
    name: ['Pari : victoire avec un KDA de 3', 'Bet: win with a KDA of 3'],
    xp: 200
  },
  {
    conds: [
      ['win', '=', 1],
      ['dur', '<=', 30]
    ],
    name: ['Pari : victoire en moins de 30 minutes', 'Bet: win in under 30 minutes'],
    xp: 220
  },
  {
    conds: [
      ['win', '=', 1],
      ['d10', '=', 0]
    ],
    name: [
      'Pari : victoire sans mourir avant 10 minutes',
      'Bet: win without dying before 10 minutes'
    ],
    xp: 200
  },
  {
    conds: [
      ['win', '=', 1],
      ['kp', '>=', 60]
    ],
    name: ['Pari : victoire avec 60 % de participation', 'Bet: win with 60% kill participation'],
    xp: 200
  },
  {
    conds: [
      ['win', '=', 1],
      ['d', '<=', 3]
    ],
    name: ['Pari : victoire avec au plus trois morts', 'Bet: win with at most three deaths'],
    xp: 220
  }
]

/** Trois contrats proposés pour ce champion en sélection. */
export function contractOffers(
  champ: number,
  role: Role,
  board: QuestBoard,
  games: GameEntry[],
  data: QuestData,
  now: number
): ContractOffer[] {
  const c = data.champ(champ)
  const offers: ContractOffer[] = []
  const fake = { champId: c?.id ?? '', tags: c?.tags ?? [], role }
  // 1. Un défi de ce champion (ou de sa classe) pas encore réussi, sur une seule partie.
  const open = (q: Quest): boolean => {
    const p = board.progress.get(q.id)
    return (
      !!p &&
      !p.done &&
      !p.locked &&
      !q.secret &&
      q.scope.kind === 'game' &&
      q.scope.n === 1 &&
      !q.after
    )
  }
  const sig = QUESTS.filter((q) => q.pl === 'signature' && open(q) && eligible(q, fake)).sort(
    (a, b) => a.tier - b.tier
  )[0]
  const cls = QUESTS.filter(
    (q) =>
      ['tank', 'combattant', 'assassin', 'mage', 'tireur', 'support'].includes(q.pl) &&
      open(q) &&
      eligible(q, fake)
  ).sort((a, b) => a.tier - b.tier)[0]
  const first = sig ?? cls
  if (first)
    offers.push({
      kind: 'sig',
      quest: first.id,
      conds: first.conds,
      name: first.name,
      xp: TIER_XP[first.tier]
    })
  // 2. Ton record avec ce champion (sinon à ce poste).
  const [metric, name] = RECORD_METRIC[role]
  const withChamp = games.filter((g) => g.champ === champ && g.m[metric] !== undefined)
  const pool =
    withChamp.length >= 3
      ? withChamp
      : games.filter((g) => g.role === role && g.m[metric] !== undefined)
  const best = pool.length
    ? Math.max(...pool.map((g) => g.m[metric] as number))
    : baseline(games, role, metric, now) * 1.2
  const target = metric === 'kp' ? Math.min(95, Math.round(best)) : Math.round(best * 10) / 10
  offers.push({ kind: 'record', conds: [[metric, '>=', target]], name, xp: 250 })
  // 3. Un pari.
  const bet = BETS[hash(`pari:${dayKey(now)}:${champ}`) % BETS.length]
  offers.push({ kind: 'bet', conds: bet.conds, name: bet.name, xp: bet.xp })
  return offers
}

/** Accepte un contrat (remplace un contrat en attente). */
export function acceptContract(
  state: QuestState,
  offer: ContractOffer,
  champ: number,
  now: number
): QuestState {
  // Un seul contrat par sélection des champions : celui accepté juste avant est remplacé.
  const contracts = state.contracts.filter((c) => now - c.at > 30 * 60 * 1000)
  return {
    ...state,
    contracts: [...contracts, { id: `${now}`, at: now, champ, ...offer }]
  }
}
