import type { LiveGameData, LivePlayer } from '../../../shared/types'
import { liveNames } from '../../../shared/journalSlots'
import { condFraction } from './engine'
import { itemMetrics, METRICS, peakMetrics, type Metrics, type QuestData } from './metrics'
import type { Cond } from './types'

// Quêtes — suivi pendant la partie (édition personnelle) : les mesures que l'API en jeu permet de
// connaître tout de suite. Le résultat final reste celui du bilan d'après-partie.

export interface LiveTracker {
  /** Heure (ms) du début de la partie, pour reconnaître une nouvelle partie. */
  start: number
  last: number
  peak: Record<string, number>
  dead: [number, number][]
  deadOpen: boolean
  cs10?: number
  cs15?: number
}

function findMe(d: LiveGameData): LivePlayer | null {
  const ap = d.activePlayer
  if (!ap) return null
  return (
    d.allPlayers.find(
      (p) =>
        (ap.riotId && p.riotId === ap.riotId) ||
        (ap.summonerName && p.summonerName === ap.summonerName)
    ) ?? null
  )
}

/** Met à jour le suivi avec un nouveau relevé de l'API en jeu. */
export function trackLive(prev: LiveTracker | null, d: LiveGameData, now: number): LiveTracker {
  const start = now - d.gameTime * 1000
  const same = prev && Math.abs(prev.start - start) < 90_000 && d.gameTime + 30 >= prev.last
  const tr: LiveTracker = same
    ? {
        ...prev,
        peak: { ...prev.peak },
        dead: prev.dead.map(([a, b]) => [a, b] as [number, number])
      }
    : { start, last: 0, peak: {}, dead: [], deadOpen: false }
  const stats = d.activePlayer?.champStats
  if (stats)
    for (const [k, v] of Object.entries(stats))
      if (Number.isFinite(v) && (tr.peak[k] === undefined || v > tr.peak[k])) tr.peak[k] = v
  const gold = d.activePlayer?.currentGold
  if (typeof gold === 'number' && (tr.peak.currentGold === undefined || gold > tr.peak.currentGold))
    tr.peak.currentGold = gold
  const me = findMe(d)
  const t = d.gameTime
  if (me) {
    if (me.isDead) {
      const lastDead = tr.dead[tr.dead.length - 1]
      if (tr.deadOpen && lastDead) lastDead[1] = t
      else tr.dead.push([t, t])
      tr.deadOpen = true
    } else tr.deadOpen = false
    if (t >= 600 && tr.cs10 === undefined && t < 660) tr.cs10 = me.scores.creepScore
    if (t >= 900 && tr.cs15 === undefined && t < 960) tr.cs15 = me.scores.creepScore
  }
  tr.last = t
  return tr
}

const OBJECTIVES: Record<string, string> = {
  DragonKill: 'drag',
  BaronKill: 'baron',
  HeraldKill: 'herald',
  HordeKill: 'grubs',
  AtakhanKill: 'atak'
}

/** Mesures connues pendant la partie. */
export function liveMetrics(d: LiveGameData, tr: LiveTracker | null, data: QuestData): Metrics {
  const me = findMe(d)
  if (!me) return {}
  const names = new Set(liveNames(me))
  const mine = (n: string): boolean => names.has(n.toLowerCase())
  const teamByName = new Map<string, string>()
  for (const p of d.allPlayers) for (const n of liveNames(p)) teamByName.set(n, p.team)
  const allied = (n: string): boolean => teamByName.get(n.toLowerCase()) === me.team
  const m: Metrics = {}
  const s = me.scores
  const dur = Math.max(1, d.gameTime / 60)
  m.dur = d.gameTime / 60
  m.k = s.kills
  m.d = s.deaths
  m.a = s.assists
  m.ka = s.kills + s.assists
  m.kda = (s.kills + s.assists) / Math.max(1, s.deaths)
  m.cs = s.creepScore
  m.csm = s.creepScore / dur
  m.lvl = me.level
  m.vis = s.wardScore
  m.vism = s.wardScore / dur
  const team = d.allPlayers.filter((p) => p.team === me.team)
  const teamK = team.reduce((x, p) => x + p.scores.kills, 0)
  m.teamK = teamK
  m.enemyK = d.allPlayers.filter((p) => p.team !== me.team).reduce((x, p) => x + p.scores.kills, 0)
  m.kp = teamK > 0 ? Math.min(100, (100 * (s.kills + s.assists)) / teamK) : 0
  if (tr?.cs10 !== undefined) m.cs10 = tr.cs10
  if (tr?.cs15 !== undefined) m.cs15 = tr.cs15

  const kills = d.kills ?? []
  const took = (k: { killer: string; assisters: string[] }): boolean =>
    mine(k.killer) || k.assisters.some(mine)
  const myKills = kills.filter((k) => mine(k.killer))
  m.solo = myKills.filter((k) => k.assisters.length === 0).length
  m.k10 = myKills.filter((k) => k.t < 600).length
  m.kLate = myKills.filter((k) => k.t >= 1800).length
  m.d10 = kills.filter((k) => mine(k.victim) && k.t < 600).length
  m.td3 = kills.filter((k) => k.t < 180 && took(k)).length
  m.td15 = kills.filter((k) => k.t < 900 && took(k)).length
  const dead = tr?.dead ?? []
  const isDead = (t: number): boolean => dead.some(([a, b]) => t >= a && t <= b)
  m.wd = myKills.filter((k) => isDead(k.t)).length
  m.tdd = kills.filter((k) => took(k) && isDead(k.t)).length

  const ev = d.events ?? []
  m.multi = Math.max(
    myKills.length ? 1 : 0,
    ...ev.filter((e) => e.name === 'Multikill' && mine(e.killer)).map((e) => e.streak ?? 0)
  )
  for (const n of [2, 3, 4, 5])
    m[`x${n}`] = ev.filter((e) => e.name === 'Multikill' && mine(e.killer) && e.streak === n).length
  const fb = ev.find((e) => e.name === 'FirstBlood')
  if (fb) m.fb = mine(fb.killer) ? 1 : 0
  for (const k of Object.values(OBJECTIVES)) m[k] = 0
  m.steal = 0
  m.tDrag = 0
  for (const e of ev) {
    const key = OBJECTIVES[e.name]
    if (key && mine(e.killer)) {
      m[key] = (m[key] ?? 0) + 1
      if (e.stolen) m.steal = (m.steal ?? 0) + 1
    }
    if (e.name === 'DragonKill' && allied(e.killer)) m.tDrag = (m.tDrag ?? 0) + 1
  }
  m.epic = (m.drag ?? 0) + (m.baron ?? 0) + (m.herald ?? 0) + (m.atak ?? 0)
  m.tow = ev.filter((e) => e.name === 'TurretKilled' && mine(e.killer)).length
  m.inhib = ev.filter((e) => e.name === 'InhibKilled' && mine(e.killer)).length

  Object.assign(
    m,
    itemMetrics(
      me.items.map((i) => i.itemID),
      data
    )
  )
  if (tr) Object.assign(m, peakMetrics(tr.peak))
  return m
}

/** Mesures qui ne font qu'augmenter pendant la partie (un seuil atteint reste atteint). */
const RISING = new Set([
  'dur',
  'k',
  'd',
  'a',
  'ka',
  'cs',
  'lvl',
  'vis',
  'teamK',
  'enemyK',
  'solo',
  'k10',
  'd10',
  'td3',
  'td15',
  'kLate',
  'wd',
  'tdd',
  'multi',
  'x2',
  'x3',
  'x4',
  'x5',
  'drag',
  'baron',
  'herald',
  'grubs',
  'atak',
  'epic',
  'steal',
  'tDrag',
  'tow',
  'inhib',
  'cs10',
  'cs15',
  'pAP',
  'pAD',
  'pAS',
  'pMS',
  'pHP',
  'pArm',
  'pMR',
  'pCrit',
  'pRange',
  'pHaste',
  'pLeth',
  'pVamp',
  'pLS',
  'pMana',
  'pGold'
])

export type LiveCondState = 'ok' | 'todo' | 'failed' | 'end'

export interface LiveCond {
  cond: Cond
  state: LiveCondState
  value?: number
  frac: number
}

/** État de chaque condition pendant la partie. */
export function liveConds(conds: Cond[], m: Metrics): LiveCond[] {
  return conds.map((cond): LiveCond => {
    const [k, op, v] = cond
    const value = m[k]
    if (!METRICS[k]?.live || value === undefined) return { cond, state: 'end', frac: 0 }
    const rising = RISING.has(k)
    const pass =
      op === '>=' ? value >= v : op === '<=' ? value <= v : op === '=' ? value === v : value !== v
    // Une mesure qui ne fait que monter : dépasser un plafond est définitif.
    if (!pass && rising && (op === '<=' || (op === '=' && value > v)))
      return { cond, state: 'failed', value, frac: 0 }
    return { cond, state: pass ? 'ok' : 'todo', value, frac: condFraction(cond, m) }
  })
}

export interface LiveQuestState {
  conds: LiveCond[]
  /** Tout ce qui se voit en partie est rempli (reste éventuellement la victoire…). */
  ready: boolean
  failed: boolean
  frac: number
}

export function liveQuest(conds: Cond[], m: Metrics): LiveQuestState {
  const list = liveConds(conds, m)
  const known = list.filter((c) => c.state !== 'end')
  return {
    conds: list,
    ready: known.length > 0 && known.every((c) => c.state === 'ok'),
    failed: list.some((c) => c.state === 'failed'),
    frac: known.length ? Math.min(...known.map((c) => (c.state === 'ok' ? 1 : c.frac))) : 0
  }
}
